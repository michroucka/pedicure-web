import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getCzechToday } from "@/lib/utils";
import { toVoucherListItem } from "@/lib/vouchers/list-item";
import { getVoucherPresetAmounts } from "@/lib/vouchers/presets";
import { VoucherList } from "@/components/admin/voucher-list";

export const metadata: Metadata = {
    title: "Poukazy",
};

export default async function VouchersPage() {
    const presets = await getVoucherPresetAmounts();
    const vouchers = await prisma.giftVoucher.findMany({
        // Unpaid cancelled orders are the account owner's business (/platby).
        where: {
            NOT: { status: "CANCELLED", cancelReason: "UNPAID" },
        },
        orderBy: { createdAt: "desc" },
    });
    const today = getCzechToday();
    const now = new Date();

    return (
        <div className="mx-auto w-full max-w-lg md:max-w-2xl">
            <VoucherList
                presets={presets}
                vouchers={vouchers.map((voucher) =>
                    toVoucherListItem(voucher, today, now)
                )}
            />
        </div>
    );
}
