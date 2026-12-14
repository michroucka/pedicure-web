import type React from "react";
import { BUSINESS_INFO } from "../lib/business-info";

// Shared look of every e-mail to clients and buyers (dark plum, gold
// button) - booking confirmations and gift vouchers.

export const BRAND = `${BUSINESS_INFO.name} – ${BUSINESS_INFO.tagline}`;
export const BASE_URL = BUSINESS_INFO.siteUrl;

// Email clients fetch images over the internet when the message is opened,
// so this has to be an absolute URL – and a raster format, since SVG
// support in email clients (Outlook especially) is unreliable. Rasterized
// from public/logo-banner-light.svg into public/logo-email-banner.png (3x)
// for this reason. The older round logo-email.png stays in public/ - emails
// already sitting in inboxes still load it.
export const LOGO_URL = `${BASE_URL}/logo-email-banner.png`;

export const body: React.CSSProperties = {
    backgroundColor: "#38252a",
    fontFamily: "Helvetica, Arial, sans-serif",
    padding: "32px 16px",
};

export const container: React.CSSProperties = {
    backgroundColor: "#483439",
    borderRadius: "12px",
    margin: "0 auto",
    maxWidth: "480px",
    padding: "32px",
};

export const logo: React.CSSProperties = {
    display: "block",
    margin: "0 auto 24px",
};

export const heading: React.CSSProperties = {
    color: "#f4e9de",
    fontSize: "22px",
    margin: "0 0 16px",
};

export const text: React.CSSProperties = {
    color: "#f4e9de",
    fontSize: "15px",
    lineHeight: "22px",
    margin: "0 0 12px",
};

export const mutedText: React.CSSProperties = {
    ...text,
    color: "#afa294",
    fontSize: "13px",
    margin: "16px 0 12px",
    textAlign: "center",
    textWrap: "pretty",
};

export const card: React.CSSProperties = {
    backgroundColor: "#3e2e32",
    borderRadius: "8px",
    margin: "16px 0",
    padding: "16px 20px",
};

export const cardLine: React.CSSProperties = {
    color: "#f4e9de",
    fontSize: "14px",
    lineHeight: "20px",
    margin: "0",
};

export const cardWhen: React.CSSProperties = {
    ...cardLine,
    fontSize: "16px",
    fontWeight: 700,
    lineHeight: "22px",
    margin: "0 0 8px",
};

export const cardHr: React.CSSProperties = {
    borderColor: "#5c464b",
    margin: "12px 0",
};

export const cardMuted: React.CSSProperties = {
    ...cardLine,
    color: "#afa294",
};

export const cardLink: React.CSSProperties = {
    ...cardMuted,
    display: "block",
    textDecoration: "underline",
    textDecorationColor: "#7a6469",
};

export const mutedLink: React.CSSProperties = {
    color: "#f4e9de",
    whiteSpace: "nowrap",
};

export const button: React.CSSProperties = {
    backgroundColor: "#e2a156",
    borderRadius: "8px",
    color: "#211015",
    display: "block",
    fontSize: "15px",
    fontWeight: 600,
    padding: "12px 20px",
    textAlign: "center",
    textDecoration: "none",
};

export const hr: React.CSSProperties = {
    borderColor: "#5c464b",
    margin: "24px 0 16px",
};

export const footer: React.CSSProperties = {
    color: "#afa294",
    display: "block",
    fontSize: "12px",
    margin: "0",
    textAlign: "center",
};

export const footerSecondary: React.CSSProperties = {
    ...footer,
    fontSize: "11px",
    marginTop: "8px",
    textDecoration: "underline",
};
