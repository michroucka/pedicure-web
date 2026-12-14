import type { NextFetchEvent } from "next/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stands in for Auth.js's auth(handler) wrapper: attaches the session the
// test chose as req.auth and calls the handler, like the real wrapper does
// (minus the cookie handling).
const authState = vi.hoisted(() => ({
    session: null as { user: { name: string; role?: string } } | null,
}));

vi.mock("@/auth", () => ({
    auth:
        (handler: (req: unknown, event: unknown) => unknown) =>
        (req: NextRequest, event: unknown) =>
            handler(Object.assign(req, { auth: authState.session }), event),
}));

const bookingFlag = vi.hoisted(() => ({ enabled: true }));

vi.mock("@/lib/booking-enabled", () => ({
    get BOOKING_ENABLED() {
        return bookingFlag.enabled;
    },
}));

const voucherFlag = vi.hoisted(() => ({ enabled: true }));

vi.mock("@/lib/vouchers-enabled", () => ({
    get VOUCHERS_ENABLED() {
        return voucherFlag.enabled;
    },
}));

const { default: proxy } = await import("./proxy");

const event = {} as NextFetchEvent;

async function visit(url: string) {
    const { host } = new URL(url);
    const response = await proxy(
        new NextRequest(url, { headers: { host } }),
        event
    );
    if (!(response instanceof Response)) {
        throw new Error("proxy returned no response");
    }
    return response;
}

function expectRedirect(response: Response, location: string) {
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(location);
}

function expectPassThrough(response: Response) {
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("location")).toBeNull();
}

