import { Prisma, type GiftVoucher } from "@/lib/generated/prisma/client";
import type { VoucherPaymentMethod } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { generateVoucherCode } from "./code";
import {
    BUYER_DATA_RETENTION_YEARS,
    RESTORE_WINDOW_DAYS,
    UNPAID_DELETE_DAYS,
    UNPAID_ORDER_DAYS,
    computeValidUntil,
} from "./rules";

// Every state change below is a conditional updateMany (where: the state
// it starts from) followed by a reload. Two taps on "Platba dorazila", or
// the tablet and a phone redeeming at once, then can't both win: the
// second call matches no row and returns null.

const DAY_MS = 24 * 60 * 60 * 1000;
const UNIQUE_RETRIES = 10;
// VS = year * 10000 + order of the year: 20260001, 20260002, ...
const VARIABLE_SYMBOLS_PER_YEAR = 10000;

function isUniqueViolation(error: unknown): boolean {
    return (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
    );
}

// Two orders in the same moment read the same highest variable symbol -
// the unique index rejects the second insert and it simply takes the next.
async function withUniqueRetry<T>(attempt: () => Promise<T>): Promise<T> {
    for (let tries = 1; ; tries++) {
        try {
            return await attempt();
        } catch (error) {
            if (!isUniqueViolation(error) || tries >= UNIQUE_RETRIES) {
                throw error;
            }
        }
    }
}

async function nextVariableSymbol(today: Date): Promise<number> {
    const first = today.getUTCFullYear() * VARIABLE_SYMBOLS_PER_YEAR;
    const latest = await prisma.giftVoucher.aggregate({
        _max: { variableSymbol: true },
        where: {
            variableSymbol: {
                gte: first,
                lt: first + VARIABLE_SYMBOLS_PER_YEAR,
            },
        },
    });
    const next = (latest._max.variableSymbol ?? first) + 1;
    if (next >= first + VARIABLE_SYMBOLS_PER_YEAR) {
        throw new Error(
            `Došly variabilní symboly pro rok ${today.getUTCFullYear()}.`
        );
    }
    return next;
}

async function reload(id: string, changed: number) {
    if (changed === 0) return null;
    return prisma.giftVoucher.findUnique({ where: { id } });
}

export async function createVoucherOrder(
    buyer: {
        amount: number;
        buyerName: string;
        buyerEmail: string;
        buyerPhone?: string | null;
    },
    today: Date
): Promise<GiftVoucher> {
    return withUniqueRetry(async () =>
        prisma.giftVoucher.create({
            data: {
                ...buyer,
                buyerPhone: buyer.buyerPhone || null,
                orderToken: crypto.randomUUID(),
                variableSymbol: await nextVariableSymbol(today),
            },
        })
    );
}

export async function countPendingOrdersForEmail(
    email: string
): Promise<number> {
    return prisma.giftVoucher.count({
        where: {
            status: "PENDING",
            buyerEmail: { equals: email, mode: "insensitive" },
        },
    });
}

type Payment = { method: VoucherPaymentMethod; by: string; paidOn: Date };

function paymentData({ method, by, paidOn }: Payment) {
    return {
        status: "PAID" as const,
        code: generateVoucherCode(),
        validUntil: computeValidUntil(paidOn),
        paymentMethod: method,
        paidAt: new Date(),
        paidBy: by,
    };
}

export async function markVoucherPaid(
    id: string,
    payment: Payment
): Promise<GiftVoucher | null> {
    const { count } = await withUniqueRetry(() =>
        prisma.giftVoucher.updateMany({
            where: { id, status: "PENDING" },
            data: paymentData(payment),
        })
    );
    return reload(id, count);
}

// A voucher sold over the counter - paid on the spot, no order before it.
export async function issueVoucherInPerson({
    amount,
    buyerName,
    buyerEmail,
    by,
    paidOn,
}: {
    amount: number;
    buyerName?: string | null;
    buyerEmail?: string | null;
    by: string;
    paidOn: Date;
}): Promise<GiftVoucher> {
    return withUniqueRetry(async () =>
        prisma.giftVoucher.create({
            data: {
                amount,
                buyerName: buyerName || null,
                buyerEmail: buyerEmail || null,
                orderToken: crypto.randomUUID(),
                variableSymbol: await nextVariableSymbol(paidOn),
                ...paymentData({ method: "IN_PERSON", by, paidOn }),
            },
        })
    );
}

// A voucher sold before this system existed (e-mailed by hand), so the
// scanner finds it. Its code and validity are printed on it already.
export async function importIssuedVoucher({
    code,
    amount,
    validUntil,
    paidOn,
    method,
    by,
    buyerName,
    buyerEmail,
}: {
    code: string;
    amount: number;
    validUntil: Date;
    paidOn: Date;
    method: VoucherPaymentMethod;
    by: string;
    buyerName?: string | null;
    buyerEmail?: string | null;
}): Promise<GiftVoucher> {
    if (await findVoucherByCode(code)) {
        throw new Error(`Poukaz ${code} už v databázi je.`);
    }
    return withUniqueRetry(async () =>
        prisma.giftVoucher.create({
            data: {
                amount,
                buyerName: buyerName || null,
                buyerEmail: buyerEmail || null,
                orderToken: crypto.randomUUID(),
                variableSymbol: await nextVariableSymbol(paidOn),
                ...paymentData({ method, by, paidOn }),
                code,
                validUntil,
            },
        })
    );
}

