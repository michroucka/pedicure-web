import { BUSINESS_INFO } from "@/lib/business-info";

const NBSP = " ";

// "1 500 Kč" - non-breaking spaces so the amount never wraps apart.
export function formatVoucherAmount(amount: number): string {
    const digits = String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
    return `${digits}${NBSP}Kč`;
}

// "31. 8. 2027" from a UTC-midnight date (GiftVoucher.validUntil).
export function formatVoucherDate(date: Date): string {
    return [date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear()]
        .map(String)
        .join(`.${NBSP}`);
}

// Printed in every voucher's QR code - must never change (see the design
// doc): vouchers with this URL are already in circulation.
export function voucherPublicUrl(code: string): string {
    return `${BUSINESS_INFO.siteUrl}/poukaz/${code}`;
}
