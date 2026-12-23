"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRightIcon, MenuIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { BOOKING_ENABLED } from "@/lib/booking-enabled";
import { BUSINESS_INFO } from "@/lib/business-info";
import { stagger } from "@/lib/stagger";
import { VOUCHERS_ENABLED } from "@/lib/vouchers-enabled";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
    { href: "/#o-mne", label: "O mně" },
    { href: "/cenik", label: "Ceník" },
    ...(VOUCHERS_ENABLED
        ? [{ href: "/darkovy-poukaz", label: "Dárkový poukaz" }]
        : []),
    { href: "/kontakt", label: "Kontakt" },
];

// A link to "/#o-mne" while already on "/#o-mne" is a no-op for both the
// browser and Next.js (same URL), so after scrolling away the click would do
// nothing. On the homepage, section links therefore scroll by hand.
function findSamePageSection(href: string, pathname: string) {
    const [path, hash] = href.split("#");
    if (!hash || path !== pathname) return null;
    return document.getElementById(hash);
}

// Updates the address bar without telling Next.js. Its patched
// history.replaceState treats the change as a navigation (a React
// transition re-rendering the page) in the middle of the smooth scroll.
// Next's own history state is kept as is.
function replaceUrlQuietly(href: string) {
    History.prototype.replaceState.call(
        window.history,
        window.history.state,
        "",
        href
    );
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Smooth only here, within the homepage - arriving from another page jumps
// straight to the section (Next.js's own hash scroll).
function scrollToSection(section: HTMLElement, href: string) {
    section.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    replaceUrlQuietly(href);
}

function useIsScrolled() {
    const [isScrolled, setIsScrolled] = useState(false);

    useEffect(() => {
        const updateIsScrolled = () => setIsScrolled(window.scrollY > 8);
        updateIsScrolled();
        window.addEventListener("scroll", updateIsScrolled, { passive: true });
        return () => window.removeEventListener("scroll", updateIsScrolled);
    }, []);

    return isScrolled;
}

export function MarketingNav() {
    const pathname = usePathname();
    const isScrolled = useIsScrolled();

    return (
        <header
            className={cn(
                "sticky top-0 z-10 border-b bg-background pt-[env(safe-area-inset-top)] transition-[border-color,box-shadow] duration-200",
                isScrolled
                    ? "border-border/60 shadow-[0_6px_20px_-12px_rgb(0_0_0/0.6)]"
                    : "border-transparent"
            )}
        >
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6">
                <Link
                    href="/"
                    className="shrink-0"
                    onClick={(event) => {
                        // Already home: "/" is the same page (or a hash
                        // away), so a navigation would either do nothing or
                        // replay the page transition. Just go back to the top.
                        if (pathname !== "/") return;
                        event.preventDefault();
                        window.scrollTo({
                            top: 0,
                            behavior: prefersReducedMotion()
                                ? "auto"
                                : "smooth",
                        });
                        replaceUrlQuietly("/");
                    }}
                >
                    <Image
                        src="/logo-banner-light.svg"
                        alt="Nohy v cajku"
                        width={221}
                        height={60}
                        className="-my-1 h-10 w-auto sm:h-12 md:h-14"
                        priority
                        draggable={false}
                    />
                </Link>

                <div className="flex items-center gap-2 lg:gap-8">
                    <nav className="hidden items-center gap-8 font-heading text-lg lg:flex">
                        {NAV_LINKS.map((link) => {
                            const isActive = pathname === link.href;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={isActive ? "page" : undefined}
                                    onClick={(event) => {
                                        const section = findSamePageSection(
                                            link.href,
                                            pathname
                                        );
                                        if (!section) return;
                                        event.preventDefault();
                                        scrollToSection(section, link.href);
                                    }}
                                    className={cn(
                                        "transition-colors hover:text-primary",
                                        isActive
                                            ? "text-primary"
                                            : "text-foreground"
                                    )}
                                >
                                    {link.label}
                                </Link>
                            );
                        })}
                    </nav>

                    {BOOKING_ENABLED && (
                        <Button
                            asChild
                            className="hidden min-[360px]:inline-flex"
                        >
                            <Link href="/rezervace">Objednat se</Link>
                        </Button>
                    )}

                    <MobileMenu pathname={pathname} />
                </div>
            </div>
        </header>
    );
}

// The menu stays open until the new page is ready, so on a slow connection
// the tapped link has to show that the tap registered.
function MenuLinkLabel({ children }: { children: string }) {
    const { pending } = useLinkStatus();
    return <span className={cn(pending && "animate-pulse")}>{children}</span>;
}

