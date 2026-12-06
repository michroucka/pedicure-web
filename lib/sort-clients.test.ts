import { describe, expect, it } from "vitest";
import { sortClientsBySurname } from "@/lib/sort-clients";

const sortNames = (names: string[]) =>
    sortClientsBySurname(names.map((name) => ({ name }))).map((c) => c.name);

describe("sortClientsBySurname", () => {
    it("sorts by the last word of the name", () => {
        expect(
            sortNames(["Adam Zelený", "Zuzana Adámková", "Marie Malá"])
        ).toEqual(["Zuzana Adámková", "Marie Malá", "Adam Zelený"]);
    });

    it("follows the Czech alphabet instead of putting diacritics after Z", () => {
        expect(
            sortNames([
                "Jan Žák",
                "Jan Zelený",
                "Jan Čermák",
                "Jan Cibulka",
                "Jan Řehoř",
                "Jan Rada",
                "Jan Šimek",
                "Jan Svoboda",
            ])
        ).toEqual([
            "Jan Cibulka",
            "Jan Čermák",
            "Jan Rada",
            "Jan Řehoř",
            "Jan Svoboda",
            "Jan Šimek",
            "Jan Zelený",
            "Jan Žák",
        ]);
    });

    it("places Ch after H", () => {
        expect(sortNames(["Eva Chládek", "Eva Ivanová", "Eva Horák"])).toEqual([
            "Eva Horák",
            "Eva Chládek",
            "Eva Ivanová",
        ]);
    });

    it("orders the same surname by the full name", () => {
        expect(sortNames(["Petra Nováková", "Jana Nováková"])).toEqual([
            "Jana Nováková",
            "Petra Nováková",
        ]);
    });

    it("sorts a one-word name by that word", () => {
        expect(sortNames(["Jan Novák", "Beránkovi", "Eva Adámková"])).toEqual([
            "Eva Adámková",
            "Beránkovi",
            "Jan Novák",
        ]);
    });

    it("ignores surrounding and repeated whitespace", () => {
        expect(sortNames(["  Jan   Novák ", "Eva Adámková"])).toEqual([
            "Eva Adámková",
            "  Jan   Novák ",
        ]);
    });

    it("does not mutate the input", () => {
        const input = [{ name: "Jan B" }, { name: "Jan A" }];
        sortClientsBySurname(input);
        expect(input.map((c) => c.name)).toEqual(["Jan B", "Jan A"]);
    });
});
