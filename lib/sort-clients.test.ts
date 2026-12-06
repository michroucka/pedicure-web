import { describe, expect, it } from "vitest";
import { sortByCzechName } from "@/lib/sort-clients";

const names = (items: { name: string }[]) => items.map((i) => i.name);

describe("sortByCzechName", () => {
    it("follows the Czech alphabet instead of putting diacritics after Z", () => {
        const sorted = sortByCzechName([
            { name: "Žák" },
            { name: "Zelená" },
            { name: "Čermák" },
            { name: "Cibulka" },
            { name: "Dvořák" },
            { name: "Řehoř" },
            { name: "Rada" },
            { name: "Šimek" },
            { name: "Svoboda" },
        ]);

        expect(names(sorted)).toEqual([
            "Cibulka",
            "Čermák",
            "Dvořák",
            "Rada",
            "Řehoř",
            "Svoboda",
            "Šimek",
            "Zelená",
            "Žák",
        ]);
    });

    it("places Ch after H", () => {
        const sorted = sortByCzechName([
            { name: "Chládek" },
            { name: "Ivanová" },
            { name: "Horák" },
        ]);

        expect(names(sorted)).toEqual(["Horák", "Chládek", "Ivanová"]);
    });

    it("does not mutate the input", () => {
        const input = [{ name: "B" }, { name: "A" }];
        sortByCzechName(input);
        expect(names(input)).toEqual(["B", "A"]);
    });
});
