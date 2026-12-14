import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { submitVoucherOrder } from "./actions";

class RedirectError extends Error {
    constructor(public url: string) {
        super(`redirect: ${url}`);
    }
}
vi.mock("next/navigation", () => ({
    redirect: vi.fn((url: string) => {
        throw new RedirectError(url);
    }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/vouchers/notify", () => ({ sendVoucherOrderEmails: vi.fn() }));
vi.mock("@/lib/turnstile", () => ({
    verifyTurnstileToken: vi.fn().mockResolvedValue(true),
}));
const voucherFlag = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/lib/vouchers-enabled", () => ({
    get VOUCHERS_ENABLED() {
        return voucherFlag.enabled;
    },
}));

function uniqueEmail() {
    return `kupujici-${crypto.randomUUID().slice(0, 8)}@example.test`;
}

let email: string;

function order(overrides: Record<string, unknown> = {}) {
    return submitVoucherOrder(
        {
            amount: 550,
            name: "Jana Testovací",
            email,
            phone: "",
            terms: true,
            ...overrides,
        },
        "token"
    );
}

beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_BANK_PREFIX", "19");
    vi.stubEnv("NEXT_PUBLIC_BANK_ACCOUNT", "2000145399");
    vi.stubEnv("NEXT_PUBLIC_BANK_CODE", "0800");
    email = uniqueEmail();
    voucherFlag.enabled = true;
    vi.mocked(verifyTurnstileToken).mockResolvedValue(true);
});

afterEach(async () => {
    await prisma.giftVoucher.deleteMany({
        where: { buyerEmail: { equals: email, mode: "insensitive" } },
    });
    vi.clearAllMocks();
    vi.unstubAllEnvs();
});

describe("submitVoucherOrder", () => {
    it("creates a pending order and goes to its payment page", async () => {
        const error = await order().catch((e: unknown) => e);

        expect(error).toBeInstanceOf(RedirectError);
        const created = await prisma.giftVoucher.findFirstOrThrow({
            where: { buyerEmail: email },
        });
        expect((error as RedirectError).url).toBe(
            `/darkovy-poukaz/objednavka/${created.orderToken}`
        );
        expect(created.status).toBe("PENDING");
        expect(created.amount).toBe(550);
        expect(after).toHaveBeenCalled();
    });

    it.each([299, 5050, 325])("rejects %i Kč", async (amount) => {
        expect(await order({ amount })).toEqual({ error: "invalid" });
        expect(
            await prisma.giftVoucher.count({ where: { buyerEmail: email } })
        ).toBe(0);
    });

    it("requires accepting the terms", async () => {
        expect(await order({ terms: false })).toEqual({ error: "invalid" });
    });

    it("stops a fourth unpaid order on the same e-mail", async () => {
        for (let i = 0; i < 3; i++) await order().catch(() => {});

        expect(await order({ email: email.toUpperCase() })).toEqual({
            error: "limit",
        });
    });

    it("rejects a failed bot check without touching the database", async () => {
        vi.mocked(verifyTurnstileToken).mockResolvedValue(false);

        expect(await order()).toEqual({ error: "verification" });
        expect(
            await prisma.giftVoucher.count({ where: { buyerEmail: email } })
        ).toBe(0);
    });

    it("refuses orders without a bank account to pay to", async () => {
        vi.stubEnv("NEXT_PUBLIC_BANK_ACCOUNT", "");
        vi.spyOn(console, "error").mockImplementation(() => {});

        expect(await order()).toEqual({ error: "disabled" });
        expect(
            await prisma.giftVoucher.count({ where: { buyerEmail: email } })
        ).toBe(0);
        expect(console.error).toHaveBeenCalled();
    });

    it("refuses orders while vouchers are switched off", async () => {
        voucherFlag.enabled = false;

        expect(await order()).toEqual({ error: "disabled" });
    });
});
