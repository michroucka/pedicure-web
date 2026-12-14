import type { GiftVoucher } from "@/lib/generated/prisma/client";
import { getVoucherState, type VoucherState } from "./rules";
import { formatVoucherDate } from "./format";

// What the admin voucher list needs, as plain values for the client.
export type VoucherListItem = {
    id: string;
    code: string | null;
    amount: number;
    state: VoucherState;
    variableSymbol: number;
    buyerName: string | null;
    buyerEmail: string | null;
    paymentMethod: "TRANSFER" | "IN_PERSON" | null;
    // YYYY-MM-DD for the date input.
    validUntil: string | null;
    validUntilLabel: string | null;
    paidAtLabel: string | null;
    redeemedAtLabel: string | null;
    canUndoRedemption: boolean;
};

const UNDO_REDEMPTION_MS = 24 * 60 * 60 * 1000;

function formatDateTime(date: Date) {
    return date.toLocaleString("cs-CZ", {
        timeZone: "Europe/Prague",
        day: "numeric",
        month: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

export function toVoucherListItem(
    voucher: GiftVoucher,
    today: Date,
    now: Date
): VoucherListItem {
    return {
        id: voucher.id,
        code: voucher.code,
        amount: voucher.amount,
        state: getVoucherState(voucher, today),
        variableSymbol: voucher.variableSymbol,
        buyerName: voucher.buyerName,
        buyerEmail: voucher.buyerEmail,
        paymentMethod: voucher.paymentMethod,
        validUntil: voucher.validUntil?.toISOString().slice(0, 10) ?? null,
        validUntilLabel: voucher.validUntil
            ? formatVoucherDate(voucher.validUntil)
            : null,
        paidAtLabel: voucher.paidAt ? formatDateTime(voucher.paidAt) : null,
        redeemedAtLabel: voucher.redeemedAt
            ? formatDateTime(voucher.redeemedAt)
            : null,
        canUndoRedemption:
            voucher.redeemedAt !== null &&
            now.getTime() - voucher.redeemedAt.getTime() < UNDO_REDEMPTION_MS,
    };
}
