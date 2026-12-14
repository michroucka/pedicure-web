import path from "node:path";
import {
    Document,
    Font,
    Image,
    LinearGradient,
    Page,
    Path,
    Rect,
    Stop,
    Defs,
    StyleSheet,
    Svg,
    Text,
    View,
    renderToBuffer,
} from "@react-pdf/renderer";
import QRCode from "qrcode";
import { BUSINESS_INFO } from "@/lib/business-info";
import {
    formatVoucherAmount,
    formatVoucherDate,
    voucherPublicUrl,
} from "./format";

// Same layout as the first voucher ever issued, which was made by hand
// (docs/superpowers/specs/2026-12-14-darkove-poukazy-predloha.pdf): light,
// portrait A5 - readable on a phone, cheap to print at home.

const ASSETS = path.join(process.cwd(), "lib/vouchers/assets");
const asset = (file: string) => path.join(ASSETS, file);

const INK = "#322025";
const PAPER = "#fcf8f3";
const COPPER = "#cd998e";
const GOLD = "#e2a156";
const MM = 72 / 25.4;

let fontsRegistered = false;
function registerFonts() {
    if (fontsRegistered) return;
    Font.register({
        family: "Fraunces",
        fonts: [
            {
                src: asset("Fraunces-Italic-400.ttf"),
                fontStyle: "italic",
                fontWeight: 400,
            },
            {
                src: asset("Fraunces-Italic-500.ttf"),
                fontStyle: "italic",
                fontWeight: 500,
            },
        ],
    });
    Font.register({
        family: "Montserrat",
        src: asset("Montserrat-500.ttf"),
        fontWeight: 500,
    });
    // react-pdf hyphenates long words by default - "dárkový" split across
    // lines on a voucher would look broken.
    Font.registerHyphenationCallback((word) => [word]);
    fontsRegistered = true;
}

const styles = StyleSheet.create({
    page: {
        backgroundColor: PAPER,
        color: INK,
        fontFamily: "Fraunces",
        fontStyle: "italic",
        paddingTop: 13 * MM,
        paddingHorizontal: 14 * MM,
        paddingBottom: 10 * MM,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        textAlign: "center",
    },
    group: { flexDirection: "column", alignItems: "center" },
    logo: { width: 46 * MM, height: 46 * MM },
    title: { fontSize: 34, marginTop: 7 * MM },
    rule: { marginTop: 6 * MM, marginBottom: 5 * MM },
    facts: { flexDirection: "row", gap: 14 * MM },
    fact: { alignItems: "center" },
    label: { fontSize: 12, opacity: 0.75 },
    value: { fontSize: 21, fontWeight: 500, marginTop: 1 * MM },
    code: {
        fontFamily: "Montserrat",
        fontStyle: "normal",
        fontWeight: 500,
        fontSize: 11,
        letterSpacing: 2,
        marginTop: 3 * MM,
    },
    hint: { fontSize: 9.5, opacity: 0.7, marginTop: 2 * MM },
    contacts: {
        width: "100%",
        borderTopWidth: 0.3 * MM,
        borderTopColor: COPPER,
        paddingTop: 4 * MM,
        fontSize: 9,
        lineHeight: 1.55,
    },
});

// One path of unit squares - a few hundred <Rect>s would bloat the PDF.
function qrPath(text: string): { size: number; d: string } {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
    let d = "";
    for (let row = 0; row < modules.size; row++) {
        for (let col = 0; col < modules.size; col++) {
            if (modules.get(row, col)) d += `M${col} ${row}h1v1h-1z`;
        }
    }
    return { size: modules.size, d };
}

function VoucherDocument({
    code,
    amount,
    validUntil,
}: {
    code: string;
    amount: number;
    validUntil: Date;
}) {
    const qr = qrPath(voucherPublicUrl(code));
    const ruleWidth = 62 * MM;
    const qrSize = 40 * MM;
    const { address } = BUSINESS_INFO;

    return (
        <Document
            title={`Dárkový poukaz ${code}`}
            author={BUSINESS_INFO.name}
        >
            <Page
                size="A5"
                style={styles.page}
            >
                <View style={styles.group}>
                    {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
                    <Image
                        src={asset("logo.png")}
                        style={styles.logo}
                    />
                    <Text style={styles.title}>dárkový poukaz</Text>
                    <Svg
                        width={ruleWidth}
                        height={1.5}
                        style={styles.rule}
                    >
                        <Defs>
                            <LinearGradient
                                id="rule"
                                x1="0"
                                y1="0"
                                x2="1"
                                y2="0"
                            >
                                <Stop
                                    offset="0"
                                    stopColor={COPPER}
                                />
                                <Stop
                                    offset="1"
                                    stopColor={GOLD}
                                />
                            </LinearGradient>
                        </Defs>
                        <Rect
                            width={ruleWidth}
                            height={1.5}
                            rx={0.75}
                            fill="url(#rule)"
                        />
                    </Svg>
                    <View style={styles.facts}>
                        <View style={styles.fact}>
                            <Text style={styles.label}>v hodnotě</Text>
                            <Text style={styles.value}>
                                {formatVoucherAmount(amount)}
                            </Text>
                        </View>
                        <View style={styles.fact}>
                            <Text style={styles.label}>platný do</Text>
                            <Text style={styles.value}>
                                {formatVoucherDate(validUntil)}
                            </Text>
                        </View>
                    </View>
                </View>
                <View style={styles.group}>
                    <Svg
                        width={qrSize}
                        height={qrSize}
                        viewBox={`0 0 ${qr.size} ${qr.size}`}
                    >
                        <Path
                            d={qr.d}
                            fill={INK}
                        />
                    </Svg>
                    <Text style={styles.code}>{code}</Text>
                    <Text style={styles.hint}>
                        Poukaz předložte vytištěný nebo na mobilu.
                    </Text>
                </View>
                <View style={styles.contacts}>
                    <Text>
                        {BUSINESS_INFO.siteUrl.replace("https://", "")} ·{" "}
                        {BUSINESS_INFO.phoneDisplay}
                    </Text>
                    <Text>
                        {BUSINESS_INFO.email} · {address.street}, {address.city}
                    </Text>
                </View>
            </Page>
        </Document>
    );
}

export async function renderVoucherPdf(voucher: {
    code: string;
    amount: number;
    validUntil: Date;
}): Promise<Buffer> {
    registerFonts();
    return renderToBuffer(<VoucherDocument {...voucher} />);
}
