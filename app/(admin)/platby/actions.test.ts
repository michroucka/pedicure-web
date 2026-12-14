import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { cancelUnpaidOrder, createVoucherOrder } from "@/lib/vouchers/orders";
import {
    notifyVoucherPaid,
    sendVoucherCancelledEmail,
} from "@/lib/vouchers/notify";
import { getCzechToday } from "@/lib/utils";
import {
    confirmTransferAction,
    refundTransferVoucherAction,
    restoreOrderAction,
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
}));

const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;
const createdIds: string[] = [];

async function pendingOrder() {
    const voucher = await createVoucherOrder(
        {
            amount: 550,
            buyerName: "Jana Testovací",
            buyerEmail: `platby-${crypto.randomUUID().slice(0, 8)}@example.test`,
        },
        getCzechToday()
    );
    createdIds.push(voucher.id);
    return voucher;
}

beforeEach(() => {
    mockedAuth.mockResolvedValue({
        user: { name: "majitel", role: "PAYMENTS" },
    });
});

afterEach(async () => {
    await prisma.giftVoucher.deleteMany({ where: { id: { in: createdIds } } });
    createdIds.length = 0;
    vi.clearAllMocks();
});

describe("confirmTransferAction", () => {
    it("marks the order paid by transfer and sends the voucher", async () => {
        const order = await pendingOrder();

        expect(await confirmTransferAction(order.id)).toEqual({ ok: true });

        const stored = await prisma.giftVoucher.findUniqueOrThrow({
            where: { id: order.id },
        });
        expect(stored.status).toBe("PAID");
        expect(stored.paymentMethod).toBe("TRANSFER");
        expect(stored.paidBy).toBe("majitel");
        expect(notifyVoucherPaid).toHaveBeenCalledWith(
            expect.objectContaining({ id: order.id })
        );
    });

    it("reports an order that was already confirmed", async () => {
        const order = await pendingOrder();
        await confirmTransferAction(order.id);

        expect(await confirmTransferAction(order.id)).toEqual({
            ok: false,
            error: expect.any(String),
        });
        expect(notifyVoucherPaid).toHaveBeenCalledTimes(1);
    });

    it("keeps the pedikérka out", async () => {
        mockedAuth.mockResolvedValue({
            user: { name: "pedikerka", role: "ADMIN" },
        });
        const order = await pendingOrder();

        await expect(confirmTransferAction(order.id)).rejects.toThrow(
            "redirect: /kalendar"
        );
    });
});

describe("refundTransferVoucherAction", () => {
    it("cancels a transfer-paid voucher and tells the buyer", async () => {
        const order = await pendingOrder();
        await confirmTransferAction(order.id);

        expect(await refundTransferVoucherAction(order.id)).toEqual({
            ok: true,
        });
        expect(sendVoucherCancelledEmail).toHaveBeenCalledWith(
            expect.objectContaining({ id: order.id }),
            "REFUNDED"
        );
    });

    it("does not touch an unpaid order", async () => {
        const order = await pendingOrder();

        expect((await refundTransferVoucherAction(order.id)).ok).toBe(false);
    });
});

describe("restoreOrderAction", () => {
    it("restores a late-paid order and confirms the payment at once", async () => {
        const order = await pendingOrder();
        await cancelUnpaidOrder(order.id, new Date());

        expect(await restoreOrderAction(order.id)).toEqual({ ok: true });
        // Restored only to be paid - left PENDING, the daily cron would
        // cancel it again (createdAt is still over 14 days old).
        const stored = await prisma.giftVoucher.findUniqueOrThrow({
            where: { id: order.id },
        });
        expect(stored.status).toBe("PAID");
        expect(stored.paymentMethod).toBe("TRANSFER");
        expect(notifyVoucherPaid).toHaveBeenCalledWith(
            expect.objectContaining({ id: order.id })
        );
    });
});
