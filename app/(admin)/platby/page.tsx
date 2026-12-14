import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { LogoutButton } from "@/components/admin/logout-button";
import { ConfirmActionButton } from "@/components/admin/confirm-action-button";
import { formatVoucherAmount, formatVoucherDate } from "@/lib/vouchers/format";
import { RESTORE_WINDOW_DAYS } from "@/lib/vouchers/rules";
import {
    confirmTransferAction,
    refundTransferVoucherAction,
    restoreOrderAction,
} from "./actions";

export const metadata: Metadata = {
    title: "Platby poukazů",
};

const DAY_MS = 24 * 60 * 60 * 1000;

// Cancelled orders older than this can't be restored anymore.
function restoreWindowStart() {
    return new Date(Date.now() - RESTORE_WINDOW_DAYS * DAY_MS);
}

function formatOrderDate(date: Date) {
    return date.toLocaleDateString("cs-CZ", {
        timeZone: "Europe/Prague",
        day: "numeric",
        month: "numeric",
        year: "numeric",
    });
}

// The bank account owner's only page (role PAYMENTS, see proxy.ts). Used
// from a phone next to the banking app: match the variable symbol, tap.
export default async function PaymentsPage() {
    // proxy.ts is the gate; this is the backstop on a hard load.
    const session = await auth();
    if (!session?.user) redirect("/login");
    if (session.user.role !== "PAYMENTS") redirect("/kalendar");

    const [pending, refundable, cancelled] = await Promise.all([
        prisma.giftVoucher.findMany({
            where: { status: "PENDING" },
            orderBy: { createdAt: "asc" },
        }),
        prisma.giftVoucher.findMany({
            where: {
                status: "PAID",
                paymentMethod: "TRANSFER",
                redeemedAt: null,
            },
            orderBy: { paidAt: "desc" },
        }),
        prisma.giftVoucher.findMany({
            where: {
                status: "CANCELLED",
                cancelReason: "UNPAID",
                cancelledAt: { gte: restoreWindowStart() },
            },
            orderBy: { cancelledAt: "desc" },
        }),
    ]);

    async function logout() {
        "use server";
        await signOut({ redirectTo: "/login" });
    }

    return (
        <main className="mx-auto flex min-h-svh w-full max-w-lg flex-col gap-8 p-4 pt-[calc(env(safe-area-inset-top)+1rem)]">
            <header>
                <h1 className="text-2xl">Platby poukazů</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Až platba dorazí na účet, najděte ji podle variabilního
                    symbolu a potvrďte. Kupujícímu pak hned odejde poukaz.
                </p>
            </header>

            <section>
                <h2 className="text-lg font-medium">
                    Čeká na platbu ({pending.length})
                </h2>
                {pending.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                        Žádná objednávka nečeká na platbu.
                    </p>
                ) : (
                    <ul className="mt-3 flex flex-col gap-3">
                        {pending.map((order) => (
                            <li
                                key={order.id}
                                className="rounded-2xl border p-4"
                            >
                                <OrderSummary
                                    variableSymbol={order.variableSymbol}
                                    amount={order.amount}
                                    name={order.buyerName}
                                    detail={`objednáno ${formatOrderDate(order.createdAt)}`}
                                />
                                <ConfirmActionButton
                                    className="mt-4"
                                    action={confirmTransferAction.bind(
                                        null,
                                        order.id
                                    )}
                                    title="Platba dorazila?"
                                    description={`VS ${order.variableSymbol}, ${formatVoucherAmount(order.amount)}. Kupujícímu se hned pošle poukaz.`}
                                    confirmLabel="Ano, potvrdit"
                                >
                                    Platba dorazila
                                </ConfirmActionButton>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            {cancelled.length > 0 && (
                <section>
                    <h2 className="text-lg font-medium">
                        Zrušené pro nezaplacení
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Když platba dorazila pozdě, obnovte objednávku – tím se
                        platba rovnou potvrdí.
                    </p>
                    <ul className="mt-3 flex flex-col gap-3">
                        {cancelled.map((order) => (
                            <li
                                key={order.id}
                                className="rounded-2xl border p-4"
                            >
                                <OrderSummary
                                    variableSymbol={order.variableSymbol}
                                    amount={order.amount}
                                    name={order.buyerName}
                                    detail={`zrušeno ${formatOrderDate(order.cancelledAt!)}`}
                                />
                                <ConfirmActionButton
                                    className="mt-4"
                                    variant="outline"
                                    action={restoreOrderAction.bind(
                                        null,
                                        order.id
                                    )}
                                    title="Platba dorazila pozdě?"
                                    description={`VS ${order.variableSymbol}, ${formatVoucherAmount(order.amount)}. Objednávka se obnoví a kupujícímu se hned pošle poukaz.`}
                                    confirmLabel="Ano, obnovit a potvrdit"
                                >
                                    Platba dorazila, obnovit
                                </ConfirmActionButton>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {refundable.length > 0 && (
                <section>
                    <h2 className="text-lg font-medium">
                        Zaplacené, zatím neuplatněné
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Při odstoupení od smlouvy nejdřív vraťte peníze na účet
                        kupujícího, pak poukaz zrušte.
                    </p>
                    <ul className="mt-3 flex flex-col gap-3">
                        {refundable.map((voucher) => (
                            <li
                                key={voucher.id}
                                className="rounded-2xl border p-4"
                            >
                                <OrderSummary
                                    variableSymbol={voucher.variableSymbol}
                                    amount={voucher.amount}
                                    name={voucher.buyerName}
                                    detail={`${voucher.code}, platí do ${formatVoucherDate(voucher.validUntil!)}`}
                                />
                                <ConfirmActionButton
                                    className="mt-4"
                                    variant="outline"
                                    action={refundTransferVoucherAction.bind(
                                        null,
                                        voucher.id
                                    )}
                                    title="Zrušit poukaz?"
                                    description={`Poukaz ${voucher.code} už nepůjde uplatnit a kupující dostane e-mail, že peníze byly vráceny. Vrátili jste je?`}
                                    confirmLabel="Zrušit poukaz"
                                >
                                    Zrušit a vrátit peníze
                                </ConfirmActionButton>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <form
                action={logout}
                className="mt-auto"
            >
                <LogoutButton />
            </form>
        </main>
    );
}

function OrderSummary({
    variableSymbol,
    amount,
    name,
    detail,
}: {
    variableSymbol: number;
    amount: number;
    name: string | null;
    detail: string;
}) {
    return (
        <div className="flex items-start justify-between gap-4">
            <div>
                <p className="text-xs text-muted-foreground">
                    Variabilní symbol
                </p>
                <p className="text-2xl font-semibold tabular-nums">
                    {variableSymbol}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                    {name ?? "–"} · {detail}
                </p>
            </div>
            <p className="shrink-0 text-xl font-semibold tabular-nums">
                {formatVoucherAmount(amount)}
            </p>
        </div>
    );
}
