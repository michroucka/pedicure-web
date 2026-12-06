import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCzechToday } from "@/lib/utils";
import { ClientList } from "@/components/admin/client-list";
import { sortClientsBySurname } from "@/lib/sort-clients";
import { groupIntoVisits } from "@/lib/client-visits";

export const metadata: Metadata = {
    title: "Klienti",
};

export default async function ClientsPage() {
    // Hidden ("deleted") clients stay in the DB for their bookings' sake,
    // but never show up here.
    const clients = await prisma.client.findMany({
        where: { active: true },
        include: {
            // Listed in the client dialog, and the delete confirmation says
            // they stay in the calendar.
            bookings: {
                where: {
                    status: "CONFIRMED",
                    date: { gte: getCzechToday() },
                },
                select: {
                    id: true,
                    date: true,
                    startTime: true,
                    groupId: true,
                    service: { select: { name: true } },
                },
                orderBy: [{ date: "asc" }, { startTime: "asc" }],
            },
        },
    });

    return (
        <div className="mx-auto w-full max-w-lg md:max-w-2xl">
            <ClientList
                clients={sortClientsBySurname(clients).map(
                    ({ bookings, ...c }) => ({
                        ...c,
                        upcomingVisits: groupIntoVisits(bookings),
                    })
                )}
            />
        </div>
    );
}
