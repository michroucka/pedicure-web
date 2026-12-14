import "dotenv/config";
import argon2 from "argon2";
import { prisma } from "../lib/prisma";

async function main() {
    const [username, email, password, roleArg] = process.argv.slice(2);

    // "payments" = the bank account owner, who only confirms voucher
    // payments on /platby.
    if (
        !username ||
        !email ||
        !password ||
        (roleArg !== undefined && roleArg !== "payments")
    ) {
        console.error(
            "Použití: npm run create-admin -- <username> <email> <heslo> [payments]"
        );
        process.exit(1);
    }
    const role = roleArg === "payments" ? "PAYMENTS" : "ADMIN";

    const passwordHash = await argon2.hash(password);

    const admin = await prisma.adminUser.upsert({
        where: { username },
        update: { email, passwordHash, role },
        create: { username, email, passwordHash, role },
    });

    console.log(
        `Účet připraven: ${admin.username} (${admin.email}), role ${admin.role}`
    );
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });
