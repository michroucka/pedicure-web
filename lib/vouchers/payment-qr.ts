import QRCode from "qrcode";
import type { GiftVoucher } from "@/lib/generated/prisma/client";
import { buildSpayd, getPaymentAccount } from "./spayd";

// PNG, not SVG: e-mail clients (Outlook, Gmail) don't render inline SVG.
export async function renderPaymentQrPng(spayd: string): Promise<Buffer> {
    return QRCode.toBuffer(spayd, {
        type: "png",
        errorCorrectionLevel: "M",
        margin: 2,
        width: 360,
    });
}

export function voucherPaymentSpayd(
    voucher: Pick<GiftVoucher, "amount" | "variableSymbol">
): string {
    return buildSpayd({
        iban: getPaymentAccount().iban,
        amount: voucher.amount,
        variableSymbol: voucher.variableSymbol,
        message: "Darkovy poukaz",
    });
}
