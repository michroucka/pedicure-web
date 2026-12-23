import Image from "next/image";
import Link from "next/link";
import { Banknote, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BOOKING_ENABLED } from "@/lib/booking-enabled";
import { CzechText } from "@/components/czech-text";
import { stagger } from "@/lib/stagger";
import { BUSINESS_INFO } from "@/lib/business-info";

// null when no service is active - the price is then left out.
export function HeroSection({ fromPrice }: { fromPrice: number | null }) {
    return (
        <CzechText>
            <section className="flex flex-col overflow-hidden md:min-h-[min(calc(100svh-5rem),56rem)] md:justify-center">
                <div className="mx-auto grid w-full max-w-5xl items-center px-4 pt-13 pb-14 sm:px-6 md:grid-cols-2 md:gap-10 md:pt-8 md:pb-20">
                    <div>
                        <p
                            className="enter mb-4 text-xs tracking-[0.16em] text-muted-foreground uppercase md:text-sm"
                            style={stagger(0)}
                        >
                            Pedikúra {BUSINESS_INFO.address.city}
                        </p>
                        <h1
                            className="enter text-pretty italic max-md:text-[clamp(2.25rem,11.8vw,2.875rem)] max-md:leading-[1.08] md:text-5xl lg:text-6xl"
                            style={stagger(0)}
                        >
                            Vaše nohy vás nosí celý život.
                        </h1>
                        <p
                            className="enter mt-5 max-w-prose text-lg text-pretty text-muted-foreground md:mt-6"
                            style={stagger(1)}
                        >
                            Každý den, na každém kroku. A právě proto si
                            zaslouží kvalitní a profesionální péči – už 20 let.
                        </p>
                        <ul
                            className="enter mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-muted-foreground"
                            style={stagger(2)}
                        >
                            {fromPrice !== null && (
                                <li className="flex items-center gap-1.5">
                                    <Banknote className="size-4 shrink-0 text-primary" />
                                    od {fromPrice} Kč
                                </li>
                            )}
                            <li>
                                <a
                                    href={`tel:${BUSINESS_INFO.phone}`}
                                    className="flex min-h-11 items-center gap-1.5 whitespace-nowrap underline-offset-4 transition-colors hover:text-foreground hover:underline"
                                >
                                    <Phone className="size-4 shrink-0 text-primary" />
                                    {BUSINESS_INFO.phoneDisplay}
                                </a>
                            </li>
                        </ul>
                        <div
                            className="enter mt-5 flex flex-wrap gap-3 md:mt-6"
                            style={stagger(3)}
                        >
                            {BOOKING_ENABLED && (
                                <Button
                                    asChild
                                    size="lg"
                                >
                                    <Link href="/rezervace">Objednat se</Link>
                                </Button>
                            )}
                            <Button
                                asChild
                                variant="outline"
                                size="lg"
                            >
                                <Link href="/cenik">Prohlédnout ceník</Link>
                            </Button>
                        </div>
                    </div>

                    <div
                        className="enter-scale relative aspect-4/5 overflow-hidden rounded-[62%_38%_55%_45%/45%_55%_45%_55%] bg-muted max-md:hidden"
                        style={stagger(1)}
                    >
                        <Image
                            src="/portret.jpg"
                            alt="Kateřina Roučková, pedikérka"
                            fill
                            // Hidden on phones, where 1px makes the preload
                            // pick the smallest file.
                            sizes="(min-width: 768px) 40vw, 1px"
                            className="object-cover"
                            priority
                        />
                    </div>
                </div>
            </section>
        </CzechText>
    );
}
