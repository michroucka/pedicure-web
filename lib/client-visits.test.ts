import { describe, expect, it } from "vitest";
import { groupIntoVisits } from "@/lib/client-visits";

const MONDAY = new Date("2026-12-07T00:00:00Z");
const TUESDAY = new Date("2026-12-08T00:00:00Z");

function booking(
    id: string,
    date: Date,
    startTime: number,
    service: string,
    groupId: string | null = null
) {
    return { id, date, startTime, groupId, service: { name: service } };
}

describe("groupIntoVisits", () => {
    it("keeps solo bookings as separate visits", () => {
        const visits = groupIntoVisits([
            booking("a", MONDAY, 540, "Pedikúra"),
            booking("b", TUESDAY, 600, "Pedikúra"),
        ]);

        expect(visits).toEqual([
            {
                date: MONDAY,
                startTime: 540,
                serviceNames: ["Pedikúra"],
                people: 1,
            },
            {
                date: TUESDAY,
                startTime: 600,
                serviceNames: ["Pedikúra"],
                people: 1,
            },
        ]);
    });

    it("counts a group booking as one visit starting with its first person", () => {
        const visits = groupIntoVisits([
            booking("a", MONDAY, 540, "Pedikúra", "g1"),
            booking("b", MONDAY, 600, "Pedikúra", "g1"),
            booking("c", MONDAY, 645, "Lakování", "g1"),
        ]);

        expect(visits).toEqual([
            {
                date: MONDAY,
                startTime: 540,
                serviceNames: ["Pedikúra", "Lakování"],
                people: 3,
            },
        ]);
    });

    it("returns no visits for no bookings", () => {
        expect(groupIntoVisits([])).toEqual([]);
    });
});
