import { describe, expect, it } from "vitest";
import {
    computeValidUntil,
    getVoucherState,
    voucherAmountSchema,
} from "./rules";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("voucherAmountSchema", () => {
    it.each([300, 550, 5000])("accepts %i Kč", (amount) => {
        expect(voucherAmountSchema.safeParse(amount).success).toBe(true);
    });

    it.each([299, 250, 5050, 325, 0, 550.5])("rejects %d Kč", (amount) => {
        expect(voucherAmountSchema.safeParse(amount).success).toBe(false);
    });
});

describe("computeValidUntil", () => {
    it("adds 12 months and rounds up to the end of the month", () => {
        expect(computeValidUntil(day("2026-12-14"))).toEqual(day("2027-12-31"));
    });

    it("lands on the last day of February in a leap year", () => {
        expect(computeValidUntil(day("2027-02-10"))).toEqual(day("2028-02-29"));
    });
});

describe("getVoucherState", () => {
    const paid = {
        status: "PAID" as const,
        validUntil: day("2027-08-31"),
        redeemedAt: null,
    };

    it("is pending before payment", () => {
        expect(
            getVoucherState(
                { status: "PENDING", validUntil: null, redeemedAt: null },
                day("2027-01-01")
            )
        ).toBe("pending");
    });

    it("is still valid on its last day", () => {
        expect(getVoucherState(paid, day("2027-08-31"))).toBe("valid");
    });

    it("is expired the day after", () => {
        expect(getVoucherState(paid, day("2027-09-01"))).toBe("expired");
    });

    it("is redeemed once used, even past its date", () => {
        expect(
            getVoucherState(
                { ...paid, redeemedAt: day("2027-03-01") },
                day("2028-01-01")
            )
        ).toBe("redeemed");
    });

    it("is cancelled when cancelled", () => {
        expect(
            getVoucherState(
                { status: "CANCELLED", validUntil: null, redeemedAt: null },
                day("2027-01-01")
            )
        ).toBe("cancelled");
    });
});
