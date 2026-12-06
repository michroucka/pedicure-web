import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import {
    toDateOnly,
    getCzechToday,
    startOfWeekUtc,
    addUtcDays,
} from "@/lib/utils";
import { resolveDayTimeSlots } from "@/lib/availability";
import { sortClientsBySurname } from "@/lib/sort-clients";
import { dateStrSchema } from "@/lib/validation";
import { DayNav } from "@/components/admin/day-nav";
import { DayTimeline } from "@/components/admin/day-timeline";
import { WeekTimeline } from "@/components/admin/week-timeline";
import { AddBookingDialog } from "@/components/admin/add-booking-dialog";
import { QuickQrDialog } from "@/components/admin/quick-qr-dialog";
import { FloatingActions } from "@/components/admin/floating-actions";
import { ServiceLegend } from "@/components/admin/booking-card";
import { AddBookingLauncherProvider } from "@/components/admin/add-booking-launcher";
import {
    CalendarBody,
    CalendarNavigationProvider,
} from "@/components/admin/calendar-navigation";

export const metadata: Metadata = {
    title: "Kalendář",
};

export default async function AdminHomePage({
    searchParams,
}: {
    searchParams: Promise<{ date?: string }>;
}) {
    const { date: dateParam } = await searchParams;
    let today = getCzechToday();
    if ([6, 0].includes(today.getUTCDay())) {
        const weekend = [
            today,
            today.getUTCDay() === 0
                ? addUtcDays(today, -1)
                : addUtcDays(today, 1),
        ];
        const weekendBookings = await prisma.booking.count({
            where: {
                date: { in: weekend },
                status: "CONFIRMED",
            },
        });
        if (weekendBookings === 0) {
            today = addUtcDays(today, today.getUTCDay() === 6 ? 2 : 1);
        }
    }

    // A malformed ?date= (hand-edited URL, old bookmark) falls back to
    // today instead of rendering an Invalid Date week.
    const parsedDateParam = dateStrSchema.safeParse(dateParam);
    const date = parsedDateParam.success
        ? toDateOnly(new Date(parsedDateParam.data))
        : today;

    const weekStart = startOfWeekUtc(date);
    const weekDays = Array.from({ length: 7 }, (_, i) =>
        addUtcDays(weekStart, i)
    );
    const weekEnd = weekDays[6];

    // Both timelines render on every request – which one is visible is a
    // pure CSS decision (see DayNav/the lg:hidden wrappers below) – so
    // fetch once for the whole week and derive the single day's data from
    // it instead of querying twice.
    const [services, clients, bookings, recurring, exceptions] =
        await Promise.all([
            prisma.service.findMany({ orderBy: { id: "asc" } }),
            prisma.client.findMany({
                select: {
                    id: true,
                    name: true,
                    phone: true,
                    email: true,
                    extraTimeMinutes: true,
                    // hidden ("deleted") clients are left out of the autocomplete
                    // but still matched for the extra time prefill - the server
                    // matches them too (see AddBookingDialog)
                    active: true,
                },
            }),
            prisma.booking.findMany({
                where: { date: { in: weekDays }, status: "CONFIRMED" },
                include: { client: true, service: true },
                orderBy: { startTime: "asc" },
            }),
            prisma.recurringAvailability.findMany(),
            // Scoped to "from the shown week (or today) on", not just this week
            // - the date picker's Calendar shows open/closed dots across whole
            // months, and this table is tiny for a single-provider business, so
            // fetching further out than the visible week costs nothing. Starting
            // at the week, not today, keeps a past week's blocked/extra-open
            // days rendered correctly.
            prisma.availabilityException.findMany({
                where: {
                    date: { gte: weekStart < today ? weekStart : today },
                },
            }),
        ]);

    const windowsByDay = weekDays.map((d) =>
        resolveDayTimeSlots(
            recurring
                .filter((r) => r.dayOfWeek === d.getUTCDay())
                .map((r) => ({ start: r.startTime, end: r.endTime })),
            exceptions
                .filter((e) => e.date.getTime() === d.getTime())
                .map((e) => ({
                    type: e.type,
                    start: e.startTime,
                    end: e.endTime,
                }))
        )
    );

    const bookingsByDay = weekDays.map((d) =>
        bookings.filter((b) => b.date.getTime() === d.getTime())
    );

    const exceptionsByDay = weekDays.map((d) =>
        exceptions.filter((e) => e.date.getTime() === d.getTime())
    );

    const dayIndex = weekDays.findIndex((d) => d.getTime() === date.getTime());
    const windows = windowsByDay[dayIndex];
    const dayBookings = bookingsByDay[dayIndex];
    const dayExceptions = exceptionsByDay[dayIndex];

    // An empty weekend day just eats up column width for nothing – on a
    // tablet-width screen that's the difference between the week fitting
    // and needing a horizontal scroll. A weekday stays visible even when
    // empty (it's still where new bookings get added), and a weekend day
    // stays too if it has a booking or is open at all (e.g. an EXTRA_OPEN
    // exception with nothing booked into it yet – it still needs to be
    // clickable).
    const weekViewIndexes = weekDays
        .map((_, i) => i)
        .filter((i) => {
            const isWeekend = [0, 6].includes(weekDays[i].getUTCDay());
            return (
                !isWeekend ||
                bookingsByDay[i].length > 0 ||
                windowsByDay[i].length > 0
            );
        });
    const visibleWeekDays = weekViewIndexes.map((i) => weekDays[i]);
    const visibleWindowsByDay = weekViewIndexes.map((i) => windowsByDay[i]);
    const visibleBookingsByDay = weekViewIndexes.map((i) => bookingsByDay[i]);
    const visibleExceptionsByDay = weekViewIndexes.map(
        (i) => exceptionsByDay[i]
    );

    return (
        <CalendarNavigationProvider serverDate={date}>
            <AddBookingLauncherProvider>
                <div
                    data-fills-viewport
                    className="flex h-full w-full flex-col"
                >
                    <div className="sticky top-2 z-10 bg-background">
                        <div className="mx-auto w-full max-w-lg">
                            <DayNav
                                weekStart={weekStart}
                                weekEnd={weekEnd}
                                exceptions={dayExceptions}
                                allExceptions={exceptions}
                            />
                            <ServiceLegend services={services} />
                        </div>
                    </div>

                    <CalendarBody>
                        <div className="mx-auto w-full max-w-lg md:hidden">
                            <DayTimeline
                                windows={windows}
                                bookings={dayBookings}
                                services={services}
                                date={date}
                            />
                        </div>

                        <div className="hidden min-h-0 flex-1 md:block">
                            <WeekTimeline
                                weekDays={visibleWeekDays}
                                windowsByDay={visibleWindowsByDay}
                                bookingsByDay={visibleBookingsByDay}
                                exceptionsByDay={visibleExceptionsByDay}
                                services={services}
                            />
                        </div>
                    </CalendarBody>

                    <FloatingActions>
                        <QuickQrDialog
                            prices={[
                                ...new Set(services.map((s) => s.price)),
                            ].sort((a, b) => a - b)}
                        />
                        <AddBookingDialog
                            services={services}
                            clients={sortClientsBySurname(clients)}
                            defaultDate={date}
                        />
                    </FloatingActions>
                </div>
            </AddBookingLauncherProvider>
        </CalendarNavigationProvider>
    );
}
