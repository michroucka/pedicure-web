import { describe, expect, it } from "vitest";
import { buildSpayd, czechAccountToIban } from "./spayd";

describe("czechAccountToIban", () => {
    it("converts a Czech account number with a prefix", () => {
        expect(czechAccountToIban("19", "2000145399", "0800")).toBe(
            "CZ6508000000192000145399"
        );
    });

    it("converts an account without a prefix", () => {
        expect(czechAccountToIban("", "2000145399", "0800")).toBe(
            "CZ7908000000002000145399"
        );
    });
});

describe("buildSpayd", () => {
    it("builds the Czech QR payment string", () => {
        expect(
            buildSpayd({
                iban: "CZ6508000000192000145399",
                amount: 550,
                variableSymbol: 2026001,
                message: "Dárkový poukaz",
            })
        ).toBe(
            "SPD*1.0*ACC:CZ6508000000192000145399*AM:550.00*CC:CZK*X-VS:2026001*MSG:DARKOVY POUKAZ"
        );
    });

    it("strips characters that would break the format", () => {
        expect(
            buildSpayd({
                iban: "CZ6508000000192000145399",
                amount: 300,
                variableSymbol: 2026002,
                message: "a*b",
            })
        ).toContain("*MSG:AB");
    });
});
