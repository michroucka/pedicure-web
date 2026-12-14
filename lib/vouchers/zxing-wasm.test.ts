import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ZXING_WASM_SHA256 } from "barcode-detector/ponyfill";

// The scanner loads the decoder from public/ (CSP, no CDN). After a
// barcode-detector/zxing-wasm update the copy must be refreshed:
// cp node_modules/zxing-wasm/dist/reader/zxing_reader.wasm public/zxing/
describe("self-hosted zxing wasm", () => {
    it("matches the installed zxing-wasm version", async () => {
        const wasm = await readFile("public/zxing/zxing_reader.wasm");
        expect(createHash("sha256").update(wasm).digest("hex")).toBe(
            ZXING_WASM_SHA256
        );
    });
});
