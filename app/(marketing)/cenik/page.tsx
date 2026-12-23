import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { BOOKING_ENABLED } from "@/lib/booking-enabled";
import { VOUCHERS_ENABLED } from "@/lib/vouchers-enabled";
import { CzechText } from "@/components/czech-text";
import { stagger } from "@/lib/stagger";

export const metadata: Metadata = {
    title: "Ceník",
    description:
        "Ceník pedikúry v Kralovicích – přehled služeb a jejich délky. Objednejte se online během chvilky.",
    alternates: { canonical: "/cenik" },
};

export default async function CenikPage() {
    const services = await prisma.service.findMany({
        where: { active: true },
        orderBy: { durationMinutes: "asc" },
    });

    return (
        <CzechText>
            <section>
                <div className="mx-auto max-w-5xl px-4 pt-12 pb-12 sm:px-6 md:pt-16">
                    <h1
                        className="enter"
                        style={stagger(0)}
                    >
                        Ceník
                    </h1>
                    <p
                        className="enter mt-4 text-base leading-relaxed text-balance text-muted-foreground"
                        style={stagger(1)}
                    >
                        Díky svým zkušenostem dokážu péči přizpůsobit
                        individuálním potřebám vašich nohou.
                    </p>

                    <ul className="mt-10 divide-y divide-foreground/15 border-y border-foreground/15">
                        {services.map((service, i) => (
                            <li
                                key={service.id}
                                className="enter grid grid-cols-[1fr_auto] items-center gap-x-4 py-6 max-[359px]:gap-x-2 lg:grid-cols-[16rem_1fr_6rem_auto] lg:gap-x-8 lg:py-7"
                                style={stagger(2 + i)}
                            >
                                <h2 className="text-[1.375rem] leading-tight font-medium max-[359px]:text-xl lg:self-end lg:text-[1.625rem]">
                                    {service.name}
                                </h2>
                                <p className="text-right font-heading text-[1.375rem] leading-tight whitespace-nowrap text-primary lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:text-[1.625rem]">
                                    {service.price} Kč
                                </p>
                                {service.description && (
                                    <p className="col-span-2 mt-2.5 max-w-xl text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground lg:col-span-1 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
                                        {service.description}
                                    </p>
                                )}
                                <p className="mt-2 text-sm text-muted-foreground lg:col-start-1 lg:row-start-2 lg:mt-1.5 lg:self-start">
                                    {service.durationMinutes} minut
                                </p>
                                {BOOKING_ENABLED && (
                                    <Link
                                        href={`/rezervace?services=${service.id}`}
                                        aria-label={`Objednat – ${service.name}`}
                                        className="group/order mt-2 flex min-h-11 items-center gap-1.5 rounded-md text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:rounded-full lg:border lg:border-primary/55 lg:px-4.5 lg:transition-colors lg:hover:border-primary lg:hover:bg-primary lg:hover:text-primary-foreground"
                                    >
                                        Objednat
                                        <ArrowRight className="size-3.5 transition-transform group-hover/order:translate-x-0.5" />
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>

                    {VOUCHERS_ENABLED && (
                        <p
                            className="enter mt-10 text-base text-pretty text-muted-foreground"
                            style={stagger(2 + services.length)}
                        >
                            Hledáte dárek?{" "}
                            <Link
                                href="/darkovy-poukaz"
                                className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:text-primary"
                            >
                                Dárkový poukaz
                                <ArrowRight className="size-3.5" />
                            </Link>{" "}
                            si můžete objednat online.
                        </p>
                    )}
                </div>
            </section>
        </CzechText>
    );
}
