import { describe, expect, it } from "vitest";
import {
    formatVoucherAmount,
    formatVoucherDate,
    voucherPublicUrl,
} from "./format";

describe("voucher formatting", () => {
    it("formats the amount in Czech with a non-breaking space", () => {
        expect(formatVoucherAmount(550)).toBe("550 Kč");
        expect(formatVoucherAmount(1500)).toBe("1 500 Kč");
    });

    it("formats the date the Czech way without leading zeros", () => {
        expect(formatVoucherDate(new Date("2027-08-31T00:00:00.000Z"))).toBe(
            "31. 8. 2027"
        );
    });

    it("builds the public URL printed in the voucher's QR code", () => {
        expect(voucherPublicUrl("NVC-CAV6-4KQ6")).toBe(
            "https://www.pedikurakralovice.cz/poukaz/NVC-CAV6-4KQ6"
        );
    });
});
