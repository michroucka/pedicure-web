"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

type ActionResult = { ok: true } | { ok: false; error: string };

// A button that asks first, then runs a server action - for the voucher
// actions that move money or can't be taken back (confirm a payment,
// refund, redeem). The action's error (usually "someone else was faster")
// is shown under the button.
export function ConfirmActionButton({
    action,
    children,
    title,
    description,
    confirmLabel,
    variant = "default",
    className,
}: {
    action: () => Promise<ActionResult>;
    children: ReactNode;
    title: string;
    description: ReactNode;
    confirmLabel: string;
    variant?: "default" | "outline" | "destructive";
    className?: string;
}) {
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    function run() {
        setError(null);
        startTransition(async () => {
            const result = await action();
            if (!result.ok) setError(result.error);
        });
    }

    return (
        <div className={className}>
            <AlertDialog>
                <AlertDialogTrigger asChild>
                    <Button
                        size="lg"
                        variant={variant}
                        className="w-full"
                        disabled={isPending}
                    >
                        {isPending && <Spinner className="size-4" />}
                        {children}
                    </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{title}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {description}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Zpět</AlertDialogCancel>
                        <AlertDialogAction
                            variant={
                                variant === "destructive"
                                    ? "destructive"
                                    : "default"
                            }
                            onClick={run}
                        >
                            {confirmLabel}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            {error && (
                <p
                    className="mt-2 text-sm text-destructive"
                    role="alert"
                >
                    {error}
                </p>
            )}
        </div>
    );
}
