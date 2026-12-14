import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createVoucherOrder, markVoucherPaid } from "@/lib/vouchers/orders";
import {
    notifyVoucherPaid,
    sendVoucherCancelledEmail,
    sendVoucherIssuedEmail,
} from "@/lib/vouchers/notify";
import { getCzechToday } from "@/lib/utils";
import {
    extendVoucherAction,
    findVoucherAction,
    issueVoucherAction,
    markPaidInPersonAction,
    redeemVoucherAction,
    refundInPersonVoucherAction,
    sendVoucherEmailAction,
    undoRedemptionAction,
} from "./actions";

class RedirectError extends Error {
    constructor(public url: string) {
        super(`redirect: ${url}`);
    }
}
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new RedirectError(url);
    }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: (task: () => unknown) => task() }));
vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/vouchers/notify", () => ({
    notifyVoucherPaid: vi.fn(),
    sendVoucherCancelledEmail: vi.fn(),
    sendVoucherIssuedEmail: vi.fn(),
}));

const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;
const createdIds: string[] = [];

async function pendingOrder() {
    const voucher = await createVoucherOrder(
        {
            amount: 550,
            buyerName: "Jana Testovací",
            buyerEmail: `admin-${crypto.randomUUID().slice(0, 8)}@example.test`,
        },
        getCzechToday()
    );
    createdIds.push(voucher.id);
    return voucher;
}

async function paidVoucher(method: "TRANSFER" | "IN_PERSON" = "TRANSFER") {
    const order = await pendingOrder();
    return (await markVoucherPaid(order.id, {
        method,
        by: "majitel",
        paidOn: getCzechToday(),
    }))!;
}

beforeEach(() => {
    mockedAuth.mockResolvedValue({
        user: { name: "pedikerka", role: "ADMIN" },
    });
});

afterEach(async () => {
    await prisma.giftVoucher.deleteMany({ where: { id: { in: createdIds } } });
    createdIds.length = 0;
    vi.clearAllMocks();
});

describe("findVoucherAction", () => {
    it("finds a voucher from a scanned URL or a sloppily typed code", async () => {
        const voucher = await paidVoucher();

        const fromUrl = await findVoucherAction(
            `https://www.pedikurakralovice.cz/poukaz/${voucher.code}`
        );
        const typed = await findVoucherAction(
            voucher.code!.toLowerCase().replaceAll("-", " ")
        );

        // Just the id - the dialog loads the rest from the list.
        expect(fromUrl).toEqual({ ok: true, id: voucher.id });
        expect(typed).toEqual({ ok: true, id: voucher.id });
    });

    it("treats a malformed scanned URL as an unknown code", async () => {
        expect(
            await findVoucherAction(
                "https://www.pedikurakralovice.cz/poukaz/%E0"
            )
        ).toEqual({ ok: false, error: expect.any(String) });
    });

    it("says so when the code doesn't exist", async () => {
        expect(await findVoucherAction("NVC-2222-2222")).toEqual({
            ok: false,
            error: expect.any(String),
        });
    });

    it("sends the account owner away", async () => {
        mockedAuth.mockResolvedValue({
            user: { name: "majitel", role: "PAYMENTS" },
        });

        await expect(findVoucherAction("NVC-2222-2222")).rejects.toThrow(
            "redirect: /platby"
        );
    });
});

describe("redeemVoucherAction and undoRedemptionAction", () => {
    it("redeems once and can be undone", async () => {
        const voucher = await paidVoucher();

        expect(await redeemVoucherAction(voucher.id, false)).toEqual({
            ok: true,
        });
        expect((await redeemVoucherAction(voucher.id, false)).ok).toBe(false);
        expect(await undoRedemptionAction(voucher.id)).toEqual({ ok: true });
    });

    it("needs the explicit override for an expired voucher", async () => {
        const voucher = await paidVoucher();
        await prisma.giftVoucher.update({
            where: { id: voucher.id },
            data: { validUntil: new Date("2020-01-31T00:00:00Z") },
        });

        expect((await redeemVoucherAction(voucher.id, false)).ok).toBe(false);
        expect(await redeemVoucherAction(voucher.id, true)).toEqual({
            ok: true,
        });
    });
});

