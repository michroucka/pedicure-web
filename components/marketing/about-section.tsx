import Image from "next/image";
import { CzechText } from "@/components/czech-text";
import { SignatureKatka } from "@/components/marketing/signature-katka";

const PRINCIPLES = [
    "pečlivém a individuálním přístupu",
    "profesionální péči",
    "čistotě a vysokých hygienických standardech",
    "pohodové a přátelské atmosféře",
];

export function AboutSection() {
    return (
        <CzechText>
            <section
                id="o-mne"
                className="scroll-mt-20 bg-card"
            >
                {/* Three separate reveals: on phones the portrait is already on
                    screen after loading, and would take the text below the
                    fold with it. */}
                <div className="mx-auto max-w-3xl px-4 pt-10 pb-16 sm:px-6 md:py-20">
                    {/* Phones get the portrait here, signed across its corner,
                        instead of the logo; from md up it is in the hero. */}
                    <div className="reveal relative mx-auto mb-14 max-w-md md:hidden">
                        <div className="relative aspect-4/5 overflow-hidden rounded-4xl bg-muted">
                            <Image
                                src="/portret.jpg"
                                alt="Kateřina Roučková, pedikérka"
                                fill
                                sizes="(min-width: 768px) 1px, (min-width: 480px) 28rem, 100vw"
                                className="object-cover"
                            />
                            <div className="absolute inset-0 bg-[radial-gradient(85%_42%_at_100%_100%,black_20%,transparent)] opacity-50" />
                        </div>
                        <SignatureKatka className="absolute -right-1.5 -bottom-6.5 block w-42 -rotate-5 text-primary" />
                    </div>

                    <div className="reveal">
                        <Image
                            src="/logo-light.svg"
                            alt="Nohy v cajku"
                            width={160}
                            height={160}
                            className="float-right mb-4 ml-6 size-48 max-md:hidden"
                            draggable={false}
                        />

                        <h2>O mně</h2>
                        <div className="mt-6 space-y-4 text-base leading-relaxed text-pretty text-card-foreground/90">
                            <p>
                                Pedikúra pro mě není jen práce. Je to obor,
                                kterému se věnuji už dvě desetiletí.
                            </p>
                            <p>
                                Za 20 let praxe jsem získala nejen odborné
                                zkušenosti, ale také jistotu, že kvalitní péče
                                není jen o správné technice. Je také o
                                pečlivosti, trpělivosti, lidském přístupu a
                                schopnosti vnímat, co konkrétní člověk
                                potřebuje.
                            </p>
                            <p>
                                Každý klient je jiný. Někdo přichází pravidelně
                                pro chvíli péče a relaxace, jiný řeší ztvrdlou
                                či suchou kůži, namáhaná chodidla nebo potřebuje
                                své nohy dát jednoduše zase do pořádku. A právě
                                v tom vám díky svým dlouholetým zkušenostem ráda
                                pomohu.
                            </p>
                        </div>

                        <SignatureKatka className="clear-right mt-4 ml-auto block w-32 -rotate-3 text-primary max-md:hidden" />
                    </div>

                    <div className="reveal clear-right mt-8">
                        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
                            Zakládám si na
                        </p>
                        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                            {PRINCIPLES.map((principle) => (
                                <li
                                    key={principle}
                                    className="flex items-start gap-2 text-sm text-pretty text-card-foreground/90"
                                >
                                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                                    {principle}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>
        </CzechText>
    );
}
