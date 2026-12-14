import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createVoucherOrder } from "@/lib/vouchers/orders";
import { sendVoucherCancelledEmail } from "@/lib/vouchers/notify";
import { getCzechToday } from "@/lib/utils";
import { GET } from "./route";

vi.mock("@/lib/vouchers/notify", () => ({
    sendVoucherCancelledEmail: vi.fn(),
}));

const CRON_SECRET = "test-cron-secret";
const createdIds: string[] = [];

function cronRequest(authorization = `Bearer ${CRON_SECRET}`) {
    return new NextRequest("https://example.test/api/cron/voucher-orders", {
        headers: { authorization },
    });
}

async function orderCreatedDaysAgo(days: number) {
    const order = await createVoucherOrder(
        {
            amount: 500,
            buyerName: "Jana Testovací",
            buyerEmail: `cron-${crypto.randomUUID().slice(0, 8)}@example.test`,
        },
        getCzechToday()
    );
    createdIds.push(order.id);
    return prisma.giftVoucher.update({
        where: { id: order.id },
        data: { createdAt: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
    });
}

beforeEach(() => {
    vi.stubEnv("CRON_SECRET", CRON_SECRET);
});

afterEach(async () => {
    await prisma.giftVoucher.deleteMany({ where: { id: { in: createdIds } } });
    createdIds.length = 0;
    vi.clearAllMocks();
    vi.unstubAllEnvs();
});

describe("GET /api/cron/voucher-orders", () => {
    it("cancels orders unpaid for over 14 days and tells the buyer", async () => {
        const stale = await orderCreatedDaysAgo(20);
        const fresh = await orderCreatedDaysAgo(3);

        const response = await GET(cronRequest());

        expect(response.status).toBe(200);
        const [staleNow, freshNow] = await Promise.all([
            prisma.giftVoucher.findUniqueOrThrow({ where: { id: stale.id } }),
            prisma.giftVoucher.findUniqueOrThrow({ where: { id: fresh.id } }),
        ]);
        expect(staleNow.status).toBe("CANCELLED");
        expect(staleNow.cancelReason).toBe("UNPAID");
        expect(freshNow.status).toBe("PENDING");
        expect(sendVoucherCancelledEmail).toHaveBeenCalledWith(
            expect.objectContaining({ id: stale.id }),
            "UNPAID"
        );
    });

    it("rejects a request without the cron secret", async () => {
        const response = await GET(cronRequest("Bearer wrong"));

        expect(response.status).toBe(401);
    });
});
