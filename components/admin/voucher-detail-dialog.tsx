"use client";

import { useState, useTransition, type ReactNode } from "react";
import { CalendarClock, Download, Mail } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmActionButton } from "@/components/admin/confirm-action-button";
import {
    VOUCHER_STATE_LABEL,
    VoucherStateBadge,
} from "@/components/admin/voucher-state-badge";
import { formatVoucherAmount } from "@/lib/vouchers/format";
import type { VoucherListItem } from "@/lib/vouchers/list-item";
import {
    extendVoucherAction,
    markPaidInPersonAction,
    redeemVoucherAction,
    refundInPersonVoucherAction,
    sendVoucherEmailAction,
    undoRedemptionAction,
} from "@/app/(admin)/(dashboard)/poukazy/actions";

const PAYMENT_LABEL = {
    TRANSFER: "převodem",
    IN_PERSON: "v provozovně",
} as const;

export function VoucherDetailDialog({
    voucher,
    onOpenChange,
}: {
    voucher: VoucherListItem | null;
    onOpenChange: (open: boolean) => void;
}) {
    if (!voucher) return null;
    const { state } = voucher;
    const amountLabel = formatVoucherAmount(voucher.amount);

    return (
        <Dialog
            open
            onOpenChange={onOpenChange}
        >
            <DialogContent
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="top-[calc(env(safe-area-inset-top)+1rem)] max-h-[calc(100svh-env(safe-area-inset-top)-2rem)] translate-y-0 overflow-y-auto sm:top-1/2 sm:max-h-[90svh] sm:-translate-y-1/2"
            >
                <DialogHeader>
                    <DialogTitle className="tracking-wide tabular-nums">
                        {voucher.code ??
                            `Objednávka VS ${voucher.variableSymbol}`}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        {VOUCHER_STATE_LABEL[state]}
                    </DialogDescription>
                </DialogHeader>

                {/* The answer at the counter - big enough to read at a glance. */}
                <div className="flex items-center justify-between gap-4 rounded-2xl bg-muted/60 p-4">
                    <span className="font-heading text-3xl tabular-nums">
                        {amountLabel}
                    </span>
                    <VoucherStateBadge
                        state={state}
                        className="px-3 py-1 text-sm"
                    />
                </div>

                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                    {voucher.validUntilLabel && (
                        <Row label="Platí do">{voucher.validUntilLabel}</Row>
                    )}
                    {voucher.redeemedAtLabel && (
                        <Row label="Uplatněno">{voucher.redeemedAtLabel}</Row>
                    )}
                    {voucher.paidAtLabel && voucher.paymentMethod && (
                        <Row label="Zaplaceno">
                            {voucher.paidAtLabel},{" "}
                            {PAYMENT_LABEL[voucher.paymentMethod]}
                        </Row>
                    )}
                    <Row label="Kupující">
                        {[voucher.buyerName, voucher.buyerEmail]
                            .filter(Boolean)
                            .join(", ") || "–"}
                    </Row>
                    <Row label="VS">{voucher.variableSymbol}</Row>
                </dl>

                <div className="flex flex-col gap-3">
                    {state === "pending" && (
                        <ConfirmActionButton
                            action={() => markPaidInPersonAction(voucher.id)}
                            title="Zaplaceno v provozovně?"
                            description={`Kupující Vám zaplatil ${amountLabel} na místě. Poukaz se vydá a pošle e-mailem.`}
                            confirmLabel="Ano, zaplaceno"
                        >
                            Zaplaceno v provozovně
                        </ConfirmActionButton>
                    )}

                    {state === "valid" && (
                        <ConfirmActionButton
                            action={() =>
                                redeemVoucherAction(voucher.id, false)
                            }
                            title="Uplatnit poukaz?"
                            description={`${amountLabel} se odečte celých, poukaz pak už nepůjde použít.`}
                            confirmLabel="Uplatnit"
                        >
                            Uplatnit poukaz
                        </ConfirmActionButton>
                    )}

                    {state === "expired" && (
                        <ConfirmActionButton
                            action={() => redeemVoucherAction(voucher.id, true)}
                            title="Uplatnit propadlý poukaz?"
                            description={`Platnost skončila ${voucher.validUntilLabel}. Uplatnit ho i tak?`}
                            confirmLabel="Uplatnit i tak"
                        >
                            Uplatnit i tak
                        </ConfirmActionButton>
                    )}

                    {state === "redeemed" && voucher.canUndoRedemption && (
                        <ConfirmActionButton
                            variant="outline"
                            action={() => undoRedemptionAction(voucher.id)}
                            title="Vrátit uplatnění?"
                            description="Poukaz bude znovu platný. Jen pro omylem uplatněný poukaz."
                            confirmLabel="Vrátit"
                        >
                            Vrátit uplatnění
                        </ConfirmActionButton>
                    )}

                    {(state === "valid" || state === "expired") &&
                        voucher.validUntil && (
                            <ExtendForm
                                key={`${voucher.id}-${voucher.validUntil}`}
                                id={voucher.id}
                                validUntil={voucher.validUntil}
                            />
                        )}

                    {state === "valid" && voucher.code && (
                        <>
                            <SendEmailForm
                                key={voucher.id}
                                id={voucher.id}
                                email={voucher.buyerEmail}
                            />
                            <Button
                                asChild
                                size="lg"
                                variant="outline"
                            >
                                <a
                                    href={`/poukaz/${voucher.code}/pdf`}
                                    download
                                >
                                    <Download className="size-4" />
                                    Stáhnout PDF
                                </a>
                            </Button>
                        </>
                    )}

                    {state === "valid" &&
                        voucher.paymentMethod === "IN_PERSON" && (
                            <ConfirmActionButton
                                variant="destructive"
                                action={() =>
                                    refundInPersonVoucherAction(voucher.id)
                                }
                                title="Zrušit poukaz a vrátit peníze?"
                                description={`Vraťte kupujícímu ${amountLabel}. Poukaz už nepůjde uplatnit.`}
                                confirmLabel="Zrušit poukaz"
                            >
                                Zrušit a vrátit peníze
                            </ConfirmActionButton>
                        )}

                    {state === "valid" &&
                        voucher.paymentMethod === "TRANSFER" && (
                            <p className="text-xs text-muted-foreground">
                                Poukaz zaplacený převodem ruší a peníze vrací
                                majitel účtu.
                            </p>
                        )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words">{children}</dd>
        </>
    );
}

function ExtendForm({ id, validUntil }: { id: string; validUntil: string }) {
    const [value, setValue] = useState(validUntil);
    const [message, setMessage] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    return (
        <form
            className="flex flex-col gap-1"
            onSubmit={(e) => {
                e.preventDefault();
                setMessage(null);
                startTransition(async () => {
                    const result = await extendVoucherAction(id, value);
                    setMessage(result.ok ? "Platnost změněna." : result.error);
                });
            }}
        >
            <span className="flex items-center gap-1 text-sm font-medium">
                <CalendarClock className="size-4" />
                Změnit platnost
            </span>
            <div className="flex gap-2">
                <Input
                    type="date"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    className="flex-1"
                />
                <Button
                    type="submit"
                    variant="outline"
                    disabled={isPending || value === validUntil || !value}
                >
                    {isPending && <Spinner className="size-4" />}
                    Uložit
                </Button>
            </div>
            {message && (
                <p className="text-xs text-muted-foreground">{message}</p>
            )}
        </form>
    );
}

function SendEmailForm({ id, email }: { id: string; email: string | null }) {
    const [value, setValue] = useState(email ?? "");
    const [message, setMessage] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    return (
        <form
            className="flex flex-col gap-1"
            onSubmit={(e) => {
                e.preventDefault();
                setMessage(null);
                startTransition(async () => {
                    const result = await sendVoucherEmailAction(
                        id,
                        value.trim()
                    );
                    setMessage(result.ok ? "Poukaz odeslán." : result.error);
                });
            }}
        >
            <span className="flex items-center gap-1 text-sm font-medium">
                <Mail className="size-4" />
                Poslat poukaz e-mailem
            </span>
            <div className="flex gap-2">
                <Input
                    type="email"
                    value={value}
                    placeholder="e-mail"
                    onChange={(e) => setValue(e.target.value)}
                    className="flex-1"
                />
                <Button
                    type="submit"
                    variant="outline"
                    disabled={isPending || !value.trim()}
                >
                    {isPending && <Spinner className="size-4" />}
                    Poslat
                </Button>
            </div>
            {message && (
                <p className="text-xs text-muted-foreground">{message}</p>
            )}
        </form>
    );
}
