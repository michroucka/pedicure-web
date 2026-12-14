// Czech QR payment ("QR Platba", SPAYD 1.0) - the string every Czech
// banking app scans to prefill a transfer. Generated here rather than via
// an external image API: e-mail clients block remote images by default.

const LETTER_OFFSET = 55; // "A" -> 10, as IBAN check digits require

function ibanCheckDigits(countryCode: string, bban: string): string {
    const numeric = `${bban}${countryCode}00`.replace(/[A-Z]/g, (letter) =>
        String(letter.charCodeAt(0) - LETTER_OFFSET)
    );
    const remainder = [...numeric].reduce(
        (rest, digit) => (rest * 10 + Number(digit)) % 97,
        0
    );
    return String(98 - remainder).padStart(2, "0");
}

export function czechAccountToIban(
    prefix: string,
    account: string,
    bankCode: string
): string {
    const bban = `${bankCode.padStart(4, "0")}${prefix.padStart(6, "0")}${account.padStart(10, "0")}`;
    return `CZ${ibanCheckDigits("CZ", bban)}${bban}`;
}

// MSG: the format allows only a restricted character set and "*" is the
// field separator - plain uppercase ASCII is safe for every bank app.
function toSpaydText(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9 .,-]/g, "");
}

export function buildSpayd({
    iban,
    amount,
    variableSymbol,
    message,
}: {
    iban: string;
    amount: number;
    variableSymbol: number;
    message: string;
}): string {
    return [
        "SPD",
        "1.0",
        `ACC:${iban}`,
        `AM:${amount.toFixed(2)}`,
        "CC:CZK",
        `X-VS:${variableSymbol}`,
        `MSG:${toSpaydText(message)}`,
    ].join("*");
}

// The shop's account - the same NEXT_PUBLIC_BANK_* the admin QR payment uses.
// Throws when unset: a QR payment to a made-up account would only show up
// as money that never arrived.
export function getPaymentAccount(): { iban: string; display: string } {
    const prefix = process.env.NEXT_PUBLIC_BANK_PREFIX ?? "";
    const account = process.env.NEXT_PUBLIC_BANK_ACCOUNT ?? "";
    const bankCode = process.env.NEXT_PUBLIC_BANK_CODE ?? "";
    if (!account || !bankCode) {
        throw new Error(
            "NEXT_PUBLIC_BANK_ACCOUNT a NEXT_PUBLIC_BANK_CODE nejsou nastavené."
        );
    }
    return {
        iban: czechAccountToIban(prefix, account, bankCode),
        display: `${prefix ? `${prefix}-` : ""}${account}/${bankCode}`,
    };
}
