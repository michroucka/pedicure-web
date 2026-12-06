"use client";

import { useState, useTransition } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
    AlertCircle,
    CalendarDays,
    Check,
    ChevronRight,
    Mail,
    Phone,
    StickyNote,
    Trash2,
    UserRound,
} from "lucide-react";
import { PhoneInput } from "@/components/phone-input";
import Link from "next/link";
import { format } from "date-fns";
import { cs } from "date-fns/locale";
import { formatTime } from "@/lib/utils";
import { adminCalendarUrl } from "@/lib/booking-push-format";
import type { UpcomingVisit } from "@/lib/client-visits";
import {
    deleteClientAction,
    updateClientAction,
} from "@/app/(admin)/(dashboard)/klienti/actions";
import type { ClientListItem } from "@/components/admin/client-list";
import {
    ExtraTimeField,
    NO_EXTRA_TIME,
    extraTimeFromMinutes,
    extraTimeToMinutes,
    type ExtraTime,
} from "@/components/admin/extra-time-field";
import { NoteHealthHint } from "@/components/admin/note-health-hint";
import { useLockPagePosition } from "@/components/admin/use-lock-page-position";

export function ClientEditDialog({
    client,
    onOpenChange,
}: {
    client: ClientListItem | null;
    onOpenChange: (open: boolean) => void;
}) {
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [extraTime, setExtraTime] = useState<ExtraTime>(NO_EXTRA_TIME);
    const [note, setNote] = useState("");
    const [error, setError] = useState<string>();
    const [duplicatePhone, setDuplicatePhone] = useState<{
        phone: string;
        clientName: string;
    }>();
    const [lastLoadedId, setLastLoadedId] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();
    useLockPagePosition(!!client);

    // Reset form fields whenever a different client is opened (React's
    // documented "adjusting state during render" pattern – avoids an
    // effect + extra render round-trip).
    if (client && client.id !== lastLoadedId) {
        setLastLoadedId(client.id);
        setName(client.name);
        setPhone(client.phone ?? "");
        setEmail(client.email ?? "");
        setExtraTime(extraTimeFromMinutes(client.extraTimeMinutes));
        setNote(client.note ?? "");
        setError(undefined);
        setDuplicatePhone(undefined);
        setConfirmDelete(false);
    }
    if (!client && lastLoadedId !== null) {
        setLastLoadedId(null);
    }

    // The warning belongs to the number it was given for - editing the
    // phone hides it, and saving again with it shown means "save anyway".
    const duplicatePhoneOf =
        duplicatePhone?.phone === phone ? duplicatePhone.clientName : undefined;

    function submit() {
        if (!client) return;
        setError(undefined);
        startTransition(async () => {
            const result = await updateClientAction(
                client.id,
                {
                    name: name.trim(),
                    phone: phone.trim(),
                    email: email.trim(),
                    extraTimeMinutes: extraTimeToMinutes(extraTime),
                    note: note.trim(),
                },
                { allowDuplicatePhone: duplicatePhoneOf !== undefined }
            );
            if ("duplicatePhoneOf" in result) {
                setDuplicatePhone({
                    phone,
                    clientName: result.duplicatePhoneOf,
                });
                return;
            }
            if (!result.ok) {
                setError(result.error);
                return;
            }
            onOpenChange(false);
        });
    }

    function doDelete(e: React.MouseEvent) {
        // keep the AlertDialog open (spinner) until the action finishes
        e.preventDefault();
        if (!client) return;
        startTransition(async () => {
            await deleteClientAction(client.id);
            setConfirmDelete(false);
            onOpenChange(false);
        });
    }

    if (!client) return null;
    const upcomingCount = client.upcomingVisits.length;

    return (
        <Dialog
            open={!!client}
            onOpenChange={onOpenChange}
        >
            {/* On a phone the dialog sits at the top instead of the middle,
                so its fields stay above the keyboard and iOS has no reason
                to pan the view (see useLockPagePosition). */}
            <DialogContent
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="top-[calc(env(safe-area-inset-top)+1rem)] max-h-[calc(100svh-env(safe-area-inset-top)-2rem)] translate-y-0 overflow-y-auto sm:top-1/2 sm:max-h-[90svh] sm:-translate-y-1/2"
            >
                <DialogHeader>
                    <DialogTitle>Upravit klienta</DialogTitle>
                    <DialogDescription>
                        {upcomingSummary(client.upcomingVisits.length)}
                    </DialogDescription>
                </DialogHeader>

                {client.upcomingVisits.length > 0 && (
                    <UpcomingVisitList visits={client.upcomingVisits} />
                )}

                <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1 text-sm font-medium">
                            <UserRound className="size-4" />
                            Jméno <span className="text-red-500">*</span>
                        </span>
                        <Input
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1 text-sm font-medium">
                            <Phone className="size-4" />
                            Telefon
                        </span>
                        <PhoneInput
                            autoComplete="off"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1 text-sm font-medium">
                            <Mail className="size-4" />
                            E-mail
                        </span>
                        <Input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>

                    <ExtraTimeField
                        value={extraTime}
                        onChange={setExtraTime}
                    />

                    <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1 text-sm font-medium">
                            <StickyNote className="size-4" />
                            Poznámka
                        </span>
                        <Textarea
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                        />
                        <NoteHealthHint />
                    </div>

                    {duplicatePhoneOf && (
                        <Alert>
                            <AlertCircle />
                            <AlertTitle>
                                Toto číslo už má klient {duplicatePhoneOf}.
                            </AlertTitle>
                            <AlertDescription>
                                Rezervace s tímto číslem se vždy přiřadí jen
                                jednomu z nich. Když se objednávají spolu, stačí
                                skupinová rezervace.
                            </AlertDescription>
                        </Alert>
                    )}

                    {error && (
                        <Alert variant="destructive">
                            <AlertCircle />
                            <AlertTitle>{error}</AlertTitle>
                        </Alert>
                    )}
                </div>

                <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => setConfirmDelete(true)}
                    >
                        <Trash2 className="size-4" />
                        Smazat
                    </Button>
                    <Button
                        type="button"
                        disabled={isPending}
                        onClick={submit}
                    >
                        {isPending ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Check className="size-4" />
                        )}
                        {isPending
                            ? "Ukládám…"
                            : duplicatePhoneOf
                              ? "Uložit i tak"
                              : "Uložit"}
                    </Button>
                </DialogFooter>
            </DialogContent>

            <AlertDialog
                open={confirmDelete}
                onOpenChange={setConfirmDelete}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Smazat klienta?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {client.name} zmizí ze seznamu klientů a z nabídky
                            jmen při přidávání rezervace.
                            {upcomingCount > 0 &&
                                ` Má ${upcomingLabel(upcomingCount)} – ${upcomingCount === 1 ? "ta zůstane" : "ty zůstanou"} v kalendáři.`}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Zpět</AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={isPending}
                            onClick={doDelete}
                        >
                            {isPending ? (
                                <Spinner className="size-4" />
                            ) : (
                                <Trash2 className="size-4" />
                            )}
                            {isPending ? "Mažu…" : "Smazat klienta"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Dialog>
    );
}

