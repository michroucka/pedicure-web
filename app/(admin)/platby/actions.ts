"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requirePaymentsUser } from "@/lib/require-admin";
import { idSchema } from "@/lib/validation";
import { getCzechToday } from "@/lib/utils";
import {
    markVoucherPaid,
    refundVoucher,
    restoreCancelledOrder,
} from "@/lib/vouchers/orders";
import {
    notifyVoucherPaid,
    sendVoucherCancelledEmail,
} from "@/lib/vouchers/notify";

// The bank account owner's actions. Only they see the account, so only
// they confirm transfers and give money back for them.

type Result = { ok: true } | { ok: false; error: string };

const STALE =
    "Objednávka se mezitím změnila – stránka se obnoví s aktuálním stavem.";

export async function confirmTransferAction(id: string): Promise<Result> {
    const username = await requirePaymentsUser();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };

    const voucher = await markVoucherPaid(id, {
        method: "TRANSFER",
        by: username,
        paidOn: getCzechToday(),
    });
    revalidatePath("/platby");
    if (!voucher) return { ok: false, error: STALE };

    // Rendering the PDF and sending it shouldn't hold up the button.
    after(() => notifyVoucherPaid(voucher));
    return { ok: true };
}

export async function refundTransferVoucherAction(id: string): Promise<Result> {
    await requirePaymentsUser();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };

    const voucher = await refundVoucher(id, {
        method: "TRANSFER",
        now: new Date(),
    });
    revalidatePath("/platby");
    if (!voucher) return { ok: false, error: STALE };

    after(() => sendVoucherCancelledEmail(voucher, "REFUNDED"));
    return { ok: true };
}

// A transfer that arrived after the order was cancelled for non-payment:
// restored and confirmed in one step. Restored alone it would sit as
// PENDING with its old createdAt and the daily cron would cancel it again.
export async function restoreOrderAction(id: string): Promise<Result> {
    const username = await requirePaymentsUser();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };

    const restored = await restoreCancelledOrder(id, new Date());
    const voucher =
        restored &&
        (await markVoucherPaid(id, {
            method: "TRANSFER",
            by: username,
            paidOn: getCzechToday(),
        }));
    revalidatePath("/platby");
    if (!voucher) return { ok: false, error: STALE };

    after(() => notifyVoucherPaid(voucher));
    return { ok: true };
}
