import { describe, expect, it } from "vitest";
import {
    VOUCHER_CODE_ALPHABET,
    extractVoucherCode,
    generateVoucherCode,
    normalizeVoucherCode,
} from "./code";

describe("generateVoucherCode", () => {
    it("produces NVC- and two blocks of four characters from the alphabet", () => {
        for (let i = 0; i < 200; i++) {
            const code = generateVoucherCode();
            expect(code).toMatch(/^NVC-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
            for (const char of code.slice(4).replace("-", "")) {
                expect(VOUCHER_CODE_ALPHABET).toContain(char);
            }
        }
    });

    it("never uses characters that are easy to confuse", () => {
        expect(VOUCHER_CODE_ALPHABET).not.toMatch(/[01OIL]/);
    });
});

describe("normalizeVoucherCode", () => {
    it.each([
        ["NVC-CAV6-4KQ6"],
        ["nvc-cav6-4kq6"],
        ["nvc cav6 4kq6"],
        ["  NVC CAV6-4KQ6 "],
        ["CAV64KQ6"],
        ["cav6-4kq6"],
        ["NVCCAV64KQ6"],
    ])("reads %j as NVC-CAV6-4KQ6", (input) => {
        expect(normalizeVoucherCode(input)).toBe("NVC-CAV6-4KQ6");
    });

    it.each([
        "",
        "NVC-CAV6-4KQ",
        "NVC-CAV6-4KQ66",
        "NVC-CAV6-4KQ0",
        "XYZ-CAV6-4KQ6",
    ])("rejects %j", (input) => {
        expect(normalizeVoucherCode(input)).toBeNull();
    });
});

describe("extractVoucherCode", () => {
    it("returns null for a URL with a malformed escape instead of throwing", () => {
        expect(
            extractVoucherCode("https://www.pedikurakralovice.cz/poukaz/%E0")
        ).toBeNull();
    });

    it("takes the code out of the voucher's QR URL", () => {
        expect(
            extractVoucherCode(
                "https://www.pedikurakralovice.cz/poukaz/NVC-CAV6-4KQ6"
            )
        ).toBe("NVC-CAV6-4KQ6");
    });

    it("accepts a bare code", () => {
        expect(extractVoucherCode("nvc-cav6-4kq6")).toBe("NVC-CAV6-4KQ6");
    });

    it("rejects an unrelated QR code", () => {
        expect(extractVoucherCode("https://example.com/hello")).toBeNull();
    });
});
