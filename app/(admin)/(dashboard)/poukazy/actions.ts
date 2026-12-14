"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { GiftVoucher } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { idSchema } from "@/lib/validation";
import { getCzechToday } from "@/lib/utils";
import { extractVoucherCode } from "@/lib/vouchers/code";
import {
    extendVoucher,
    findVoucherByCode,
    issueVoucherInPerson,
    markVoucherPaid,
    redeemVoucher,
    refundVoucher,
    undoRedemption,
} from "@/lib/vouchers/orders";
import {
    notifyVoucherPaid,
    sendVoucherCancelledEmail,
    sendVoucherIssuedEmail,
} from "@/lib/vouchers/notify";
import { voucherAmountSchema } from "@/lib/vouchers/rules";

// The pedikérka's voucher actions. Transfers are confirmed only by the
// account owner on /platby - she can't see the bank account.

type Result = { ok: true } | { ok: false; error: string };

const STALE = "Poukaz se mezitím změnil – zavřete ho a otevřete znovu.";

function done(voucher: GiftVoucher | null): Result {
    revalidatePath("/poukazy");
    return voucher ? { ok: true } : { ok: false, error: STALE };
}

// Just the id - the dialog shows the voucher from the list.
export async function findVoucherAction(
    scanned: string
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
    await requireAdmin();
    const code = extractVoucherCode(scanned.slice(0, 200));
    const voucher = code ? await findVoucherByCode(code) : null;
    if (!voucher) {
        return { ok: false, error: "Poukaz s tímto kódem neexistuje." };
    }
    return { ok: true, id: voucher.id };
}

export async function redeemVoucherAction(
    id: string,
    allowExpired: boolean
): Promise<Result> {
    await requireAdmin();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };
    return done(
        await redeemVoucher(id, new Date(), {
            today: getCzechToday(),
            allowExpired: allowExpired === true,
        })
    );
}

export async function undoRedemptionAction(id: string): Promise<Result> {
    await requireAdmin();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };
    const voucher = await undoRedemption(id, new Date());
    revalidatePath("/poukazy");
    return voucher
        ? { ok: true }
        : {
              ok: false,
              error: "Uplatnění jde vrátit jen do 24 hodin.",
          };
}

// An online order the buyer came to pay at the shop.
export async function markPaidInPersonAction(id: string): Promise<Result> {
    const username = await requireAdmin();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };
    const voucher = await markVoucherPaid(id, {
        method: "IN_PERSON",
        by: username,
        paidOn: getCzechToday(),
    });
    if (voucher) after(() => notifyVoucherPaid(voucher));
    return done(voucher);
}

const issueSchema = z.object({
    amount: voucherAmountSchema,
    buyerName: z.string().trim().max(100),
    buyerEmail: z.union([z.literal(""), z.email().max(200)]),
    sendEmail: z.boolean(),
});

// Sold at the shop: paid on the spot, so it's issued straight away.
export async function issueVoucherAction(
    data: z.input<typeof issueSchema>
): Promise<
    { ok: true; code: string; id: string } | { ok: false; error: string }
> {
    const username = await requireAdmin();
    const parsed = issueSchema.safeParse(data);
    if (!parsed.success) {
        return { ok: false, error: "Zkontrolujte částku a e-mail." };
    }
    if (parsed.data.sendEmail && !parsed.data.buyerEmail) {
        return { ok: false, error: "Pro odeslání vyplňte e-mail." };
    }

    const voucher = await issueVoucherInPerson({
        amount: parsed.data.amount,
        buyerName: parsed.data.buyerName,
        buyerEmail: parsed.data.buyerEmail,
        by: username,
        paidOn: getCzechToday(),
    });
    if (parsed.data.sendEmail) after(() => sendVoucherIssuedEmail(voucher));
    revalidatePath("/poukazy");
    return { ok: true, code: voucher.code!, id: voucher.id };
}

const dateSchema = z.iso.date();

export async function extendVoucherAction(
    id: string,
    validUntil: string
): Promise<Result> {
    await requireAdmin();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };
    if (!dateSchema.safeParse(validUntil).success) {
        return { ok: false, error: "Neplatné datum." };
    }
    const date = new Date(`${validUntil}T00:00:00Z`);
    if (date < getCzechToday()) {
        return { ok: false, error: "Datum nemůže být v minulosti." };
    }
    return done(await extendVoucher(id, date));
}

// Only vouchers paid at the shop - she gave the money back in cash.
export async function refundInPersonVoucherAction(id: string): Promise<Result> {
    await requireAdmin();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };
    const voucher = await refundVoucher(id, {
        method: "IN_PERSON",
        now: new Date(),
    });
    if (voucher) after(() => sendVoucherCancelledEmail(voucher, "REFUNDED"));
    return done(voucher);
}

// Again to the buyer, or to a new address (a voucher sold at the shop
// without one, or the buyer lost the e-mail).
export async function sendVoucherEmailAction(
    id: string,
    email?: string
): Promise<Result> {
    await requireAdmin();
    if (!idSchema.safeParse(id).success) return { ok: false, error: STALE };
    if (email !== undefined && !z.email().max(200).safeParse(email).success) {
        return { ok: false, error: "Neplatný e-mail." };
    }

    // Only a voucher that can still be used - a redeemed or expired one in
    // the inbox would look like a gift.
    const voucher = await prisma.giftVoucher.findFirst({
        where: {
            id,
            status: "PAID",
            redeemedAt: null,
            validUntil: { gte: getCzechToday() },
        },
    });
    if (!voucher) return { ok: false, error: STALE };
    const recipient = email ?? voucher.buyerEmail;
    if (!recipient) return { ok: false, error: "Vyplňte e-mail." };

    const updated =
        recipient === voucher.buyerEmail
            ? voucher
            : await prisma.giftVoucher.update({
                  where: { id },
                  data: { buyerEmail: recipient },
              });
    after(() => sendVoucherIssuedEmail(updated));
    revalidatePath("/poukazy");
    return { ok: true };
}
