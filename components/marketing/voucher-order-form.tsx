"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Check, Gift, Mail, Phone, UserRound } from "lucide-react";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PrivacyNotice } from "@/components/rezervace/privacy-notice";
import { useTurnstile } from "@/components/rezervace/use-turnstile";
import { CzechText } from "@/components/czech-text";
import { BUSINESS_INFO } from "@/lib/business-info";
import { cn } from "@/lib/utils";
import {
    MAX_PENDING_ORDERS_PER_EMAIL,
    VOUCHER_AMOUNT_STEP,
    VOUCHER_MAX_AMOUNT,
    VOUCHER_MIN_AMOUNT,
} from "@/lib/vouchers/rules";
import {
    voucherOrderSchema,
    type VoucherOrderInput,
} from "@/app/(marketing)/darkovy-poukaz/schema";
import type {
    VoucherOrderError,
    submitVoucherOrder,
} from "@/app/(marketing)/darkovy-poukaz/actions";

const QUICK_AMOUNTS = [500, 1000, 1500, 2000];

const SUBMIT_ERRORS: Record<
    VoucherOrderError,
    { title: string; text: string }
> = {
    invalid: {
        title: "Zkontrolujte údaje",
        text: "Některý údaj ve formuláři není v pořádku.",
    },
    verification: {
        title: "Ověření se nezdařilo",
        text: "Nepodařilo se ověřit, že objednávku odesílá člověk. Zkuste ji prosím odeslat znovu.",
    },
    limit: {
        title: "Příliš mnoho nezaplacených objednávek",
        text: `Na tento e-mail už čekají na zaplacení ${MAX_PENDING_ORDERS_PER_EMAIL} objednávky. Nejdřív je prosím zaplaťte, nebo mi zavolejte na ${BUSINESS_INFO.phoneDisplay}.`,
    },
    disabled: {
        title: "Prodej poukazů je pozastavený",
        text: `Poukaz můžete koupit přímo v provozovně, nebo mi zavolejte na ${BUSINESS_INFO.phoneDisplay}.`,
    },
};

