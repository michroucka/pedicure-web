import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CzechText } from "@/components/czech-text";
import { BUSINESS_INFO } from "@/lib/business-info";

export default function VoucherNotFound() {
    return (
        <CzechText>
            <section>
                <div className="mx-auto max-w-xl px-4 pt-12 pb-16 text-center sm:px-6 md:pt-16">
                    <h1>Poukaz nenalezen</h1>
                    <p className="mt-4 text-base text-pretty text-muted-foreground">
                        Poukaz s tímto kódem neexistuje. Zkontrolujte prosím
                        kód, případně mi zavolejte na{" "}
                        <a
                            href={`tel:${BUSINESS_INFO.phone}`}
                            className="whitespace-nowrap underline underline-offset-2"
                        >
                            {BUSINESS_INFO.phoneDisplay}
                        </a>
                        .
                    </p>
                    <Button
                        asChild
                        size="lg"
                        variant="outline"
                        className="mt-8"
                    >
                        <Link href="/">Zpět na úvod</Link>
                    </Button>
                </div>
            </section>
        </CzechText>
    );
}
