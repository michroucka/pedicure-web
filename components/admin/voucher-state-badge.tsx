import type { VoucherState } from "@/lib/vouchers/rules";
import { cn } from "@/lib/utils";

export const VOUCHER_STATE_LABEL: Record<VoucherState, string> = {
    pending: "Čeká na platbu",
    valid: "Platný",
    redeemed: "Uplatněný",
    expired: "Propadlý",
    cancelled: "Zrušený",
};

const STATE_CLASSES: Record<VoucherState, string> = {
    pending: "bg-amber-100 text-amber-900",
    valid: "bg-emerald-100 text-emerald-900",
    redeemed: "bg-muted text-muted-foreground",
    expired: "bg-red-100 text-red-900",
    cancelled: "bg-muted text-muted-foreground line-through",
};

export function VoucherStateBadge({
    state,
    className,
}: {
    state: VoucherState;
    className?: string;
}) {
    return (
        <span
            className={cn(
                "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium",
                STATE_CLASSES[state],
                className
            )}
        >
            {VOUCHER_STATE_LABEL[state]}
        </span>
    );
}
