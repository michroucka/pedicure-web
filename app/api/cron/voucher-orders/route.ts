import { NextRequest, NextResponse } from "next/server";
import { getCzechToday } from "@/lib/utils";
import { cancelExpiredUnpaidOrders } from "@/lib/vouchers/orders";
import { sendVoucherCancelledEmail } from "@/lib/vouchers/notify";
import { verifyCronRequest } from "@/lib/verify-cron-request";

// Daily: voucher orders unpaid for UNPAID_ORDER_DAYS are cancelled and the
// buyer is told. A transfer that still arrives can be matched by the
// account owner (restore on /platby).
export async function GET(request: NextRequest) {
    const unauthorizedResponse = verifyCronRequest(request);
    if (unauthorizedResponse) return unauthorizedResponse;

    const cancelled = await cancelExpiredUnpaidOrders(getCzechToday());
    await Promise.allSettled(
        cancelled.map((voucher) => sendVoucherCancelledEmail(voucher, "UNPAID"))
    );

    console.log(`Voucher orders: cancelled ${cancelled.length} unpaid`);
    return NextResponse.json({ cancelled: cancelled.length });
}
