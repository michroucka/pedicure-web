"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    CalendarCheck,
    CalendarClock,
    Gift,
    Settings,
    UsersRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VOUCHERS_ENABLED } from "@/lib/vouchers-enabled";

const NAV_ITEMS = [
    { href: "/kalendar", label: "Kalendář", icon: CalendarCheck },
    { href: "/dostupnost", label: "Dostupnost", icon: CalendarClock },
    { href: "/klienti", label: "Klienti", icon: UsersRound },
    ...(VOUCHERS_ENABLED
        ? [{ href: "/poukazy", label: "Poukazy", icon: Gift }]
        : []),
    { href: "/nastaveni", label: "Nastavení", icon: Settings },
];

export function AdminBottomNav() {
    const pathname = usePathname();

    return (
        // Fixed height (--admin-nav-height, set on the dashboard layout) so
        // sticky bars above it, like Dostupnost's save bar, can sit exactly
        // on top of it.
        <nav className="sticky bottom-0 z-10 flex h-[calc(var(--admin-nav-height)+env(safe-area-inset-bottom))] border-t bg-card pb-[env(safe-area-inset-bottom)]">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active =
                    href === "/kalendar"
                        ? pathname === href
                        : pathname.startsWith(href);

                return (
                    <Link
                        key={href}
                        href={href}
                        className={cn(
                            "flex flex-1 flex-col items-center gap-1 py-3 text-xs font-medium text-muted-foreground",
                            active && "text-primary"
                        )}
                    >
                        <Icon className="size-6" />
                        {label}
                    </Link>
                );
            })}
        </nav>
    );
}
