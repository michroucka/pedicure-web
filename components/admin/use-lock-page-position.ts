"use client";

import { useEffect } from "react";

// iOS Safari scrolls the page underneath a position: fixed dialog when the
// keyboard opens. That scroll stays after the dialog closes (the list ends
// up further down) and while it lasts, text selection inside the dialog is
// drawn off its field. Radix's scroll lock (overflow: hidden) doesn't stop
// Safari from doing it - pinning the body with position: fixed does, and
// the original scroll position is put back on close.
export function useLockPagePosition(active: boolean) {
    useEffect(() => {
        if (!active) return;

        const { style } = document.body;
        const scrollY = window.scrollY;
        const previous = {
            position: style.position,
            top: style.top,
            width: style.width,
        };

        style.position = "fixed";
        style.top = `-${scrollY}px`;
        style.width = "100%";

        return () => {
            style.position = previous.position;
            style.top = previous.top;
            style.width = previous.width;
            window.scrollTo({ top: scrollY, behavior: "instant" });
        };
    }, [active]);
}
