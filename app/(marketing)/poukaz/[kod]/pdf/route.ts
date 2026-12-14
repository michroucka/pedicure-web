import { NextRequest, NextResponse } from "next/server";
import { getCzechToday } from "@/lib/utils";
import { normalizeVoucherCode } from "@/lib/vouchers/code";
import { findVoucherByCode } from "@/lib/vouchers/orders";
import { getVoucherState } from "@/lib/vouchers/rules";
import { renderVoucherPdf } from "@/lib/vouchers/pdf";

// Download again - only while the voucher can still be used, so a
// redeemed or cancelled one can't be passed around as if it were valid.
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ kod: string }> }
) {
    const code = normalizeVoucherCode(decodeURIComponent((await params).kod));
    const voucher = code ? await findVoucherByCode(code) : null;
    if (
        !voucher?.code ||
        !voucher.validUntil ||
        getVoucherState(voucher, getCzechToday()) !== "valid"
    ) {
        return new NextResponse("Poukaz nenalezen", { status: 404 });
    }

    const pdf = await renderVoucherPdf({
        code: voucher.code,
        amount: voucher.amount,
        validUntil: voucher.validUntil,
    });
    return new NextResponse(new Uint8Array(pdf), {
        headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="darkovy-poukaz-${voucher.code}.pdf"`,
            "Cache-Control": "private, no-store",
        },
    });
}