export async function cancelUnpaidOrder(
    id: string,
    now: Date
): Promise<GiftVoucher | null> {
    const { count } = await prisma.giftVoucher.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "CANCELLED", cancelReason: "UNPAID", cancelledAt: now },
    });
    return reload(id, count);
}

// Orders still unpaid UNPAID_ORDER_DAYS after they were placed.
export async function cancelExpiredUnpaidOrders(
    today: Date
): Promise<GiftVoucher[]> {
    const expired = await prisma.giftVoucher.findMany({
        where: {
            status: "PENDING",
            createdAt: {
                lt: new Date(today.getTime() - UNPAID_ORDER_DAYS * DAY_MS),
            },
        },
        select: { id: true },
    });

    const now = new Date();
    const cancelled = await Promise.all(
        expired.map(({ id }) => cancelUnpaidOrder(id, now))
    );
    return cancelled.filter((voucher) => voucher !== null);
}

// The transfer arrived after the order was cancelled for non-payment.
export async function restoreCancelledOrder(
    id: string,
    now: Date
): Promise<GiftVoucher | null> {
    const { count } = await prisma.giftVoucher.updateMany({
        where: {
            id,
            status: "CANCELLED",
            cancelReason: "UNPAID",
            cancelledAt: {
                gte: new Date(now.getTime() - RESTORE_WINDOW_DAYS * DAY_MS),
            },
        },
        data: { status: "PENDING", cancelReason: null, cancelledAt: null },
    });
    return reload(id, count);
}

// Whoever took the money gives it back: the account owner for transfers,
// the pedikérka for vouchers paid at the shop. A redeemed voucher can't
// be refunded - the service was provided.
export async function refundVoucher(
    id: string,
    { method, now }: { method: VoucherPaymentMethod; now: Date }
): Promise<GiftVoucher | null> {
    const { count } = await prisma.giftVoucher.updateMany({
        where: { id, status: "PAID", paymentMethod: method, redeemedAt: null },
        data: {
            status: "CANCELLED",
            cancelReason: "REFUNDED",
            cancelledAt: now,
        },
    });
    return reload(id, count);
}

export async function redeemVoucher(
    id: string,
    now: Date,
    { today, allowExpired }: { today: Date; allowExpired: boolean }
): Promise<GiftVoucher | null> {
    const { count } = await prisma.giftVoucher.updateMany({
        where: {
            id,
            status: "PAID",
            redeemedAt: null,
            ...(allowExpired ? {} : { validUntil: { gte: today } }),
        },
        data: { redeemedAt: now },
    });
    return reload(id, count);
}

// A redemption tapped by mistake - only shortly after, not as a way to
// reuse a voucher later.
const UNDO_REDEMPTION_HOURS = 24;

export async function undoRedemption(
    id: string,
    now: Date
): Promise<GiftVoucher | null> {
    const { count } = await prisma.giftVoucher.updateMany({
        where: {
            id,
            redeemedAt: {
                gte: new Date(
                    now.getTime() - UNDO_REDEMPTION_HOURS * 60 * 60 * 1000
                ),
            },
        },
        data: { redeemedAt: null },
    });
    return reload(id, count);
}

export async function extendVoucher(
    id: string,
    validUntil: Date
): Promise<GiftVoucher | null> {
    const { count } = await prisma.giftVoucher.updateMany({
        where: { id, status: "PAID", redeemedAt: null },
        data: { validUntil },
    });
    return reload(id, count);
}

export async function findVoucherByCode(
    code: string
): Promise<GiftVoucher | null> {
    return prisma.giftVoucher.findUnique({ where: { code } });
}

// Monthly (data-retention cron). Only the buyer's personal data goes, the
// rows stay: vouchers for the tax records, unpaid orders (erased
// UNPAID_DELETE_DAYS after cancellation) so their variable symbol is never
// handed out again - a late transfer must not pay for someone else's order.
// A voucher's buyer is erased once it is over (redeemed, expired,
// cancelled) for BUYER_DATA_RETENTION_YEARS.
export async function purgeVoucherData(
    today: Date
): Promise<{ erasedBuyers: number }> {
    const unpaidCutoff = new Date(
        today.getTime() - UNPAID_DELETE_DAYS * DAY_MS
    );
    const buyerCutoff = new Date(
        Date.UTC(
            today.getUTCFullYear() - BUYER_DATA_RETENTION_YEARS,
            today.getUTCMonth(),
            today.getUTCDate()
        )
    );

    const erased = await prisma.giftVoucher.updateMany({
        where: {
            buyerDataErasedAt: null,
            OR: [
                {
                    status: "CANCELLED",
                    cancelReason: "UNPAID",
                    cancelledAt: { lt: unpaidCutoff },
                },
                { redeemedAt: { lt: buyerCutoff } },
                {
                    status: "PAID",
                    redeemedAt: null,
                    validUntil: { lt: buyerCutoff },
                },
                { status: "CANCELLED", cancelledAt: { lt: buyerCutoff } },
            ],
        },
        data: {
            buyerName: null,
            buyerEmail: null,
            buyerPhone: null,
            buyerDataErasedAt: today,
        },
    });

    return { erasedBuyers: erased.count };
}
