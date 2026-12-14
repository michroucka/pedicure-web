"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { prisma } from "@/lib/prisma";

export type LoginState = {
    error?: string;
    // Echoed back so a mistyped password doesn't cost retyping the name.
    // Returned, not put in a redirect URL - no username in history or logs.
    username?: string;
};

export async function loginAction(
    _previous: LoginState,
    formData: FormData
): Promise<LoginState> {
    const username = String(formData.get("username") ?? "");
    // Straight to the right home page: a redirect rendered as part of the
    // action response doesn't follow a second redirect (the dashboard
    // layout's) into the address bar. Looked up for every attempt, and the
    // target only matters once the password is verified.
    const account = await prisma.adminUser.findUnique({
        where: { username },
        select: { role: true },
    });
    try {
        await signIn("credentials", {
            username,
            password: formData.get("password"),
            redirectTo: account?.role === "PAYMENTS" ? "/platby" : "/kalendar",
        });
    } catch (err) {
        if (err instanceof AuthError) return { error: err.type, username };
        // The success redirect is thrown too - let Next.js handle it.
        throw err;
    }
    return {};
}
