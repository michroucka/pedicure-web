import { randomInt } from "node:crypto";

// No 0/O, 1/I/L - the code is also typed in by hand from a printout.
export const VOUCHER_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const PREFIX = "NVC";
const BLOCK_LENGTH = 4;
const CODE_PATTERN = new RegExp(
    `^(?:${PREFIX})?([${VOUCHER_CODE_ALPHABET}]{${BLOCK_LENGTH * 2}})$`
);

function randomBlock() {
    return Array.from(
        { length: BLOCK_LENGTH },
        () => VOUCHER_CODE_ALPHABET[randomInt(VOUCHER_CODE_ALPHABET.length)]
    ).join("");
}

// 31^8 ≈ 850 billion combinations - not guessable, and the code alone
// grants nothing anyway: redeeming needs the pedikérka in the admin.
export function generateVoucherCode(): string {
    return `${PREFIX}-${randomBlock()}-${randomBlock()}`;
}

// Canonical NVC-XXXX-XXXX from whatever was typed: any case, spaces or
// dashes anywhere, with or without the NVC prefix.
export function normalizeVoucherCode(input: string): string | null {
    const compact = input.toUpperCase().replace(/[\s-]/g, "");
    const match = CODE_PATTERN.exec(compact);
    if (!match) return null;
    const body = match[1];
    return `${PREFIX}-${body.slice(0, BLOCK_LENGTH)}-${body.slice(BLOCK_LENGTH)}`;
}

// A scanned QR holds the voucher's public URL (…/poukaz/<code>); a typed
// or older QR may hold just the code.
export function extractVoucherCode(scanned: string): string | null {
    const fromUrl = /\/poukaz\/([^/?#\s]+)/.exec(scanned);
    if (!fromUrl) return normalizeVoucherCode(scanned);
    const segment = safeDecodeURIComponent(fromUrl[1]);
    return segment === null ? null : normalizeVoucherCode(segment);
}

// decodeURIComponent throws on a stray "%" - from a URL typed by hand
// that is just a wrong code, not an error.
export function safeDecodeURIComponent(value: string): string | null {
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}
