import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GiftVoucher } from "@/lib/generated/prisma/client";

const send = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock("@/lib/resend-client", () => ({
    getResendClient: () => ({ emails: { send } }),
}));
vi.mock("@/lib/send-push", () => ({ sendPushNotification: push }));
const pdfFailure = vi.hoisted(() => ({ error: null as Error | null }));
vi.mock("./pdf", async (importOriginal) => {
    const real = await importOriginal<typeof import("./pdf")>();
    return {
        renderVoucherPdf: (
            ...args: Parameters<typeof real.renderVoucherPdf>
        ) =>
            pdfFailure.error
                ? Promise.reject(pdfFailure.error)
                : real.renderVoucherPdf(...args),
    };
});

const {
    notifyVoucherPaid,
    sendVoucherCancelledEmail,
    sendVoucherIssuedEmail,
    sendVoucherOrderEmails,
} = await import("./notify");

const voucher: GiftVoucher = {
    id: "v1",
    orderToken: "token-123",
    variableSymbol: 2026001,
    amount: 550,
    buyerName: "Jana Testovací",
    buyerEmail: "jana@example.test",
    buyerPhone: null,
    status: "PENDING",
    code: null,
    validUntil: null,
    paymentMethod: null,
    paidAt: null,
    paidBy: null,
    redeemedAt: null,
    cancelledAt: null,
    cancelReason: null,
    buyerDataErasedAt: null,
    createdAt: new Date("2026-12-14T10:00:00Z"),
};

const paid: GiftVoucher = {
    ...voucher,
    status: "PAID",
    code: "NVC-CAV6-4KQ6",
    validUntil: new Date("2027-12-31T00:00:00Z"),
    paymentMethod: "TRANSFER",
};

beforeEach(() => {
    vi.stubEnv("VOUCHER_PAYMENT_NOTIFY_EMAIL", "majitel@example.test");
    vi.stubEnv("NEXT_PUBLIC_BANK_PREFIX", "19");
    vi.stubEnv("NEXT_PUBLIC_BANK_ACCOUNT", "2000145399");
    vi.stubEnv("NEXT_PUBLIC_BANK_CODE", "0800");
    send.mockResolvedValue({ data: { id: "e1" }, error: null });
});

afterEach(() => {
    pdfFailure.error = null;
    vi.unstubAllEnvs();
    vi.clearAllMocks();
});

describe("sendVoucherOrderEmails", () => {
    it("sends the buyer payment details with an inline QR payment", async () => {
        await sendVoucherOrderEmails(voucher);

        const toBuyer = send.mock.calls.find(
            ([email]) => email.to === "jana@example.test"
        )?.[0];
        expect(toBuyer.subject).toContain("2026001");
        expect(toBuyer.attachments).toEqual([
            expect.objectContaining({
                contentId: "qr-platba",
                filename: "qr-platba.png",
            }),
        ]);
    });

    it("tells the account owner which payment to expect", async () => {
        await sendVoucherOrderEmails(voucher);

        const toOwner = send.mock.calls.find(
            ([email]) => email.to === "majitel@example.test"
        )?.[0];
        expect(toOwner.text).toContain("2026001");
        expect(toOwner.text).toContain("550");
        expect(toOwner.text).toContain("/platby");
    });

    it("still e-mails the buyer when the owner's address is not set", async () => {
        vi.stubEnv("VOUCHER_PAYMENT_NOTIFY_EMAIL", "");

        await sendVoucherOrderEmails(voucher);

        expect(send).toHaveBeenCalledTimes(1);
    });
});

describe("sendVoucherIssuedEmail", () => {
    it("attaches the voucher PDF", async () => {
        await sendVoucherIssuedEmail(paid);

        const email = send.mock.calls[0][0];
        expect(email.to).toBe("jana@example.test");
        expect(email.attachments).toEqual([
            expect.objectContaining({
                filename: "darkovy-poukaz-NVC-CAV6-4KQ6.pdf",
            }),
        ]);
    });

    it("sends nothing for a voucher without an e-mail", async () => {
        await sendVoucherIssuedEmail({ ...paid, buyerEmail: null });

        expect(send).not.toHaveBeenCalled();
    });
});

describe("notifyVoucherPaid", () => {
    it("e-mails the voucher and tells the pedikérka it was sold", async () => {
        await notifyVoucherPaid(paid);

        expect(send).toHaveBeenCalledTimes(1);
        expect(push).toHaveBeenCalledWith(
            expect.objectContaining({
                body: expect.stringContaining("550"),
                url: "/poukazy",
            })
        );
    });
});

describe("notifyVoucherPaid when the PDF can't be rendered", () => {
    it("still tells the pedikérka, flagging that the voucher wasn't sent", async () => {
        pdfFailure.error = new Error("font missing");
        vi.spyOn(console, "error").mockImplementation(() => {});

        await notifyVoucherPaid(paid);

        expect(send).not.toHaveBeenCalled();
        expect(push).toHaveBeenCalledWith(
            expect.objectContaining({
                body: expect.stringContaining("poukaz se nepodařilo odeslat"),
            })
        );
        expect(console.error).toHaveBeenCalled();
    });
});

describe("sendVoucherCancelledEmail", () => {
    it.each([
        ["UNPAID", "platba nedorazila"],
        ["REFUNDED", "vráceny"],
    ] as const)("explains a %s cancellation", async (reason, phrase) => {
        await sendVoucherCancelledEmail(voucher, reason);

        expect(send.mock.calls[0][0].text).toContain(phrase);
    });
});

describe("a failing e-mail provider", () => {
    it("is logged, never thrown - the payment is already recorded", async () => {
        send.mockRejectedValue(new Error("Resend down"));
        const error = vi.spyOn(console, "error").mockImplementation(() => {});

        await expect(sendVoucherIssuedEmail(paid)).resolves.toBe(false);
        expect(error).toHaveBeenCalled();
        error.mockRestore();
    });
});
