import type { Metadata } from "next";
import { CalendarCheck, Mail, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CzechText } from "@/components/czech-text";
import { VoucherOrderForm } from "@/components/marketing/voucher-order-form";
import { stagger } from "@/lib/stagger";
import { VOUCHER_VALIDITY_MONTHS } from "@/lib/vouchers/rules";
import { getVoucherPresetAmounts } from "@/lib/vouchers/presets";
import { submitVoucherOrder } from "./actions";

export const metadata: Metadata = {
    title: "Dárkový poukaz",
    description:
        "Darujte péči o nohy – dárkový poukaz na pedikúru v Kralovicích. Objednáte online, zaplatíte převodem a poukaz přijde e-mailem.",
    alternates: { canonical: "/darkovy-poukaz" },
};

const STEPS = [
    {
        icon: Wallet,
        title: "Objednáte a zaplatíte",
        text: "Vyberete hodnotu a zaplatíte převodem nebo QR platbou.",
    },
    {
        icon: Mail,
        title: "Poukaz přijde e-mailem",
        text: "Jakmile platba dorazí, pošlu Vám poukaz v PDF – k vytištění i do mobilu.",
    },
    {
        icon: CalendarCheck,
        title: "Obdarovaný si zarezervuje termín",
        text: `Poukaz platí ${VOUCHER_VALIDITY_MONTHS} měsíců a uplatní se celý při jedné návštěvě.`,
    },
];

export default async function DarkovyPoukazPage() {
    const presets = await getVoucherPresetAmounts();

    return (
        <CzechText>
            <section>
                <div className="mx-auto grid max-w-5xl gap-10 px-4 pt-12 pb-16 sm:px-6 md:grid-cols-[1fr_1.2fr] md:gap-12 md:pt-16">
                    <div>
                        <h1
                            className="enter"
                            style={stagger(0)}
                        >
                            Dárkový poukaz
                        </h1>
                        <p
                            className="enter mt-4 max-w-2xl text-base leading-relaxed text-balance text-muted-foreground"
                            style={stagger(1)}
                        >
                            Darujte chvíli péče pro unavené nohy. Poukaz si
                            můžete objednat online, nemusíte pro něj chodit
                            osobně.
                        </p>

                        <ol
                            className="enter mt-10 flex flex-col gap-6"
                            style={stagger(2)}
                        >
                            {STEPS.map(({ icon: Icon, title, text }) => (
                                <li
                                    key={title}
                                    className="flex gap-4"
                                >
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        <Icon className="size-5" />
                                    </span>
                                    <div>
                                        <h2 className="text-base font-medium">
                                            {title}
                                        </h2>
                                        <p className="mt-1 text-sm text-pretty text-muted-foreground">
                                            {text}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>

                    <Card
                        className="enter"
                        style={stagger(3)}
                    >
                        <CardContent>
                            <VoucherOrderForm
                                presets={presets}
                                submitAction={submitVoucherOrder}
                            />
                        </CardContent>
                    </Card>
                </div>
            </section>
        </CzechText>
    );
}