// A group booking is one row - the calendar opens on that visit's week.
function UpcomingVisitList({ visits }: { visits: UpcomingVisit[] }) {
    return (
        <div className="divide-y overflow-hidden rounded-[0.75rem] border">
            {visits.map((visit) => (
                <Link
                    key={`${visit.date.toISOString()}-${visit.startTime}`}
                    href={adminCalendarUrl(visit.date)}
                    className="flex min-h-11 items-center gap-3 px-4 py-1.5 transition hover:bg-muted/50"
                >
                    <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-medium">
                            {format(visit.date, "EEEEEE d. M.", { locale: cs })}{" "}
                            {formatTime(visit.startTime)}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                            {visit.people > 1 && `${visit.people} osoby · `}
                            {visit.serviceNames.join(", ")}
                        </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
            ))}
        </div>
    );
}

// "1 naplánovanou rezervaci", "2 naplánované rezervace", "5 naplánovaných
// rezervací" – Czech needs three forms.
function upcomingSummary(count: number): string {
    if (count === 0) return "Žádné nadcházející rezervace";
    if (count <= 4) return `${count} nadcházející rezervace`;
    return `${count} nadcházejících rezervací`;
}

function upcomingLabel(count: number): string {
    if (count === 1) return "1 naplánovanou rezervaci";
    if (count >= 2 && count <= 4) return `${count} naplánované rezervace`;
    return `${count} naplánovaných rezervací`;
}