function MobileMenu({ pathname }: { pathname: string }) {
    // Remembers the page the menu was opened on instead of a plain boolean:
    // the menu then closes in the same render that brings the new page, and
    // the old one never flashes in between.
    const [openedOnPathname, setOpenedOnPathname] = useState<string | null>(
        null
    );
    if (openedOnPathname !== null && openedOnPathname !== pathname) {
        setOpenedOnPathname(null);
    }
    const isOpen = openedOnPathname === pathname;
    const menuButtonRef = useRef<HTMLButtonElement>(null);
    // The open sheet locks page scrolling, so a section link only records
    // where to go; the scroll happens once the sheet has fully closed.
    const pendingSectionHref = useRef<string | null>(null);

    function handleLinkClick(event: MouseEvent, href: string) {
        if (findSamePageSection(href, pathname)) {
            event.preventDefault();
            pendingSectionHref.current = href;
            setOpenedOnPathname(null);
        } else if (href === pathname) {
            setOpenedOnPathname(null);
        }
    }

    return (
        <Sheet
            open={isOpen}
            onOpenChange={(open) => setOpenedOnPathname(open ? pathname : null)}
        >
            <SheetTrigger asChild>
                <Button
                    ref={menuButtonRef}
                    variant="ghost"
                    size="icon-lg"
                    className="lg:hidden"
                    aria-label="Otevřít menu"
                >
                    <MenuIcon className="size-6" />
                </Button>
            </SheetTrigger>
            <SheetContent
                side="right"
                showCloseButton={false}
                onCloseAutoFocus={(event) => {
                    const href = pendingSectionHref.current;
                    pendingSectionHref.current = null;
                    const section = href
                        ? findSamePageSection(href, pathname)
                        : null;
                    // The default focus return would yank the page back to
                    // the header, also after arriving at a section from
                    // another page.
                    event.preventDefault();
                    if (href && section) {
                        scrollToSection(section, href);
                    } else {
                        menuButtonRef.current?.focus({ preventScroll: true });
                    }
                }}
                // The overlay still locks page scrolling, but must not dim the
                // page: the header would flash as a dark strip before the
                // menu of the same colour covers it.
                overlayClassName="bg-transparent supports-backdrop-filter:backdrop-blur-none"
                // Full screen instead of the sheet's side panel. It unfolds
                // down from the header (.menu-unfold), so the logo and the
                // button stay where the header has them.
                className="menu-unfold overflow-y-auto overscroll-contain bg-background pt-[env(safe-area-inset-top)] data-[side=right]:w-full data-[side=right]:border-l-0 data-[side=right]:sm:max-w-none"
            >
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <SheetDescription className="sr-only">
                    Navigace webu
                </SheetDescription>
                <div className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6">
                    <Image
                        src="/logo-banner-light.svg"
                        alt=""
                        width={221}
                        height={60}
                        className="-my-1 h-10 w-auto sm:h-12 md:h-14"
                        draggable={false}
                    />
                    <SheetClose asChild>
                        <Button
                            variant="ghost"
                            size="icon-lg"
                            aria-label="Zavřít menu"
                        >
                            <XIcon className="size-6" />
                        </Button>
                    </SheetClose>
                </div>
                {/* Clipped: the card slides in from below the bottom edge, which
                    would briefly give the menu a scrollbar. */}
                <div className="flex flex-1 flex-col gap-6 overflow-clip px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:px-6 landscape:flex-row">
                    <nav className="flex flex-col landscape:flex-1">
                        {NAV_LINKS.map((link, i) => {
                            const isActive = pathname === link.href;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={isActive ? "page" : undefined}
                                    onClick={(event) =>
                                        handleLinkClick(event, link.href)
                                    }
                                    className={cn(
                                        "enter flex min-h-14 items-center font-heading text-3xl font-medium max-[359px]:min-h-12 md:portrait:min-h-20 md:portrait:text-4xl",
                                        isActive
                                            ? "text-primary"
                                            : "text-foreground"
                                    )}
                                    style={stagger(i)}
                                >
                                    <MenuLinkLabel>{link.label}</MenuLinkLabel>
                                </Link>
                            );
                        })}
                    </nav>
                    <div
                        className="enter relative mt-auto flex max-h-80 min-h-48 flex-1 flex-col justify-end overflow-hidden rounded-4xl bg-muted p-4 text-foreground sm:p-5 md:max-h-128 landscape:max-h-none"
                        style={stagger(NAV_LINKS.length)}
                    >
                        <Image
                            src="/interier-1.jpg"
                            alt=""
                            fill
                            sizes="100vw"
                            className="object-cover"
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/60 to-black/5 max-[359px]:to-black/60" />
                        <div className="relative flex flex-wrap items-end justify-between gap-x-1 text-[0.8125rem] sm:text-sm">
                            <a
                                href={BUSINESS_INFO.mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex min-h-11 items-end gap-0.5 whitespace-nowrap"
                            >
                                {BUSINESS_INFO.address.street}
                                <ArrowUpRightIcon className="mb-0.5 size-3.5 shrink-0 text-primary" />
                            </a>
                            <a
                                href={`tel:${BUSINESS_INFO.phone}`}
                                className="flex min-h-11 items-end gap-0.5 whitespace-nowrap"
                            >
                                {BUSINESS_INFO.phoneDisplay}
                                <ArrowUpRightIcon className="mb-0.5 size-3.5 shrink-0 text-primary" />
                            </a>
                        </div>
                        {BOOKING_ENABLED && (
                            <Button
                                asChild
                                size="lg"
                                className="relative mt-4 w-full"
                            >
                                <Link href="/rezervace">
                                    <MenuLinkLabel>Objednat se</MenuLinkLabel>
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
