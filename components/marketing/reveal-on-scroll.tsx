"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const REVEAL_ROOT_ATTRIBUTE = "data-reveal-ready";

// Marks every `.reveal` and `.reveal-item` element as revealed the first time
// it scrolls into view; the fade/slide itself is CSS (globals.css). Re-runs on navigation
// because the marketing layout - and this component - survive it.
export function RevealOnScroll() {
    const pathname = usePathname();

    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const elements = document.querySelectorAll<HTMLElement>(
            // [data-reveal-trigger]: an element that animates on its own
            // visibility rather than its section's (the signature).
            ".reveal:not([data-revealed]), .reveal-item:not([data-revealed]), [data-reveal-trigger]:not([data-revealed])"
        );

        // Anything already on screen is revealed before the hiding CSS kicks
        // in, so it never flashes out and back in.
        for (const element of elements) {
            if (element.getBoundingClientRect().top < window.innerHeight) {
                element.setAttribute("data-revealed", "");
            }
        }
        document.documentElement.setAttribute(REVEAL_ROOT_ATTRIBUTE, "");

        const observer = new IntersectionObserver(
            (entries) => {
                // Items that come into view together (side by side on wider
                // screens) follow one after another instead of all at once.
                let itemsInBatch = 0;
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue;
                    if (entry.target.classList.contains("reveal-item")) {
                        (entry.target as HTMLElement).style.setProperty(
                            "--reveal-order",
                            String(itemsInBatch++)
                        );
                    }
                    entry.target.setAttribute("data-revealed", "");
                    observer.unobserve(entry.target);
                }
            },
            { rootMargin: "0px 0px -10% 0px" }
        );

        for (const element of elements) {
            if (!element.hasAttribute("data-revealed")) {
                observer.observe(element);
            }
        }

        return () => observer.disconnect();
    }, [pathname]);

    return null;
}
