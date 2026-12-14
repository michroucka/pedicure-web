import "dotenv/config";
import { prisma } from "../lib/prisma";
import { normalizeVoucherCode } from "../lib/vouchers/code";
import { importIssuedVoucher } from "../lib/vouchers/orders";
import { voucherAmountSchema } from "../lib/vouchers/rules";

// Puts a voucher sold before the system existed into the database, so the
// scanner finds it and it can be redeemed.
const USAGE =
    "Použití: npm run import-voucher -- <kód> <částka> <platí do YYYY-MM-DD> <zaplaceno YYYY-MM-DD> [prevod|provozovna]";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function main() {
    const [codeArg, amountArg, validUntilArg, paidOnArg, methodArg] =
        process.argv.slice(2);
    const code = codeArg ? normalizeVoucherCode(codeArg) : null;
    const amount = voucherAmountSchema.safeParse(Number(amountArg));

    if (
        !code ||
        !amount.success ||
        !DATE_RE.test(validUntilArg ?? "") ||
        !DATE_RE.test(paidOnArg ?? "") ||
        (methodArg !== undefined &&
            methodArg !== "prevod" &&
            methodArg !== "provozovna")
    ) {
        console.error(USAGE);
        process.exit(1);
    }

    const voucher = await importIssuedVoucher({
        code,
        amount: amount.data,
        validUntil: new Date(`${validUntilArg}T00:00:00Z`),
        paidOn: new Date(`${paidOnArg}T00:00:00Z`),
        method: methodArg === "provozovna" ? "IN_PERSON" : "TRANSFER",
        by: "import",
    });

    console.log(
        `Poukaz ${voucher.code} (${voucher.amount} Kč, VS ${voucher.variableSymbol}) uložen.`
    );
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e instanceof Error ? e.message : e);
        await prisma.$disconnect();
        process.exit(1);
    });
