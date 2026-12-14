import {
    Body,
    Button,
    Container,
    Head,
    Heading,
    Hr,
    Html,
    Img,
    Link,
    Preview,
    Section,
    Text,
} from "@react-email/components";
import { BUSINESS_INFO } from "../lib/business-info";
import {
    BASE_URL,
    BRAND,
    LOGO_URL,
    body,
    container,
    logo,
    heading,
    text,
    mutedText,
    card,
    cardLine,
    cardWhen,
    cardHr,
    cardMuted,
    cardLink,
    mutedLink,
    button,
    hr,
    footer,
    footerSecondary,
} from "./email-styles";

type Person = { name: string; serviceName: string };

// "moved" goes out after a reschedule (client via magic link or the
// pedikérka in admin): a move cancels + recreates the booking, so the old
// email's link stops working – this one carries the new link.
export type BookingEmailVariant = "created" | "moved";

// Bodies follow "Dobrý den," - Czech continues after a comma salutation in
// lowercase; "Vaše" keeps its capital V as the polite form, not as a
// sentence start.
const COPY: Record<
    BookingEmailVariant,
    { preview: string; heading: string; body: string }
> = {
    created: {
        preview: "je potvrzena",
        heading: "Rezervace potvrzena",
        body: "děkuji za rezervaci, těším se na Vás. Zde je její\u00a0shrnutí:",
    },
    moved: {
        preview: "– termín byl změněn",
        heading: "Rezervace přesunuta",
        body: "Vaše rezervace byla přesunuta na nový termín:",
    },
};

const ADDRESS = `${BUSINESS_INFO.address.street}, ${BUSINESS_INFO.address.city}`;

export function BookingConfirmationEmail({
    people,
    dateLabel,
    timeLabel,
    totalPrice,
    manageUrl,
    variant = "created",
}: {
    people: Person[];
    dateLabel: string;
    timeLabel: string;
    totalPrice: number;
    manageUrl: string;
    variant?: BookingEmailVariant;
}) {
    const copy = COPY[variant];
    return (
        <Html>
            <Head>
                {/* "light dark" + a matching @media (prefers-color-scheme:
                dark) override was tried here first – the generally
                recommended approach – but on real-device testing it made
                mobile dark-mode inversion worse, not better. "light only"
                is what actually stopped the client from touching our fixed
                dark-plum/gold palette, so that's what stays: real-device
                results over generic best-practice advice. */}
                <meta
                    name="color-scheme"
                    content="light only"
                />
                <meta
                    name="supported-color-schemes"
                    content="light only"
                />
            </Head>
            <Preview>{`Rezervace na ${dateLabel} v ${timeLabel} ${copy.preview}`}</Preview>
            <Body style={body}>
                <Container style={container}>
                    <Img
                        src={LOGO_URL}
                        width="220"
                        height="60"
                        alt={BUSINESS_INFO.tagline}
                        style={logo}
                    />
                    <Heading style={heading}>{copy.heading}</Heading>
                    {/* No name: Czech needs the vocative ("Jano"), which
                        can't be derived reliably from a typed-in name. */}
                    <Text style={text}>Dobrý den,</Text>
                    <Text style={text}>{copy.body}</Text>

                    <Section style={card}>
                        {/* When to come leads; where and how much follow,
                            quieter, under a divider. */}
                        <Text style={cardWhen}>
                            {dateLabel}, {timeLabel}
                        </Text>
                        {people.map((person, i) => (
                            <Text
                                key={i}
                                style={cardLine}
                            >
                                {person.name} – {person.serviceName}
                            </Text>
                        ))}
                        <Hr style={cardHr} />
                        <Link
                            href={BUSINESS_INFO.mapsUrl}
                            style={cardLink}
                        >
                            {ADDRESS}
                        </Link>
                        <Text style={cardMuted}>
                            Celkem {totalPrice.toLocaleString("cs-CZ")} Kč
                        </Text>
                    </Section>

                    <Button
                        href={manageUrl}
                        style={button}
                    >
                        Spravovat rezervaci
                    </Button>

                    <Text style={mutedText}>
                        Rezervaci můžete zrušit nebo přesunout nejpozději 24
                        hodin před termínem. Později mi prosím zavolejte na{" "}
                        <Link
                            href={`tel:${BUSINESS_INFO.phone}`}
                            style={mutedLink}
                        >
                            {BUSINESS_INFO.phoneDisplay}
                        </Link>
                        .
                    </Text>

                    <Hr style={hr} />

                    <Link
                        href={BASE_URL}
                        style={footer}
                    >
                        {BRAND}
                    </Link>
                    <Link
                        href={`${BASE_URL}/ochrana-osobnich-udaju`}
                        style={footerSecondary}
                    >
                        Ochrana osobních údajů
                    </Link>
                </Container>
            </Body>
        </Html>
    );
}

// Default export + PreviewProps is the `react-email dev` convention (see
// package.json's `email:dev` script) – lets you preview this template live
// in a browser with mock data, without actually sending anything.
export default BookingConfirmationEmail;

BookingConfirmationEmail.PreviewProps = {
    people: [
        { name: "Jana Nováková", serviceName: "Pedikúra klasik" },
        { name: "Petra Nováková", serviceName: "Pedikúra s lakem" },
    ],
    dateLabel: "sobota 29. srpna 2026",
    timeLabel: "09:00 – 10:15",
    totalPrice: 1050,
    manageUrl:
        "https://www.pedikurakralovice.cz/rezervace/sprava/preview-token",
    variant: "created",
} satisfies Parameters<typeof BookingConfirmationEmail>[0];
