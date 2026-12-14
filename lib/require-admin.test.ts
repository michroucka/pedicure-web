import { afterEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import { requireAdmin, requirePaymentsUser } from "./require-admin";

vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ auth: vi.fn() }));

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

// auth() is overloaded (also a middleware wrapper) – the mock only ever
// stands in for the plain "get the session" call.
const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;

describe("requireAdmin", () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns the username of a logged-in admin", async () => {
        mockedAuth.mockResolvedValue({
            user: { name: "pedikerka", role: "ADMIN" },
        });

        expect(await requireAdmin()).toBe("pedikerka");
    });

    it("sends a payments-only user to their own page", async () => {
        mockedAuth.mockResolvedValue({
            user: { name: "majitel", role: "PAYMENTS" },
        });

        await expect(requireAdmin()).rejects.toThrow("redirect: /platby");
    });

    it("redirects to login without a session", async () => {
        mockedAuth.mockResolvedValue(null);

        await expect(requireAdmin()).rejects.toThrow("redirect: /login");
    });

    it("redirects to login when the session has no username", async () => {
        mockedAuth.mockResolvedValue({ user: {} });

        await expect(requireAdmin()).rejects.toThrow("redirect: /login");
    });
});

describe("requirePaymentsUser", () => {
    afterEach(() => {
        vi.clearAllMocks();
    });

    it("returns the username of a payments user", async () => {
        mockedAuth.mockResolvedValue({
            user: { name: "majitel", role: "PAYMENTS" },
        });

        expect(await requirePaymentsUser()).toBe("majitel");
    });

    it("sends an admin back to the calendar", async () => {
        mockedAuth.mockResolvedValue({
            user: { name: "pedikerka", role: "ADMIN" },
        });

        await expect(requirePaymentsUser()).rejects.toThrow(
            "redirect: /kalendar"
        );
    });

    it("redirects to login without a session", async () => {
        mockedAuth.mockResolvedValue(null);

        await expect(requirePaymentsUser()).rejects.toThrow("redirect: /login");
    });
});
