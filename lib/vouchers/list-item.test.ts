import { describe, expect, it } from "vitest";
import { matchesVoucherSearch, type VoucherListItem } from "./list-item";

const item = {
    id: "1",
    code: "NVC-CAV6-4KQ6",
    variableSymbol: 20260001,
    buyerName: "Jana Nováková",
    buyerEmail: "jana@example.test",
} as VoucherListItem;

describe("matchesVoucherSearch", () => {
    it.each(["cav6 4kq6", "NVC CAV6 4KQ6", "cav6-4kq6", "4KQ6"])(
        "finds a code typed as %s",
        (query) => {
            expect(matchesVoucherSearch(item, query)).toBe(true);
        }
    );

    it("finds a buyer by a name with spaces and without diacritics", () => {
        expect(matchesVoucherSearch(item, "jana novakova")).toBe(true);
    });

    it("finds the variable symbol and the e-mail", () => {
        expect(matchesVoucherSearch(item, "20260001")).toBe(true);
        expect(matchesVoucherSearch(item, "JANA@example")).toBe(true);
    });

    it("misses what isn't there", () => {
        expect(matchesVoucherSearch(item, "petr")).toBe(false);
    });
});
