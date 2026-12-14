import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSpayd, czechAccountToIban, getPaymentAccount } from "./spayd";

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

describe("getPaymentAccount", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("formats the account from NEXT_PUBLIC_BANK_*", () => {
        vi.stubEnv("NEXT_PUBLIC_BANK_PREFIX", "19");
        vi.stubEnv("NEXT_PUBLIC_BANK_ACCOUNT", "2000145399");
        vi.stubEnv("NEXT_PUBLIC_BANK_CODE", "0800");

        expect(getPaymentAccount()).toEqual({
            iban: "CZ6508000000192000145399",
            display: "19-2000145399/0800",
        });
    });

    // A QR payment to nowhere would only show up as money that never came.
    it("throws when the account is not configured", () => {
        vi.stubEnv("NEXT_PUBLIC_BANK_ACCOUNT", "");
        vi.stubEnv("NEXT_PUBLIC_BANK_CODE", "0800");

        expect(() => getPaymentAccount()).toThrow("NEXT_PUBLIC_BANK_");
    });
});
