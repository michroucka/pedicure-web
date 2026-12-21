import Image from "next/image";
import Link from "next/link";
import { Banknote, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BOOKING_ENABLED } from "@/lib/booking-enabled";
import { SectionWave } from "@/components/marketing/section-wave";
import { CzechText } from "@/components/czech-text";
import { stagger } from "@/lib/stagger";
import { BUSINESS_INFO } from "@/lib/business-info";

// null when no service is active - the price is then left out.
export function HeroSection({ fromPrice }: { fromPrice: number | null }) {
    return (
        <CzechText>
            <section className="relative flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden md:min-h-[min(calc(100svh-5rem),56rem)] md:justify-center">
                <div className="mx-auto grid w-full max-w-5xl items-center px-4 pb-16 sm:px-6 md:grid-cols-2 md:gap-10 md:pt-8 md:pb-20 max-md:landscape:gap-4">
                    {/* On phones the heading overlaps the faded bottom of the
                        photo, so more of the text fits on the first screen. */}
                    <div className="relative z-1 -mt-28 md:mt-0 landscape:mt-0">
                        <h1
                            className="enter text-pretty italic md:text-5xl lg:text-6xl"
                            style={stagger(0)}
                        >
                            Vaše nohy vás nosí celý život.
                        </h1>
                        <p
                            className="enter mt-4 max-w-prose text-lg text-pretty text-muted-foreground"
                            style={stagger(1)}
                        >
                            Každý den, na každém kroku. A právě proto si
                            zaslouží kvalitní a profesionální péči – už 20 let.
                        </p>
                        <ul
                            className="enter mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-muted-foreground"
                            style={stagger(2)}
                        >
                            <li className="flex items-center gap-1.5">
                                <MapPin className="size-4 shrink-0 text-primary" />
                                {BUSINESS_INFO.address.city}
                            </li>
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
                            className="enter mt-4 flex flex-wrap gap-3 md:mt-6"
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
                        className="enter-scale relative order-first -mx-4 aspect-5/6 max-h-[80svh] w-screen overflow-hidden bg-muted sm:-mx-6 md:order-none md:mx-0 md:max-h-none md:w-auto md:rounded-2xl"
                        style={stagger(1)}
                    >
                        <Image
                            src="/portret.jpg"
                            alt="Kateřina Roučková, pedikérka"
                            fill
                            sizes="(min-width: 768px) 40vw, 100vw"
                            className="object-cover object-bottom max-md:landscape:object-[50%_20%]"
                            priority
                        />
                        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-background from-20% via-background/90 via-45% to-transparent md:hidden landscape:hidden" />
                    </div>
                </div>

                <SectionWave
                    variant="a"
                    className="fill-card"
                />
            </section>
        </CzechText>
    );
}