describe("markPaidInPersonAction", () => {
    it("confirms an online order paid at the shop", async () => {
        const order = await pendingOrder();

        expect(await markPaidInPersonAction(order.id)).toEqual({ ok: true });

        const stored = await prisma.giftVoucher.findUniqueOrThrow({
            where: { id: order.id },
        });
        expect(stored.paymentMethod).toBe("IN_PERSON");
        expect(stored.paidBy).toBe("pedikerka");
        expect(notifyVoucherPaid).toHaveBeenCalled();
    });
});

describe("issueVoucherAction", () => {
    it("issues a paid voucher and e-mails it when asked", async () => {
        const result = await issueVoucherAction({
            amount: 1000,
            buyerName: "",
            buyerEmail: "darce@example.test",
            sendEmail: true,
        });

        expect(result).toMatchObject({ ok: true, code: expect.any(String) });
        const stored = await prisma.giftVoucher.findUniqueOrThrow({
            where: { code: (result as { code: string }).code },
        });
        createdIds.push(stored.id);
        expect(stored.paymentMethod).toBe("IN_PERSON");
        expect(stored.buyerName).toBeNull();
        expect(sendVoucherIssuedEmail).toHaveBeenCalled();
    });

    it("rejects an amount out of range", async () => {
        expect(
            (
                await issueVoucherAction({
                    amount: 100,
                    buyerName: "",
                    buyerEmail: "",
                    sendEmail: false,
                })
            ).ok
        ).toBe(false);
    });
});

describe("extendVoucherAction", () => {
    it("moves the end of validity", async () => {
        const voucher = await paidVoucher();

        expect(await extendVoucherAction(voucher.id, "2029-06-30")).toEqual({
            ok: true,
        });
        const stored = await prisma.giftVoucher.findUniqueOrThrow({
            where: { id: voucher.id },
        });
        expect(stored.validUntil).toEqual(new Date("2029-06-30T00:00:00Z"));
    });

    it("rejects a date that isn't one", async () => {
        const voucher = await paidVoucher();

        expect((await extendVoucherAction(voucher.id, "zitra")).ok).toBe(false);
    });

    it("rejects a date in the past", async () => {
        const voucher = await paidVoucher();

        expect((await extendVoucherAction(voucher.id, "2020-01-31")).ok).toBe(
            false
        );
    });

    it("does not extend a redeemed voucher", async () => {
        const voucher = await paidVoucher();
        await redeemVoucherAction(voucher.id, false);

        expect((await extendVoucherAction(voucher.id, "2029-06-30")).ok).toBe(
            false
        );
    });
});

describe("refundInPersonVoucherAction", () => {
    it("refunds only vouchers paid at the shop", async () => {
        const transfer = await paidVoucher("TRANSFER");
        const inPerson = await paidVoucher("IN_PERSON");

        expect((await refundInPersonVoucherAction(transfer.id)).ok).toBe(false);
        expect(await refundInPersonVoucherAction(inPerson.id)).toEqual({
            ok: true,
        });
        expect(sendVoucherCancelledEmail).toHaveBeenCalledTimes(1);
    });
});

describe("sendVoucherEmailAction", () => {
    it("sends the voucher again to the buyer", async () => {
        const voucher = await paidVoucher();

        expect(await sendVoucherEmailAction(voucher.id)).toEqual({ ok: true });
        expect(sendVoucherIssuedEmail).toHaveBeenCalled();
    });

    it("does not send a redeemed voucher", async () => {
        const voucher = await paidVoucher();
        await redeemVoucherAction(voucher.id, false);

        expect((await sendVoucherEmailAction(voucher.id)).ok).toBe(false);
        expect(sendVoucherIssuedEmail).not.toHaveBeenCalled();
    });

    it("does not send an expired voucher", async () => {
        const voucher = await paidVoucher();
        await prisma.giftVoucher.update({
            where: { id: voucher.id },
            data: { validUntil: new Date("2020-01-31T00:00:00Z") },
        });

        expect((await sendVoucherEmailAction(voucher.id)).ok).toBe(false);
        expect(sendVoucherIssuedEmail).not.toHaveBeenCalled();
    });
});
