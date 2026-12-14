import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck } from "lucide-react";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CzechText } from "@/components/czech-text";
import { getPaymentAccount } from "@/lib/vouchers/spayd";
import { voucherPaymentSpayd } from "@/lib/vouchers/payment-qr";
import { formatVoucherAmount } from "@/lib/vouchers/format";
import { UNPAID_ORDER_DAYS } from "@/lib/vouchers/rules";

export const metadata: Metadata = {
    title: "Objednávka dárkového poukazu",
    robots: { index: false, follow: false },
};

export default async function VoucherOrderPage({
    params,
}: {
    params: Promise<{ token: string }>;
}) {
    const { token } = await params;
    const voucher = await prisma.giftVoucher.findUnique({
        where: { orderToken: token },
    });
    if (!voucher) notFound();

    const paid = voucher.status === "PAID";
    const cancelled = voucher.status === "CANCELLED";
    const refunded = cancelled && voucher.cancelReason === "REFUNDED";
    // Payment details only while there is something to pay.
    const qrSvg =
        paid || cancelled
            ? ""
            : await QRCode.toString(voucherPaymentSpayd(voucher), {
                  type: "svg",
                  errorCorrectionLevel: "M",
                  margin: 2,
              });
    const amountLabel = formatVoucherAmount(voucher.amount);

    return (
        <CzechText>
            <section>
                <div className="mx-auto max-w-2xl px-4 pt-12 pb-16 sm:px-6 md:pt-16">
                    {paid ? (
                        <>
                            <h1>Poukaz je zaplacený</h1>
                            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                                Platba dorazila a poukaz odešel na{" "}
                                {voucher.buyerEmail ?? "Váš e-mail"}. Děkuji!
                            </p>
                            {voucher.code && (
                                <Button
                                    asChild
                                    size="lg"
                                    className="mt-6"
                                >
                                    <Link href={`/poukaz/${voucher.code}`}>
                                        Zobrazit poukaz
                                    </Link>
                                </Button>
                            )}
                        </>
                    ) : refunded ? (
                        <>
                            <h1>Poukaz byl zrušen</h1>
                            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                                Peníze za poukaz byly vráceny a poukaz už nejde
                                uplatnit.
                            </p>
                        </>
                    ) : cancelled ? (
                        <>
                            <h1>Objednávka byla zrušena</h1>
                            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                                Platba nedorazila včas. Pokud jste ji přesto
                                odeslali, ozvěte se mi prosím.
                            </p>
                        </>
                    ) : (
                        <>
                            <div className="flex items-center gap-3">
                                <CircleCheck className="size-7 shrink-0 text-primary" />
                                <h1>Děkuji za objednávku</h1>
                            </div>
                            <p className="mt-4 text-base leading-relaxed text-pretty text-muted-foreground">
                                Poukaz pošlu e-mailem, jakmile dorazí platba.
                                Platební údaje najdete i v e-mailu.
                            </p>

                            <Card className="mt-8">
                                <CardContent className="flex flex-col gap-6 sm:flex-row sm:items-center">
                                    <dl className="grid flex-1 gap-x-4 text-sm sm:grid-cols-[auto_1fr] sm:gap-y-2 [&_dd]:mb-2 sm:[&_dd]:mb-0 [&_dt]:text-xs sm:[&_dt]:text-sm sm:[&_dt]:whitespace-nowrap">
                                        <dt className="text-muted-foreground">
                                            Částka
                                        </dt>
                                        <dd className="font-heading text-xl text-primary">
                                            {amountLabel}
                                        </dd>
                                        <dt className="text-muted-foreground">
                                            Číslo účtu
                                        </dt>
                                        <dd className="font-medium whitespace-nowrap tabular-nums">
                                            {getPaymentAccount().display}
                                        </dd>
                                        <dt className="text-muted-foreground">
                                            Variabilní symbol
                                        </dt>
                                        <dd className="font-medium tabular-nums">
                                            {voucher.variableSymbol}
                                        </dd>
                                    </dl>
                                    <figure className="mx-auto w-min shrink-0 text-center">
                                        {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing for next/image to optimise */}
                                        <img
                                            src={`data:image/svg+xml;base64,${Buffer.from(qrSvg).toString("base64")}`}
                                            alt="QR platba"
                                            width={176}
                                            height={176}
                                            className="max-w-none rounded-lg bg-white"
                                        />
                                        <figcaption className="mt-2 text-xs text-balance text-muted-foreground">
                                            QR platba pro bankovní aplikaci
                                        </figcaption>
                                    </figure>
                                </CardContent>
                            </Card>

                            <p className="mt-6 text-sm text-pretty text-muted-foreground">
                                Když platba do {UNPAID_ORDER_DAYS} dní nedorazí,
                                objednávka se zruší.
                            </p>
                        </>
                    )}
                </div>
            </section>
        </CzechText>
    );
}
