import { z } from "zod";
import type { GiftVoucher } from "@/lib/generated/prisma/client";

export const VOUCHER_MIN_AMOUNT = 300;
export const VOUCHER_MAX_AMOUNT = 2000;
export const VOUCHER_AMOUNT_STEP = 50;
export const VOUCHER_VALIDITY_MONTHS = 12;
// Unpaid orders are cancelled after this many days...
export const UNPAID_ORDER_DAYS = 14;
// ...can be restored this long after (a late transfer)...
export const RESTORE_WINDOW_DAYS = 30;
// ...and lose the buyer's name/e-mail/phone after this long. The row stays,
// so its variable symbol is never reused. Longer than the restore window.
export const UNPAID_DELETE_DAYS = 60;
// Buyer's name/e-mail/phone are erased this long after the voucher is
// redeemed, expired or cancelled (same limitation period as clients).
export const BUYER_DATA_RETENTION_YEARS = 3;
export const MAX_PENDING_ORDERS_PER_EMAIL = 3;

export const voucherAmountSchema = z
    .number()
    .int()
    .min(VOUCHER_MIN_AMOUNT)
    .max(VOUCHER_MAX_AMOUNT)
    .refine((amount) => amount % VOUCHER_AMOUNT_STEP === 0);

// UTC-midnight dates, same convention as Booking.date (getCzechToday()).
export function computeValidUntil(paidOn: Date): Date {
    return new Date(
        Date.UTC(
            paidOn.getUTCFullYear(),
            paidOn.getUTCMonth() + VOUCHER_VALIDITY_MONTHS + 1,
            0
        )
    );
}

export type VoucherState =
    "pending" | "valid" | "redeemed" | "expired" | "cancelled";

export function getVoucherState(
    voucher: Pick<GiftVoucher, "status" | "validUntil" | "redeemedAt">,
    today: Date
): VoucherState {
    if (voucher.status === "PENDING") return "pending";
    if (voucher.status === "CANCELLED") return "cancelled";
    if (voucher.redeemedAt) return "redeemed";
    if (voucher.validUntil && voucher.validUntil < today) return "expired";
    return "valid";
}
