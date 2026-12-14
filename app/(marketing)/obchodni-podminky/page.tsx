import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS_INFO, OPERATOR_INFO } from "@/lib/business-info";
import { CzechText } from "@/components/czech-text";
import {
    UNPAID_ORDER_DAYS,
    VOUCHER_MAX_AMOUNT,
    VOUCHER_MIN_AMOUNT,
    VOUCHER_VALIDITY_MONTHS,
} from "@/lib/vouchers/rules";

export const metadata: Metadata = {
    title: "Obchodní podmínky",
    description: `Obchodní podmínky prodeje dárkových poukazů pedikúry ${BUSINESS_INFO.name}.`,
    alternates: { canonical: "/obchodni-podminky" },
};

// Bump on every substantive change to the text below.
const EFFECTIVE_DATE = "14. 12. 2026";

const H2 = "mt-10 text-2xl";
const PROSE =
    "max-w-prose text-base leading-relaxed text-pretty text-muted-foreground";
const P = `mt-3 ${PROSE}`;

// Only what the law requires for selling vouchers online to consumers
// (distance contract, § 1820 and § 1829 OZ) - kept short on purpose.
export default function ObchodniPodminkyPage() {
    return (
        <CzechText>
            <section>
                <div className="mx-auto max-w-5xl px-4 pt-12 pb-12 sm:px-6 md:pt-16">
                    <div className="max-w-3xl">
                        <h1 className="italic">
                            Obchodní podmínky prodeje dárkových poukazů
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Platné od {EFFECTIVE_DATE}
                        </p>

                        <h2 className={H2}>Prodávající</h2>
                        <p className={P}>
                            {OPERATOR_INFO.name}, {OPERATOR_INFO.registryNote},
                            IČO {OPERATOR_INFO.ico}, se sídlem{" "}
                            {OPERATOR_INFO.address}, provozovatel pedikúry{" "}
                            {BUSINESS_INFO.name} (dále „prodávající“). Kontakt:{" "}
                            <a
                                href={`tel:${BUSINESS_INFO.phone}`}
                                className="whitespace-nowrap underline underline-offset-2"
                            >
                                {BUSINESS_INFO.phoneDisplay}
                            </a>
                            ,{" "}
                            <a
                                href={`mailto:${BUSINESS_INFO.email}`}
                                className="underline underline-offset-2"
                            >
                                {BUSINESS_INFO.email}
                            </a>
                            .
                        </p>

                        <h2 className={H2}>Objednávka a cena</h2>
                        <p className={P}>
                            Dárkový poukaz lze objednat na stránce{" "}
                            <Link
                                href="/darkovy-poukaz"
                                className="underline underline-offset-2"
                            >
                                Dárkový poukaz
                            </Link>{" "}
                            v hodnotě od {VOUCHER_MIN_AMOUNT} do{" "}
                            {VOUCHER_MAX_AMOUNT.toLocaleString("cs-CZ")} Kč.
                            Cena poukazu se rovná jeho hodnotě, žádné další
                            poplatky se neúčtují. Smlouva je uzavřena odesláním
                            objednávky.
                        </p>

                        <h2 className={H2}>Platba a doručení</h2>
                        <p className={P}>
                            Poukaz se platí převodem na účet prodávajícího s
                            uvedeným variabilním symbolem. Po připsání platby
                            prodávající pošle poukaz ve formátu PDF na e-mail
                            uvedený v objednávce. Pokud platba nedorazí do{" "}
                            {UNPAID_ORDER_DAYS} dní od objednávky, objednávka se
                            zruší.
                        </p>

                        <h2 className={H2}>Platnost a uplatnění</h2>
                        <p className={P}>
                            Poukaz platí {VOUCHER_VALIDITY_MONTHS} měsíců od
                            zaplacení, přesné datum je uvedeno na poukazu. Lze
                            ho uplatnit na kterékoli služby pedikúry{" "}
                            {BUSINESS_INFO.name}, a to jednorázově a v celé
                            hodnotě při jedné návštěvě. Je-li cena služeb vyšší,
                            rozdíl se doplatí; je-li nižší, rozdíl se nevrací a
                            poukaz nelze vyměnit za peníze. Termín se rezervuje
                            obvyklým způsobem. Poukaz je přenosný, uplatnit ho
                            může kdokoli, kdo ho předloží.
                        </p>

                        <h2 className={H2}>Odstoupení od smlouvy</h2>
                        <p className={P}>
                            Kupující, který je spotřebitelem, může od smlouvy
                            odstoupit bez udání důvodu do 14 dní od uzavření
                            smlouvy, pokud poukaz ještě nebyl uplatněn. Stačí to
                            oznámit na kontakt uvedený výše, například e-mailem.
                            Prodávající vrátí celou zaplacenou částku do 14 dní
                            od odstoupení stejným způsobem, jakým byla
                            zaplacena, a poukaz zneplatní.
                        </p>

                        <h2 className={H2}>Reklamace a spory</h2>
                        <p className={P}>
                            Reklamace a dotazy vyřizuje prodávající na
                            kontaktech výše. K mimosoudnímu řešení
                            spotřebitelských sporů je příslušná Česká obchodní
                            inspekce,{" "}
                            <a
                                href="https://www.coi.gov.cz"
                                className="underline underline-offset-2"
                            >
                                www.coi.gov.cz
                            </a>
                            .
                        </p>

                        <h2 className={H2}>Osobní údaje</h2>
                        <p className={P}>
                            Zpracování osobních údajů popisují{" "}
                            <Link
                                href="/ochrana-osobnich-udaju"
                                className="underline underline-offset-2"
                            >
                                zásady ochrany osobních údajů
                            </Link>
                            .
                        </p>
                    </div>
                </div>
            </section>
        </CzechText>
    );
}
