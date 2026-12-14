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
import { UNPAID_ORDER_DAYS } from "../lib/vouchers/rules";
import {
    BASE_URL,
    BRAND,
    LOGO_URL,
    body,
    button,
    card,
    cardHr,
    cardLine,
    cardMuted,
    cardWhen,
    container,
    footer,
    footerSecondary,
    heading,
    hr,
    logo,
    mutedText,
    text,
} from "./email-styles";

// "ordered": right after the order - how to pay. "issued": after the
// payment is confirmed - the voucher itself (PDF attached by the sender).
export type VoucherEmailProps =
    | {
          variant: "ordered";
          amountLabel: string;
          variableSymbol: number;
          accountNumber: string;
          // cid: of the inline QR payment image, attached by the sender.
          qrImageSrc: string;
          orderUrl: string;
      }
    | {
          variant: "issued";
          amountLabel: string;
          code: string;
          validUntilLabel: string;
          voucherUrl: string;
      };

export function VoucherEmail(props: VoucherEmailProps) {
    const ordered = props.variant === "ordered";
    return (
        <Html>
            <Head>
                {/* Same fixed palette as the booking e-mail - see
                    booking-confirmation.tsx for why "light only". */}
                <meta
                    name="color-scheme"
                    content="light only"
                />
                <meta
                    name="supported-color-schemes"
                    content="light only"
                />
            </Head>
            <Preview>
                {ordered
                    ? `Objednávka dárkového poukazu na ${props.amountLabel} – platební údaje`
                    : `Váš dárkový poukaz na ${props.amountLabel}`}
            </Preview>
            <Body style={body}>
                <Container style={container}>
                    <Img
                        src={LOGO_URL}
                        width="220"
                        height="60"
                        alt={BUSINESS_INFO.tagline}
                        style={logo}
                    />
                    {props.variant === "ordered" ? (
                        <>
                            <Heading style={heading}>
                                Děkuji za objednávku
                            </Heading>
                            <Text style={text}>Dobrý den,</Text>
                            <Text style={text}>
                                dárkový poukaz pošlu e-mailem, jakmile mi dorazí
                                platba. Zaplatit můžete převodem nebo
                                naskenováním QR kódu v bankovní aplikaci:
                            </Text>
                            <Section style={card}>
                                <Text style={cardWhen}>
                                    {props.amountLabel}
                                </Text>
                                <Text style={cardLine}>
                                    Číslo účtu: {props.accountNumber}
                                </Text>
                                <Text style={cardLine}>
                                    Variabilní symbol: {props.variableSymbol}
                                </Text>
                                <Hr style={cardHr} />
                                <Img
                                    src={props.qrImageSrc}
                                    width="180"
                                    height="180"
                                    alt="QR platba"
                                    style={qrImage}
                                />
                            </Section>
                            <Text style={mutedText}>
                                Když platba do {UNPAID_ORDER_DAYS} dní nedorazí,
                                objednávka se zruší. Platební údaje najdete i na{" "}
                                <Link
                                    href={props.orderUrl}
                                    style={inlineLink}
                                >
                                    stránce objednávky
                                </Link>
                                .
                            </Text>
                        </>
                    ) : (
                        <>
                            <Heading style={heading}>
                                Váš dárkový poukaz
                            </Heading>
                            <Text style={text}>Dobrý den,</Text>
                            <Text style={text}>
                                děkuji, platba dorazila. Poukaz najdete v
                                příloze jako PDF – můžete ho vytisknout, nebo ho
                                při návštěvě ukázat na mobilu.
                            </Text>
                            <Section style={card}>
                                <Text style={cardWhen}>
                                    {props.amountLabel}
                                </Text>
                                <Text style={cardLine}>
                                    Kód poukazu: {props.code}
                                </Text>
                                <Text style={cardMuted}>
                                    Platný do {props.validUntilLabel}
                                </Text>
                            </Section>
                            <Button
                                href={props.voucherUrl}
                                style={button}
                            >
                                Zobrazit poukaz
                            </Button>
                            <Text style={mutedText}>
                                Termín si obdarovaný zarezervuje jako obvykle –
                                na webu nebo na telefonu{" "}
                                {BUSINESS_INFO.phoneDisplay}. Poukaz se uplatní
                                celý při jedné návštěvě.
                            </Text>
                        </>
                    )}

                    <Hr style={hr} />

                    <Link
                        href={BASE_URL}
                        style={footer}
                    >
                        {BRAND}
                    </Link>
                    <Link
                        href={`${BASE_URL}/obchodni-podminky`}
                        style={footerSecondary}
                    >
                        Obchodní podmínky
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

const qrImage: React.CSSProperties = {
    backgroundColor: "#ffffff",
    borderRadius: "8px",
    display: "block",
    margin: "0 auto",
    padding: "8px",
};

const inlineLink: React.CSSProperties = {
    color: "#f4e9de",
};

export default VoucherEmail;

VoucherEmail.PreviewProps = {
    variant: "issued",
    amountLabel: "550 Kč",
    code: "NVC-CAV6-4KQ6",
    validUntilLabel: "31. 8. 2027",
    voucherUrl: "https://www.pedikurakralovice.cz/poukaz/NVC-CAV6-4KQ6",
} satisfies VoucherEmailProps;
