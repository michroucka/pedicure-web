import { prisma } from "@/lib/prisma";

// A voucher is spent whole at one visit, so the quick amounts are the prices
// of the services on offer. Follows the ceník without a code change.
export async function getVoucherPresetAmounts(): Promise<number[]> {
    const services = await prisma.service.findMany({
        where: { active: true },
        orderBy: { price: "asc" },
        select: { price: true },
    });
    return [...new Set(services.map(({ price }) => price))];
}
