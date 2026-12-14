"use client";

import { useState, useTransition } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import {
    VOUCHER_AMOUNT_STEP,
    VOUCHER_MAX_AMOUNT,
    VOUCHER_MIN_AMOUNT,
} from "@/lib/vouchers/rules";
import { issueVoucherAction } from "@/app/(admin)/(dashboard)/poukazy/actions";

const QUICK_AMOUNTS = [500, 1000, 1500, 2000];

// A voucher sold and paid at the shop, issued on the spot.
export function VoucherIssueDialog({
    open,
    onOpenChange,
    onIssued,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onIssued: (id: string) => void;
}) {
    const [amount, setAmount] = useState("");
    const [buyerName, setBuyerName] = useState("");
    const [buyerEmail, setBuyerEmail] = useState("");
    const [sendEmail, setSendEmail] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    function reset() {
        setAmount("");
        setBuyerName("");
        setBuyerEmail("");
        setSendEmail(false);
        setError(null);
    }

    function submit() {
        setError(null);
        startTransition(async () => {
            const result = await issueVoucherAction({
                amount: Number(amount),
                buyerName,
                buyerEmail: buyerEmail.trim(),
                sendEmail,
            });
            if (!result.ok) {
                setError(result.error);
                return;
            }
            reset();
            onIssued(result.id);
        });
    }

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) reset();
                onOpenChange(next);
            }}
        >
            <DialogContent
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="top-[calc(env(safe-area-inset-top)+1rem)] max-h-[calc(100svh-env(safe-area-inset-top)-2rem)] translate-y-0 overflow-y-auto sm:top-1/2 sm:max-h-[90svh] sm:-translate-y-1/2"
            >
                <DialogHeader>
                    <DialogTitle>Vydat poukaz</DialogTitle>
                    <DialogDescription>
                        Prodaný a zaplacený v provozovně. Vytiskněte nebo
                        pošlete PDF, papírové poukazy se dál vydávají jako
                        dosud.
                    </DialogDescription>
                </DialogHeader>

                <form
                    className="flex flex-col gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        submit();
                    }}
                >
                    <div className="flex flex-col gap-2">
                        <span className="text-sm font-medium">Hodnota</span>
                        <div className="grid grid-cols-4 gap-2">
                            {QUICK_AMOUNTS.map((quick) => (
                                <Button
                                    key={quick}
                                    type="button"
                                    variant="outline"
                                    className={cn(
                                        Number(amount) === quick &&
                                            "border-primary bg-primary/10 text-primary"
                                    )}
                                    onClick={() => setAmount(String(quick))}
                                >
                                    {quick}
                                </Button>
                            ))}
                        </div>
                        <Input
                            type="number"
                            inputMode="numeric"
                            min={VOUCHER_MIN_AMOUNT}
                            max={VOUCHER_MAX_AMOUNT}
                            step={VOUCHER_AMOUNT_STEP}
                            placeholder="Jiná částka v Kč"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <span className="text-sm font-medium">
                            Kupující (nepovinné)
                        </span>
                        <Input
                            placeholder="Jméno"
                            value={buyerName}
                            onChange={(e) => setBuyerName(e.target.value)}
                        />
                        <Input
                            type="email"
                            placeholder="E-mail"
                            value={buyerEmail}
                            onChange={(e) => setBuyerEmail(e.target.value)}
                        />
                    </div>
                    <label className="flex items-center gap-3 text-sm">
                        <Checkbox
                            checked={sendEmail}
                            onCheckedChange={(checked) =>
                                setSendEmail(checked === true)
                            }
                        />
                        Poslat poukaz na e-mail
                    </label>

                    {error && (
                        <p
                            className="text-sm text-destructive"
                            role="alert"
                        >
                            {error}
                        </p>
                    )}

                    <Button
                        type="submit"
                        size="lg"
                        disabled={isPending || !amount}
                    >
                        {isPending && <Spinner className="size-4" />}
                        Vydat poukaz
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
