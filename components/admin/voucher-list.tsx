"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus, ScanLine, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VoucherStateBadge } from "@/components/admin/voucher-state-badge";
import { VoucherDetailDialog } from "@/components/admin/voucher-detail-dialog";
import { VoucherScannerDialog } from "@/components/admin/voucher-scanner-dialog";
import { VoucherIssueDialog } from "@/components/admin/voucher-issue-dialog";
import { normalizeForSearch } from "@/lib/utils";
import { formatVoucherAmount } from "@/lib/vouchers/format";
import type { VoucherListItem } from "@/lib/vouchers/list-item";
import type { VoucherState } from "@/lib/vouchers/rules";

const FILTERS: { value: string; label: string; states: VoucherState[] }[] = [
    { value: "valid", label: "Platné", states: ["valid"] },
    { value: "pending", label: "Nezaplacené", states: ["pending"] },
    {
        value: "done",
        label: "Ostatní",
        states: ["redeemed", "expired", "cancelled"],
    },
];

export function VoucherList({
    vouchers,
    presets,
}: {
    vouchers: VoucherListItem[];
    presets: number[];
}) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("valid");
    // By id, so the open dialog follows the list after an action refreshes it.
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [isIssueOpen, setIsIssueOpen] = useState(false);

    const normalized = normalizeForSearch(query.trim()).replaceAll("-", "");
    const filtered = normalized
        ? // Searching looks through everything, whatever the tab.
          vouchers.filter(
              (v) =>
                  (v.code?.replaceAll("-", "").toLowerCase() ?? "").includes(
                      normalized
                  ) ||
                  String(v.variableSymbol).includes(normalized) ||
                  normalizeForSearch(v.buyerName ?? "").includes(normalized) ||
                  (v.buyerEmail?.toLowerCase().includes(normalized) ?? false)
          )
        : vouchers.filter((v) =>
              FILTERS.find((f) => f.value === filter)!.states.includes(v.state)
          );
    const selected = vouchers.find((v) => v.id === selectedId) ?? null;

    function openVoucher(id: string) {
        setSelectedId(id);
        // A voucher found by the scanner may be newer than this list.
        router.refresh();
    }

    return (
        <div className="flex flex-col gap-3 px-4 pb-4">
            <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                    size="lg"
                    onClick={() => setIsScannerOpen(true)}
                >
                    <ScanLine className="size-5" />
                    Načíst poukaz
                </Button>
                <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setIsIssueOpen(true)}
                >
                    <Plus className="size-5" />
                    Vydat poukaz
                </Button>
            </div>

            <div className="sticky top-2 z-10 -mx-4 flex flex-col gap-2 bg-background px-4 pt-1 pb-1">
                <div className="relative">
                    <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Hledat kód, jméno nebo VS"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="pl-8"
                    />
                </div>
                {!normalized && (
                    <Tabs
                        value={filter}
                        onValueChange={setFilter}
                    >
                        <TabsList className="h-auto! w-full gap-1 rounded-full p-1">
                            {FILTERS.map((f) => (
                                <TabsTrigger
                                    key={f.value}
                                    value={f.value}
                                    className="min-h-9 rounded-full"
                                >
                                    {f.label}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </Tabs>
                )}
            </div>

            {filtered.length === 0 ? (
                <span className="py-6 text-center text-sm text-muted-foreground">
                    Žádný poukaz.
                </span>
            ) : (
                <div className="divide-y overflow-hidden rounded-2xl border">
                    {filtered.map((voucher) => (
                        <button
                            key={voucher.id}
                            type="button"
                            onClick={() => setSelectedId(voucher.id)}
                            className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition hover:bg-muted/50"
                        >
                            <span className="flex min-w-0 flex-1 flex-col">
                                <span className="font-medium tracking-wide tabular-nums">
                                    {voucher.code ??
                                        `VS ${voucher.variableSymbol}`}
                                </span>
                                <span className="truncate text-sm text-muted-foreground">
                                    {voucher.buyerName ??
                                        voucher.buyerEmail ??
                                        "Bez jména"}
                                    {voucher.validUntilLabel &&
                                        ` · do ${voucher.validUntilLabel}`}
                                </span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                                <span className="font-medium tabular-nums">
                                    {formatVoucherAmount(voucher.amount)}
                                </span>
                                <VoucherStateBadge state={voucher.state} />
                            </span>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        </button>
                    ))}
                </div>
            )}

            <VoucherDetailDialog
                voucher={selected}
                onOpenChange={(open) => !open && setSelectedId(null)}
            />
            <VoucherScannerDialog
                open={isScannerOpen}
                onOpenChange={setIsScannerOpen}
                onFound={(id) => {
                    setIsScannerOpen(false);
                    openVoucher(id);
                }}
            />
            <VoucherIssueDialog
                presets={presets}
                open={isIssueOpen}
                onOpenChange={setIsIssueOpen}
                onIssued={(id) => {
                    setIsIssueOpen(false);
                    openVoucher(id);
                }}
            />
        </div>
    );
}
