import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { generateVoucherCode } from "./code";
import {
    cancelExpiredUnpaidOrders,
    cancelUnpaidOrder,
    countPendingOrdersForEmail,
    createVoucherOrder,
    extendVoucher,
    findVoucherByCode,
    importIssuedVoucher,
    issueVoucherInPerson,
    markVoucherPaid,
    purgeVoucherData,
    redeemVoucher,
    refundVoucher,
    restoreCancelledOrder,
    undoRedemption,
} from "./orders";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const createdIds: string[] = [];

function uniqueEmail() {
    return `kupujici-${crypto.randomUUID().slice(0, 8)}@example.test`;
}

async function order(overrides: { buyerEmail?: string; today?: Date } = {}) {
    const voucher = await createVoucherOrder(
        {
            amount: 550,
            buyerName: "Jana Testovací",
            buyerEmail: overrides.buyerEmail ?? uniqueEmail(),
        },
        overrides.today ?? day("2026-12-14")
    );
    createdIds.push(voucher.id);
    return voucher;
}

async function paidVoucher(paidOn = day("2026-12-14")) {
    const created = await order();
    const paid = await markVoucherPaid(created.id, {
        method: "TRANSFER",
        by: "majitel",
        paidOn,
    });
    return paid!;
}

afterEach(async () => {
    await prisma.giftVoucher.deleteMany({ where: { id: { in: createdIds } } });
    createdIds.length = 0;
});

describe("createVoucherOrder", () => {
    it("creates a pending order with a variable symbol of the year", async () => {
        const voucher = await order({ today: day("2026-12-14") });

        expect(voucher.status).toBe("PENDING");
        expect(voucher.code).toBeNull();
        expect(Math.floor(voucher.variableSymbol / 10000)).toBe(2026);
        expect(voucher.orderToken.length).toBeGreaterThanOrEqual(20);
    });

    it("fails clearly once the year's variable symbols run out", async () => {
        const last = await prisma.giftVoucher.create({
            data: {
                amount: 550,
                orderToken: crypto.randomUUID(),
                variableSymbol: 2099 * 10000 + 9999,
            },
        });
        createdIds.push(last.id);

        await expect(order({ today: day("2099-06-01") })).rejects.toThrow(
            "variabilní symboly"
        );
    });

    it("gives orders placed at the same moment different variable symbols", async () => {
        const vouchers = await Promise.all([order(), order(), order()]);

        expect(new Set(vouchers.map((v) => v.variableSymbol)).size).toBe(3);
    });
});

describe("countPendingOrdersForEmail", () => {
    it("counts unpaid orders regardless of e-mail case", async () => {
        const email = uniqueEmail();
        await order({ buyerEmail: email });
        await order({ buyerEmail: email.toUpperCase() });
        const paid = await order({ buyerEmail: email });
        await markVoucherPaid(paid.id, {
            method: "TRANSFER",
            by: "majitel",
            paidOn: day("2026-12-14"),
        });

        expect(await countPendingOrdersForEmail(email)).toBe(2);
    });
});

describe("markVoucherPaid", () => {
    it("issues a code and a validity of 12 months to the end of the month", async () => {
        const voucher = await paidVoucher(day("2026-12-14"));

        expect(voucher.status).toBe("PAID");
        expect(voucher.code).toMatch(/^NVC-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
        expect(voucher.validUntil).toEqual(day("2027-12-31"));
        expect(voucher.paymentMethod).toBe("TRANSFER");
        expect(voucher.paidBy).toBe("majitel");
    });

    it("does nothing the second time (double click, two devices)", async () => {
        const voucher = await paidVoucher();

        const again = await markVoucherPaid(voucher.id, {
            method: "IN_PERSON",
            by: "pedikerka",
            paidOn: day("2027-01-05"),
        });

        expect(again).toBeNull();
        const stored = await prisma.giftVoucher.findUnique({
            where: { id: voucher.id },
        });
        expect(stored?.code).toBe(voucher.code);
        expect(stored?.paymentMethod).toBe("TRANSFER");
    });
});

describe("issueVoucherInPerson", () => {
    it("creates a voucher that is already paid in person", async () => {
        const voucher = await issueVoucherInPerson({
            amount: 1000,
            by: "pedikerka",
            paidOn: day("2026-12-14"),
        });
        createdIds.push(voucher.id);

        expect(voucher.status).toBe("PAID");
        expect(voucher.paymentMethod).toBe("IN_PERSON");
        expect(voucher.code).not.toBeNull();
        expect(voucher.buyerEmail).toBeNull();
    });
});

describe("unpaid orders", () => {
    it("cancels orders older than 14 days and keeps newer ones", async () => {
        const old = await order();
        const recent = await order();
        await prisma.giftVoucher.update({
            where: { id: old.id },
            data: { createdAt: new Date("2026-11-29T10:00:00Z") },
        });
        await prisma.giftVoucher.update({
            where: { id: recent.id },
            data: { createdAt: new Date("2026-12-01T10:00:00Z") },
        });

        const cancelled = await cancelExpiredUnpaidOrders(day("2026-12-14"));

        expect(cancelled.map((v) => v.id)).toContain(old.id);
        expect(cancelled.map((v) => v.id)).not.toContain(recent.id);
        const stored = await prisma.giftVoucher.findUnique({
            where: { id: old.id },
        });
        expect(stored?.status).toBe("CANCELLED");
        expect(stored?.cancelReason).toBe("UNPAID");
    });

    it("restores a cancelled unpaid order within 30 days", async () => {
        const voucher = await order();
        await cancelUnpaidOrder(voucher.id, new Date("2026-12-14T10:00:00Z"));

        const restored = await restoreCancelledOrder(
            voucher.id,
            new Date("2027-01-10T10:00:00Z")
        );

        expect(restored?.status).toBe("PENDING");
        expect(restored?.cancelledAt).toBeNull();
    });

    it("does not restore after 30 days", async () => {
        const voucher = await order();
        await cancelUnpaidOrder(voucher.id, new Date("2026-12-14T10:00:00Z"));

        expect(
            await restoreCancelledOrder(
                voucher.id,
                new Date("2027-01-20T10:00:00Z")
            )
        ).toBeNull();
    });

    it("does not cancel a paid voucher as unpaid", async () => {
        const voucher = await paidVoucher();

        expect(await cancelUnpaidOrder(voucher.id, new Date())).toBeNull();
    });
});

describe("redeemVoucher", () => {
    it("redeems a valid voucher once", async () => {
        const voucher = await paidVoucher();
        const now = new Date("2027-03-01T10:00:00Z");

        const redeemed = await redeemVoucher(voucher.id, now, {
            today: day("2027-03-01"),
            allowExpired: false,
        });
        const again = await redeemVoucher(voucher.id, now, {
            today: day("2027-03-01"),
            allowExpired: false,
        });

        expect(redeemed?.redeemedAt).toEqual(now);
        expect(again).toBeNull();
    });

    it("refuses an expired voucher unless told to accept it", async () => {
        const voucher = await paidVoucher(day("2026-12-14"));
        const afterExpiry = day("2028-01-01");

        expect(
            await redeemVoucher(voucher.id, new Date(), {
                today: afterExpiry,
                allowExpired: false,
            })
        ).toBeNull();
        expect(
            await redeemVoucher(voucher.id, new Date(), {
                today: afterExpiry,
                allowExpired: true,
            })
        ).not.toBeNull();
    });

    it("refuses an unpaid order", async () => {
        const voucher = await order();

        expect(
            await redeemVoucher(voucher.id, new Date(), {
                today: day("2026-12-14"),
                allowExpired: true,
            })
        ).toBeNull();
    });

    it("can be undone within a day, not later", async () => {
        const voucher = await paidVoucher();
        const redeemedAt = new Date("2027-03-01T10:00:00Z");
        await redeemVoucher(voucher.id, redeemedAt, {
            today: day("2027-03-01"),
            allowExpired: false,
        });

        expect(
            await undoRedemption(voucher.id, new Date("2027-03-03T10:00:00Z"))
        ).toBeNull();
        expect(
            (await undoRedemption(voucher.id, new Date("2027-03-01T15:00:00Z")))
                ?.redeemedAt
        ).toBeNull();
    });
});

describe("refundVoucher", () => {
    it("cancels a transfer-paid voucher only for the transfer side", async () => {
        const voucher = await paidVoucher();

        expect(
            await refundVoucher(voucher.id, {
                method: "IN_PERSON",
                now: new Date(),
            })
        ).toBeNull();
        const refunded = await refundVoucher(voucher.id, {
            method: "TRANSFER",
            now: new Date(),
        });
        expect(refunded?.status).toBe("CANCELLED");
        expect(refunded?.cancelReason).toBe("REFUNDED");
    });

    it("does not refund a redeemed voucher", async () => {
        const voucher = await paidVoucher();
        await redeemVoucher(voucher.id, new Date(), {
            today: day("2027-01-01"),
            allowExpired: false,
        });

        expect(
            await refundVoucher(voucher.id, {
                method: "TRANSFER",
                now: new Date(),
            })
        ).toBeNull();
    });
});

describe("extendVoucher and findVoucherByCode", () => {
    it("moves the validity and finds the voucher by its code", async () => {
        const voucher = await paidVoucher();

        await extendVoucher(voucher.id, day("2028-06-30"));

        const found = await findVoucherByCode(voucher.code!);
        expect(found?.id).toBe(voucher.id);
        expect(found?.validUntil).toEqual(day("2028-06-30"));
    });
});

describe("purgeVoucherData", () => {
    // Deleting the row would free its variable symbol for the next order,
    // and a late transfer would then pay for a stranger's voucher.
    it("erases an unpaid order's buyer 60 days after cancellation but keeps its variable symbol", async () => {
        const voucher = await order();
        await cancelUnpaidOrder(voucher.id, new Date("2026-10-01T10:00:00Z"));

        await purgeVoucherData(day("2026-12-14"));

        const stored = await prisma.giftVoucher.findUnique({
            where: { id: voucher.id },
        });
        expect(stored?.variableSymbol).toBe(voucher.variableSymbol);
        expect(stored?.buyerName).toBeNull();
        expect(stored?.buyerEmail).toBeNull();
        expect(stored?.buyerDataErasedAt).not.toBeNull();
    });

    it("erases the buyer 3 years after redemption but keeps the voucher", async () => {
        const voucher = await paidVoucher(day("2023-01-10"));
        await prisma.giftVoucher.update({
            where: { id: voucher.id },
            data: { redeemedAt: new Date("2023-06-01T10:00:00Z") },
        });

        await purgeVoucherData(day("2026-12-14"));

        const stored = await prisma.giftVoucher.findUnique({
            where: { id: voucher.id },
        });
        expect(stored?.buyerName).toBeNull();
        expect(stored?.buyerEmail).toBeNull();
        expect(stored?.buyerDataErasedAt).not.toBeNull();
        expect(stored?.amount).toBe(550);
    });

    it("keeps the buyer of a voucher that is still valid", async () => {
        const voucher = await paidVoucher(day("2026-12-14"));

        await purgeVoucherData(day("2026-12-14"));

        const stored = await prisma.giftVoucher.findUnique({
            where: { id: voucher.id },
        });
        expect(stored?.buyerName).toBe("Jana Testovací");
    });
});

describe("importIssuedVoucher", () => {
    it("records a voucher issued before the system, with its own code", async () => {
        const code = `NVC-${generateVoucherCode().slice(4)}`;

        const voucher = await importIssuedVoucher({
            code,
            amount: 550,
            validUntil: day("2027-08-31"),
            paidOn: day("2026-12-14"),
            method: "TRANSFER",
            by: "import",
            buyerName: "Jana Kupující",
            buyerEmail: "kupujici@example.test",
        });
        createdIds.push(voucher.id);

        expect(voucher).toMatchObject({
            buyerName: "Jana Kupující",
            buyerEmail: "kupujici@example.test",
            code,
            amount: 550,
            status: "PAID",
            paymentMethod: "TRANSFER",
            validUntil: day("2027-08-31"),
        });
        expect(Math.floor(voucher.variableSymbol / 10000)).toBe(2026);
    });

    it("refuses a code that is already taken", async () => {
        const existing = await paidVoucher();

        await expect(
            importIssuedVoucher({
                code: existing.code!,
                amount: 550,
                validUntil: day("2027-08-31"),
                paidOn: day("2026-12-14"),
                method: "TRANSFER",
                by: "import",
            })
        ).rejects.toThrow();
    });
});
