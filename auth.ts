import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authorizeAdmin, revalidateAdminToken } from "@/lib/admin-auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
    pages: {
        signIn: "/login",
    },
    session: {
        strategy: "jwt",
    },
    callbacks: {
        jwt: ({ token }) => revalidateAdminToken(token),
        // The role decides which admin pages and actions are allowed
        // (proxy.ts, lib/require-admin.ts), so it rides in the session.
        session: ({ session, token }) => {
            session.user.role = token.role;
            return session;
        },
    },
    providers: [
        Credentials({
            credentials: {
                username: {},
                password: {},
            },
            authorize: authorizeAdmin,
        }),
    ],
});
