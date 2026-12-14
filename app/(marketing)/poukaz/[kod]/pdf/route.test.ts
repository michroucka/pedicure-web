import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createVoucherOrder, markVoucherPaid } from "@/lib/vouchers/orders";
import { getCzechToday } from "@/lib/utils";
import { GET } from "./route";

const createdIds: string[] = [];

async function paidVoucher() {
    const order = await createVoucherOrder(
        {
            amount: 550,
            buyerName: "Jana Testovací",
            buyerEmail: `pdf-${crypto.randomUUID().slice(0, 8)}@example.test`,
        },
        getCzechToday()
    );
    createdIds.push(order.id);
    return (await markVoucherPaid(order.id, {
        method: "TRANSFER",
        by: "majitel",
        paidOn: getCzechToday(),
    }))!;
}

function download(code: string) {
    return GET(
        new NextRequest(`https://www.pedikurakralovice.cz/poukaz/${code}/pdf`),
        {
            params: Promise.resolve({ kod: code }),
        }
    );
}

afterEach(async () => {
    await prisma.giftVoucher.deleteMany({ where: { id: { in: createdIds } } });
    createdIds.length = 0;
});

describe("GET /poukaz/[kod]/pdf", () => {
    it("downloads the PDF of a valid voucher, also for a lowercase code", async () => {
        const voucher = await paidVoucher();

        const response = await download(voucher.code!.toLowerCase());

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toBe("application/pdf");
        expect(response.headers.get("content-disposition")).toContain(
            `darkovy-poukaz-${voucher.code}.pdf`
        );
    });

    it("refuses a redeemed voucher", async () => {
        const voucher = await paidVoucher();
        await prisma.giftVoucher.update({
            where: { id: voucher.id },
            data: { redeemedAt: new Date() },
        });

        expect((await download(voucher.code!)).status).toBe(404);
    });

    it("answers 404 for an unknown code", async () => {
        expect((await download("NVC-2222-2222")).status).toBe(404);
        expect((await download("nesmysl")).status).toBe(404);
    });
});