export function VoucherOrderForm({
    submitAction,
}: {
    submitAction: typeof submitVoucherOrder;
}) {
    const {
        register,
        handleSubmit,
        control,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm<VoucherOrderInput>({
        resolver: zodResolver(voucherOrderSchema),
        mode: "onTouched",
        defaultValues: { phone: "", terms: false as unknown as true },
    });
    const turnstile = useTurnstile();
    const [submitError, setSubmitError] = useState<VoucherOrderError | null>(
        null
    );
    // Stays pending until the redirect to the payment page lands.
    const [isRedirecting, startRedirect] = useTransition();
    const isBusy = isSubmitting || isRedirecting;
    const amount = useWatch({ control, name: "amount" });

    function submit(data: VoucherOrderInput) {
        setSubmitError(null);
        startRedirect(async () => {
            try {
                const result = await submitAction(data, turnstile.token);
                if (result?.error) setSubmitError(result.error);
            } finally {
                turnstile.reset();
            }
        });
    }

    return (
        <CzechText>
            <form onSubmit={handleSubmit(submit)}>
                <FieldGroup>
                    <Field>
                        <FieldLabel htmlFor="amount">
                            <Gift className="size-4" />
                            Hodnota poukazu
                        </FieldLabel>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {QUICK_AMOUNTS.map((quick) => (
                                <Button
                                    key={quick}
                                    type="button"
                                    size="lg"
                                    variant="outline"
                                    className={cn(
                                        Number(amount) === quick &&
                                            "border-primary bg-primary/10 text-primary hover:bg-primary/15"
                                    )}
                                    aria-pressed={Number(amount) === quick}
                                    onClick={() =>
                                        setValue("amount", quick, {
                                            shouldValidate: true,
                                        })
                                    }
                                >
                                    {quick.toLocaleString("cs-CZ")} Kč
                                </Button>
                            ))}
                        </div>
                        <div className="relative">
                            <Input
                                id="amount"
                                type="number"
                                inputMode="numeric"
                                min={VOUCHER_MIN_AMOUNT}
                                max={VOUCHER_MAX_AMOUNT}
                                step={VOUCHER_AMOUNT_STEP}
                                placeholder="Jiná částka"
                                className="pr-10"
                                {...register("amount", { valueAsNumber: true })}
                            />
                            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
                                Kč
                            </span>
                        </div>
                        <FieldDescription className="text-xs">
                            Od {VOUCHER_MIN_AMOUNT} do{" "}
                            {VOUCHER_MAX_AMOUNT.toLocaleString("cs-CZ")} Kč, po{" "}
                            {VOUCHER_AMOUNT_STEP} Kč.
                        </FieldDescription>
                        <FieldError
                            errors={[
                                errors.amount && {
                                    message: `Zadejte částku od ${VOUCHER_MIN_AMOUNT} do ${VOUCHER_MAX_AMOUNT.toLocaleString("cs-CZ")} Kč po ${VOUCHER_AMOUNT_STEP} Kč`,
                                },
                            ]}
                        />
                    </Field>

                    <Field>
                        <FieldLabel htmlFor="name">
                            <UserRound className="size-4" />
                            Jméno a příjmení
                        </FieldLabel>
                        <Input
                            id="name"
                            autoComplete="name"
                            placeholder="Jana Nováková"
                            {...register("name")}
                        />
                        <FieldError errors={[errors.name]} />
                    </Field>

                    <Field>
                        <FieldLabel htmlFor="email">
                            <Mail className="size-4" />
                            E-mail
                        </FieldLabel>
                        <Input
                            id="email"
                            type="email"
                            autoComplete="email"
                            placeholder="jana.novakova@seznam.cz"
                            {...register("email")}
                        />
                        <FieldDescription className="text-xs">
                            Pošlu Vám platební údaje a po zaplacení poukaz v
                            PDF.
                        </FieldDescription>
                        <FieldError errors={[errors.email]} />
                    </Field>

                    <Field>
                        <FieldLabel htmlFor="phone">
                            <Phone className="size-4" />
                            Telefon (nepovinný)
                        </FieldLabel>
                        <PhoneInput
                            id="phone"
                            placeholder="+420 123 456 789"
                            {...register("phone")}
                        />
                        <FieldDescription className="text-xs">
                            Jen pro případ, že by s platbou něco nesedělo.
                        </FieldDescription>
                        <FieldError errors={[errors.phone]} />
                    </Field>

                    <Field>
                        <label className="flex items-start gap-3 text-sm leading-relaxed">
                            <Controller
                                control={control}
                                name="terms"
                                render={({ field }) => (
                                    <Checkbox
                                        className="mt-0.5"
                                        checked={field.value === true}
                                        onCheckedChange={(checked) =>
                                            field.onChange(checked === true)
                                        }
                                        onBlur={field.onBlur}
                                        aria-invalid={!!errors.terms}
                                    />
                                )}
                            />
                            <span>
                                Souhlasím s{" "}
                                <Link
                                    href="/obchodni-podminky"
                                    target="_blank"
                                    className="underline underline-offset-2"
                                >
                                    obchodními podmínkami
                                </Link>{" "}
                                prodeje dárkových poukazů.
                            </span>
                        </label>
                        <FieldError errors={[errors.terms]} />
                    </Field>
                </FieldGroup>

                <PrivacyNotice submitted="objednávky" />
                {turnstile.widget}

                {submitError && (
                    <Alert
                        variant="destructive"
                        className="mt-6"
                    >
                        <AlertCircle />
                        <AlertTitle>
                            {SUBMIT_ERRORS[submitError].title}
                        </AlertTitle>
                        <AlertDescription>
                            {SUBMIT_ERRORS[submitError].text}
                        </AlertDescription>
                    </Alert>
                )}

                <Button
                    type="submit"
                    size="lg"
                    className="mt-6 w-full sm:w-auto"
                    disabled={!turnstile.ready || isBusy}
                >
                    {isBusy ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Check className="size-4" />
                    )}
                    {isBusy ? "Odesílám…" : "Objednat poukaz"}
                </Button>
            </form>
        </CzechText>
    );
}
