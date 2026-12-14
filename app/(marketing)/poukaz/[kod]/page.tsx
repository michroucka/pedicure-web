import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import QRCode from "qrcode";
import { Download, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CzechText } from "@/components/czech-text";
import { BOOKING_ENABLED } from "@/lib/booking-enabled";
import { BUSINESS_INFO } from "@/lib/business-info";
import { getCzechToday } from "@/lib/utils";
import {
    normalizeVoucherCode,
    safeDecodeURIComponent,
} from "@/lib/vouchers/code";
import { findVoucherByCode } from "@/lib/vouchers/orders";
import { getVoucherState, type VoucherState } from "@/lib/vouchers/rules";
import {
    formatVoucherAmount,
    formatVoucherDate,
    voucherPublicUrl,
} from "@/lib/vouchers/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
    title: "Dárkový poukaz",
    robots: { index: false, follow: false },
};

// What anyone scanning the voucher's QR code sees. Deliberately no buyer
// data and no redemption date - the code is printed on the voucher, so
// whoever holds it may know its value and whether it still works, nothing
// more. Redeeming happens in the admin (scanner), not here.
const STATE_LABEL: Record<Exclude<VoucherState, "pending">, string> = {
    valid: "Platný",
    redeemed: "Uplatněný",
    expired: "Propadlý",
    cancelled: "Zrušený",
};

export default async function VoucherPage({
    params,
}: {
    params: Promise<{ kod: string }>;
}) {
    const raw = safeDecodeURIComponent((await params).kod);
    const code = raw === null ? null : normalizeVoucherCode(raw);
    if (!code) notFound();
    // One URL per voucher, whatever was typed into the address bar.
    if (code !== raw) permanentRedirect(`/poukaz/${code}`);

    const voucher = await findVoucherByCode(code);
    if (!voucher?.validUntil) notFound();
    const state = getVoucherState(voucher, getCzechToday());
    if (state === "pending") notFound();
    const valid = state === "valid";
    // Same QR as on the PDF, so the recipient can show it from the phone.
    const qrSvg = valid
        ? await QRCode.toString(voucherPublicUrl(code), {
              type: "svg",
              errorCorrectionLevel: "M",
              margin: 2,
          })
        : null;

    return (
        <CzechText>
            <section>
                <div className="mx-auto max-w-xl px-4 pt-12 pb-16 sm:px-6 md:pt-16">
                    <Card>
                        <CardContent className="flex flex-col items-center gap-2 py-4 text-center">
                            <Gift className="size-8 text-primary" />
                            <h1 className="mt-2">Dárkový poukaz</h1>
                            <p className="font-heading text-4xl text-primary">
                                {formatVoucherAmount(voucher.amount)}
                            </p>
                            <p className="mt-1 text-sm tracking-[0.18em] text-muted-foreground">
                                {code}
                            </p>
                            <span
                                className={cn(
                                    "mt-4 rounded-full px-3 py-1 text-sm font-medium",
                                    valid
                                        ? "bg-primary/10 text-primary"
                                        : "bg-muted text-muted-foreground"
                                )}
                            >
                                {STATE_LABEL[state]}
                            </span>
                            <p className="mt-2 text-sm text-pretty text-muted-foreground">
                                {valid &&
                                    `Platí do ${formatVoucherDate(voucher.validUntil)}. Uplatní se celý při jedné návštěvě.`}
                                {state === "redeemed" &&
                                    "Tento poukaz už byl uplatněn."}
                                {state === "expired" &&
                                    `Platnost skončila ${formatVoucherDate(voucher.validUntil)}. Pokud ho chcete i tak využít, ozvěte se mi.`}
                                {state === "cancelled" &&
                                    "Tento poukaz byl zrušen a nejde uplatnit."}
                            </p>
                            {qrSvg && (
                                <figure className="mt-6 w-min">
                                    {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing for next/image to optimise */}
                                    <img
                                        src={`data:image/svg+xml;base64,${Buffer.from(qrSvg).toString("base64")}`}
                                        alt={`QR kód poukazu ${code}`}
                                        width={176}
                                        height={176}
                                        className="max-w-none rounded-lg bg-white"
                                    />
                                    <figcaption className="mt-2 text-xs text-balance text-muted-foreground">
                                        Při návštěvě stačí ukázat tento kód
                                    </figcaption>
                                </figure>
                            )}
                            {valid && (
                                <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                                    {BOOKING_ENABLED && (
                                        <Button
                                            asChild
                                            size="lg"
                                        >
                                            <Link href="/rezervace">
                                                Objednat se
                                            </Link>
                                        </Button>
                                    )}
                                    <Button
                                        asChild
                                        size="lg"
                                        variant="outline"
                                    >
                                        <a
                                            href={`/poukaz/${code}/pdf`}
                                            download
                                        >
                                            <Download data-icon="inline-start" />
                                            Stáhnout PDF
                                        </a>
                                    </Button>
                                </div>
                            )}
                            {(state === "expired" || state === "cancelled") && (
                                <Button
                                    asChild
                                    size="lg"
                                    variant="outline"
                                    className="mt-6"
                                >
                                    <a href={`tel:${BUSINESS_INFO.phone}`}>
                                        Zavolat {BUSINESS_INFO.phoneDisplay}
                                    </a>
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </section>
        </CzechText>
    );
}
