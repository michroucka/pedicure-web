import { describe, expect, it } from "vitest";
import { renderVoucherPdf } from "./pdf";

describe("renderVoucherPdf", () => {
    it("renders a single A5 page", async () => {
        const pdf = await renderVoucherPdf({
            code: "NVC-CAV6-4KQ6",
            amount: 550,
            validUntil: new Date("2027-08-31T00:00:00.000Z"),
        });
        const text = pdf.toString("latin1");

        expect(text.startsWith("%PDF")).toBe(true);
        expect(text.match(/\/Type \/Page\b/g)).toHaveLength(1);
        expect(text).toMatch(/\/MediaBox \[0 0 419\.\d+ 595\.\d+\]/);
    });
});
