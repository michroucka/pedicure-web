"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { getCzechToday } from "@/lib/utils";
import { VOUCHERS_ENABLED } from "@/lib/vouchers-enabled";
import { MAX_PENDING_ORDERS_PER_EMAIL } from "@/lib/vouchers/rules";
import {
    countPendingOrdersForEmail,
    createVoucherOrder,
} from "@/lib/vouchers/orders";
import { sendVoucherOrderEmails } from "@/lib/vouchers/notify";
import { getPaymentAccount } from "@/lib/vouchers/spayd";
import { voucherOrderSchema, type VoucherOrderInput } from "./schema";

export type VoucherOrderError =
    "invalid" | "verification" | "limit" | "disabled";

export async function submitVoucherOrder(
    data: VoucherOrderInput,
    turnstileToken: string | null
): Promise<{ error: VoucherOrderError }> {
    // proxy.ts already keeps the page away, but a server action can be
    // called from anywhere.
    if (!VOUCHERS_ENABLED) return { error: "disabled" };

    try {
        getPaymentAccount();
    } catch (error) {
        console.error("Voucher order refused:", error);
        return { error: "disabled" };
    }

    const parsed = voucherOrderSchema.safeParse(data);
    if (!parsed.success) return { error: "invalid" };

    // A failed bot check gets no DB query at all.
    if (!(await verifyTurnstileToken(turnstileToken))) {
        return { error: "verification" };
    }

    const { amount, name, email, phone } = parsed.data;
    if (
        (await countPendingOrdersForEmail(email)) >=
        MAX_PENDING_ORDERS_PER_EMAIL
    ) {
        return { error: "limit" };
    }

    const voucher = await createVoucherOrder(
        { amount, buyerName: name, buyerEmail: email, buyerPhone: phone },
        getCzechToday()
    );
    // The buyer sees the payment details right away on the next page -
    // the e-mails don't have to hold up the redirect.
    after(() => sendVoucherOrderEmails(voucher));

    redirect(`/darkovy-poukaz/objednavka/${voucher.orderToken}`);
}
