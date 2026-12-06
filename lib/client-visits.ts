export type UpcomingVisit = {
    date: Date;
    startTime: number;
    serviceNames: string[];
    people: number;
};

type VisitBooking = {
    id: string;
    date: Date;
    startTime: number;
    groupId: string | null;
    service: { name: string };
};

// A group booking is one Booking per person, all under the main contact's
// clientId - for the pedikérka it is still a single visit, so it's shown
// and counted once. Expects bookings sorted by date and startTime.
export function groupIntoVisits(bookings: VisitBooking[]): UpcomingVisit[] {
    const visits = new Map<string, UpcomingVisit>();

    for (const booking of bookings) {
        const key = booking.groupId ?? booking.id;
        const visit = visits.get(key);
        if (visit) {
            visit.people += 1;
            if (!visit.serviceNames.includes(booking.service.name)) {
                visit.serviceNames.push(booking.service.name);
            }
            continue;
        }
        visits.set(key, {
            date: booking.date,
            startTime: booking.startTime,
            serviceNames: [booking.service.name],
            people: 1,
        });
    }

    return [...visits.values()];
}
