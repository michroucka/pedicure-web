import { getResendClient } from "@/lib/resend-client";
import { EMAIL_FROM } from "@/lib/business-info";
import { sendPushNotification } from "@/lib/send-push";
import type { GiftVoucher } from "@/lib/generated/prisma/client";
import type { VoucherCancelReason } from "@/lib/generated/prisma/enums";
import { VoucherEmail } from "@/emails/voucher-email";
import { BUSINESS_INFO } from "@/lib/business-info";
import {
    formatVoucherAmount,
    formatVoucherDate,
    voucherPublicUrl,
} from "./format";
import { renderVoucherPdf } from "./pdf";
import { renderPaymentQrPng, voucherPaymentSpayd } from "./payment-qr";
import { getPaymentAccount } from "./spayd";
import { UNPAID_ORDER_DAYS } from "./rules";

// Every e-mail here goes out after the state change is already in the DB.
// A failing or unconfigured Resend is logged and swallowed - it must never
// undo a recorded payment or break the page that triggered it.

const PAYMENTS_URL = "https://admin.pedikurakralovice.cz/platby";
const QR_CONTENT_ID = "qr-platba";

type Email = Parameters<
    NonNullable<ReturnType<typeof getResendClient>>["emails"]["send"]
>[0];

// Resolves to whether the e-mail went out; failures are logged, not thrown.
async function send(email: Email, what: string): Promise<boolean> {
    const resend = getResendClient();
    if (!resend) {
        console.error(`RESEND_API_KEY is not set, ${what} not sent.`);
        return false;
    }
    try {
        const { error } = await resend.emails.send(email);
        if (error) {
            console.error(`Failed to send ${what}:`, error);
            return false;
        }
        return true;
    } catch (error) {
        console.error(`Failed to send ${what}:`, error);
        return false;
    }
}

export function orderPageUrl(voucher: Pick<GiftVoucher, "orderToken">) {
    return `${BUSINESS_INFO.siteUrl}/darkovy-poukaz/objednavka/${voucher.orderToken}`;
}

export async function sendVoucherOrderEmails(
    voucher: GiftVoucher
): Promise<void> {
    const amountLabel = formatVoucherAmount(voucher.amount);

    if (voucher.buyerEmail) {
        await send(
            {
                from: EMAIL_FROM,
                to: voucher.buyerEmail,
                subject: `Objednávka dárkového poukazu – VS ${voucher.variableSymbol}`,
                react: VoucherEmail({
                    variant: "ordered",
                    amountLabel,
                    variableSymbol: voucher.variableSymbol,
                    accountNumber: getPaymentAccount().display,
                    qrImageSrc: `cid:${QR_CONTENT_ID}`,
                    orderUrl: orderPageUrl(voucher),
                }),
                attachments: [
                    {
                        filename: `${QR_CONTENT_ID}.png`,
                        content: await renderPaymentQrPng(
                            voucherPaymentSpayd(voucher)
                        ),
                        contentId: QR_CONTENT_ID,
                    },
                ],
            },
            "voucher order e-mail"
        );
    }

    const owner = process.env.VOUCHER_PAYMENT_NOTIFY_EMAIL;
    if (!owner) {
        console.error(
            "VOUCHER_PAYMENT_NOTIFY_EMAIL is not set, owner not notified."
        );
        return;
    }
    await send(
        {
            from: EMAIL_FROM,
            to: owner,
            subject: `Nová objednávka poukazu – VS ${voucher.variableSymbol}, ${amountLabel}`,
            text: [
                `Přijde platba za dárkový poukaz:`,
                ``,
                `Variabilní symbol: ${voucher.variableSymbol}`,
                `Částka: ${amountLabel}`,
                `Kupující: ${voucher.buyerName ?? "–"}`,
                ``,
                `Až platba dorazí, potvrďte ji tady: ${PAYMENTS_URL}`,
            ].join("\n"),
        },
        "voucher owner notification"
    );
}

// Resolves to false when the buyer should have got the voucher and didn't
// (a voucher without an e-mail address has nothing to send - true).
export async function sendVoucherIssuedEmail(
    voucher: GiftVoucher
): Promise<boolean> {
    if (!voucher.buyerEmail || !voucher.code || !voucher.validUntil) {
        return true;
    }

    let pdf: Buffer;
    try {
        pdf = await renderVoucherPdf({
            code: voucher.code,
            amount: voucher.amount,
            validUntil: voucher.validUntil,
        });
    } catch (error) {
        console.error("Failed to render voucher PDF:", error);
        return false;
    }
    return send(
        {
            from: EMAIL_FROM,
            to: voucher.buyerEmail,
            subject: "Váš dárkový poukaz",
            react: VoucherEmail({
                variant: "issued",
                amountLabel: formatVoucherAmount(voucher.amount),
                code: voucher.code,
                validUntilLabel: formatVoucherDate(voucher.validUntil),
                voucherUrl: voucherPublicUrl(voucher.code),
            }),
            attachments: [
                {
                    filename: `darkovy-poukaz-${voucher.code}.pdf`,
                    content: pdf,
                },
            ],
        },
        "voucher e-mail"
    );
}

// After any payment confirmation (transfer or at the shop).
// The push goes out even when the e-mail fails - it's the only way anyone
// learns the buyer paid and has no voucher.
export async function notifyVoucherPaid(voucher: GiftVoucher): Promise<void> {
    const delivered = await sendVoucherIssuedEmail(voucher);
    await sendPushNotification({
        title: "🎁 Prodán dárkový poukaz",
        body: `${formatVoucherAmount(voucher.amount)}${voucher.buyerName ? ` – ${voucher.buyerName}` : ""}${delivered ? "" : " – poukaz se nepodařilo odeslat, pošlete ho ze sekce Poukazy"}`,
        url: "/poukazy",
    });
}

const CANCELLED_COPY: Record<
    VoucherCancelReason,
    { subject: string; body: string }
> = {
    UNPAID: {
        subject: "Objednávka dárkového poukazu zrušena",
        body: `objednávku dárkového poukazu jsem zrušila, protože do ${UNPAID_ORDER_DAYS} dní platba nedorazila. Pokud jste platbu přesto odeslali, ozvěte se mi prosím.`,
    },
    REFUNDED: {
        subject: "Dárkový poukaz zrušen",
        body: "dárkový poukaz jsem zrušila a peníze za něj byly vráceny. Poukaz už nejde uplatnit.",
    },
};

export async function sendVoucherCancelledEmail(
    voucher: GiftVoucher,
    reason: VoucherCancelReason
): Promise<void> {
    if (!voucher.buyerEmail) return;
    const copy = CANCELLED_COPY[reason];
    await send(
        {
            from: EMAIL_FROM,
            to: voucher.buyerEmail,
            subject: copy.subject,
            text: [
                "Dobrý den,",
                "",
                copy.body,
                "",
                `Objednávka: VS ${voucher.variableSymbol}, ${formatVoucherAmount(voucher.amount)}`,
                "",
                `${BUSINESS_INFO.practitioner}, ${BUSINESS_INFO.name}`,
                `${BUSINESS_INFO.phoneDisplay} · ${BUSINESS_INFO.email}`,
            ].join("\n"),
        },
        "voucher cancellation e-mail"
    );
}