describe("proxy", () => {
    beforeEach(() => {
        authState.session = null;
        bookingFlag.enabled = true;
        voucherFlag.enabled = true;
    });

    afterEach(() => {
        authState.session = null;
        bookingFlag.enabled = true;
    });

    describe("main domain", () => {
        it.each([
            "/kalendar",
            "/dostupnost",
            "/klienti",
            "/login",
            "/nastaveni",
            "/klienti/abc",
            "/platby",
        ])("sends admin path %s to the admin subdomain", async (path) => {
            expectRedirect(
                await visit(`https://www.pedikurakralovice.cz${path}`),
                `https://admin.pedikurakralovice.cz${path}`
            );
        });

        // "poukazy" is what a customer looking for a gift voucher types -
        // they want the shop, not the admin login (which would also give
        // the admin subdomain away).
        it.each(["/poukazy", "/poukazy/abc"])(
            "sends %s to the voucher shop",
            async (path) => {
                expectRedirect(
                    await visit(`https://www.pedikurakralovice.cz${path}`),
                    "https://www.pedikurakralovice.cz/darkovy-poukaz"
                );
            }
        );

        it("sends /poukazy home while the voucher shop is off", async () => {
            voucherFlag.enabled = false;

            expectRedirect(
                await visit("https://www.pedikurakralovice.cz/poukazy"),
                "https://www.pedikurakralovice.cz/"
            );
        });

        it("also redirects from the apex host", async () => {
            expectRedirect(
                await visit("https://pedikurakralovice.cz/kalendar"),
                "https://admin.pedikurakralovice.cz/kalendar"
            );
        });

        it("keeps the query string when redirecting to the admin subdomain", async () => {
            expectRedirect(
                await visit(
                    "https://www.pedikurakralovice.cz/kalendar?date=2026-11-16"
                ),
                "https://admin.pedikurakralovice.cz/kalendar?date=2026-11-16"
            );
        });

        it("does not treat a path that only shares a prefix as admin", async () => {
            expectPassThrough(
                await visit("https://www.pedikurakralovice.cz/kalendarik")
            );
        });

        it.each([
            "/",
            "/cenik",
            "/kontakt",
            "/rezervace",
            "/darkovy-poukaz",
            "/poukaz/NVC-CAV6-4KQ6",
        ])("passes %s through", async (path) => {
            expectPassThrough(
                await visit(`https://www.pedikurakralovice.cz${path}`)
            );
        });
    });

    describe("admin subdomain", () => {
        it("redirects / to /kalendar", async () => {
            expectRedirect(
                await visit("https://admin.pedikurakralovice.cz/"),
                "https://admin.pedikurakralovice.cz/kalendar"
            );
        });

        it("redirects / to /kalendar on the www. admin host too", async () => {
            expectRedirect(
                await visit("https://www.admin.pedikurakralovice.cz/"),
                "https://www.admin.pedikurakralovice.cz/kalendar"
            );
        });

        it.each(["/kalendar", "/dostupnost", "/klienti", "/nastaveni"])(
            "sends an unauthenticated visitor on %s to /login",
            async (path) => {
                expectRedirect(
                    await visit(`https://admin.pedikurakralovice.cz${path}`),
                    "https://admin.pedikurakralovice.cz/login"
                );
            }
        );

        it("protects nested admin paths", async () => {
            expectRedirect(
                await visit("https://admin.pedikurakralovice.cz/klienti/abc"),
                "https://admin.pedikurakralovice.cz/login"
            );
        });

        it("lets a signed-in admin through", async () => {
            authState.session = { user: { name: "admin" } };
            expectPassThrough(
                await visit("https://admin.pedikurakralovice.cz/kalendar")
            );
        });

        it("treats a session without a user as signed out", async () => {
            authState.session = {} as { user: { name: string } };
            expectRedirect(
                await visit("https://admin.pedikurakralovice.cz/kalendar"),
                "https://admin.pedikurakralovice.cz/login"
            );
        });

        it.each(["/poukazy", "/platby"])(
            "sends an unauthenticated visitor on %s to /login",
            async (path) => {
                expectRedirect(
                    await visit(`https://admin.pedikurakralovice.cz${path}`),
                    "https://admin.pedikurakralovice.cz/login"
                );
            }
        );

        it.each(["/kalendar", "/klienti/abc", "/poukazy", "/nastaveni"])(
            "keeps a payments-only user on /platby instead of %s",
            async (path) => {
                authState.session = {
                    user: { name: "majitel", role: "PAYMENTS" },
                };
                expectRedirect(
                    await visit(`https://admin.pedikurakralovice.cz${path}`),
                    "https://admin.pedikurakralovice.cz/platby"
                );
            }
        );

        it("lets a payments-only user onto /platby", async () => {
            authState.session = { user: { name: "majitel", role: "PAYMENTS" } };
            expectPassThrough(
                await visit("https://admin.pedikurakralovice.cz/platby")
            );
        });

        it("keeps the pedikérka off the account owner's /platby", async () => {
            authState.session = { user: { name: "admin", role: "ADMIN" } };
            expectRedirect(
                await visit("https://admin.pedikurakralovice.cz/platby"),
                "https://admin.pedikurakralovice.cz/kalendar"
            );
        });

        it("leaves /login open without a session", async () => {
            expectPassThrough(
                await visit("https://admin.pedikurakralovice.cz/login")
            );
        });
    });

    describe("other hosts (localhost, Vercel previews)", () => {
        it("does not redirect between hosts but still requires a session", async () => {
            expectRedirect(
                await visit("http://localhost:3000/kalendar"),
                "http://localhost:3000/login"
            );
            expectPassThrough(await visit("http://localhost:3000/login"));
            expectPassThrough(await visit("http://localhost:3000/"));
        });
    });

    describe("voucher kill switch", () => {
        it("redirects the voucher shop home when vouchers are off", async () => {
            voucherFlag.enabled = false;
            expectRedirect(
                await visit("https://www.pedikurakralovice.cz/darkovy-poukaz"),
                "https://www.pedikurakralovice.cz/"
            );
            expectRedirect(
                await visit(
                    "https://www.pedikurakralovice.cz/darkovy-poukaz/objednavka/abc"
                ),
                "https://www.pedikurakralovice.cz/"
            );
        });

        it("hides the not yet approved terms while vouchers are off", async () => {
            voucherFlag.enabled = false;
            expectRedirect(
                await visit(
                    "https://www.pedikurakralovice.cz/obchodni-podminky"
                ),
                "https://www.pedikurakralovice.cz/"
            );
        });

        it("keeps an issued voucher's page reachable when vouchers are off", async () => {
            voucherFlag.enabled = false;
            expectPassThrough(
                await visit(
                    "https://www.pedikurakralovice.cz/poukaz/NVC-CAV6-4KQ6"
                )
            );
        });
    });

    describe("booking kill switch", () => {
        it("redirects /rezervace and its subpaths home when booking is off", async () => {
            bookingFlag.enabled = false;
            expectRedirect(
                await visit("https://www.pedikurakralovice.cz/rezervace"),
                "https://www.pedikurakralovice.cz/"
            );
            expectRedirect(
                await visit(
                    "https://www.pedikurakralovice.cz/rezervace/sprava/token"
                ),
                "https://www.pedikurakralovice.cz/"
            );
        });

        it("leaves the rest of the site alone when booking is off", async () => {
            bookingFlag.enabled = false;
            expectPassThrough(
                await visit("https://www.pedikurakralovice.cz/cenik")
            );
        });
    });
});
