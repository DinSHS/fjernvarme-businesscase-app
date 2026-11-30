//-----------------------------------------------------------------------
// Visningen af kvitteringer: Sonner (MIT). Hentes af Kvitteringer.tsx første gang, der er noget at vise.
// Sonner giver området aria-live="polite", så en skærmlæser læser kvitteringen op, og respekterer selv
// prefers-reduced-motion. Udseendet følger temaet (.fjv-kvittering i layout.css): teksten på en mørk flade i lys
// modus og omvendt — tekst mod baggrund, som kontrastscriptet måler.
//
// Højst tre ad gangen (runde 17, review): Sonner viser kun de tre nyeste, så når hele køen blev tømt ind i den (fx fire
// hurtige kopieringer, mens visningen blev hentet), stod de ældste skjult med opacitet nul — stadig fokusstop — og udløb
// uden at være set. Her venter resten, til en vist kvittering er væk (udløbet, lukket eller dens handling brugt), og
// vises i den rækkefølge, de kom.
//
// Foldet ud (runde 17, del E, Codex P2.5): Sonners standard er en sammenfoldet stak, hvor kun den forreste har synlig
// tekst — målt med seks kvitteringer: opacitet 0 for to af de tre viste, mens deres udløbstid løb. Med `expand` står de
// viste under hinanden med teksten synlig hele tiden; tiden løber stadig (kun mus og fokus holder den).
//-----------------------------------------------------------------------

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Toaster, toast } from "sonner";
import { abonnerKvitteringer, antalSendt, tagKvitteringer, type Kvittering } from "@/lib/kvittering";
import { useTema } from "@/styles/tema";

/** Så mange viser Sonner ad gangen (dens standard, sat udtrykkeligt nedenfor). */
const SAMTIDIGE = 3;

interface Koe { venter: Kvittering[]; vist: number }

/** Send ventende kvitteringer til Sonner, så længe der er plads. Kaldes igen, hver gang en vist kvittering er væk. */
function visNaeste(koe: Koe): void {
    while (koe.vist < SAMTIDIGE && koe.venter.length) {
        const k = koe.venter.shift()!;
        koe.vist++;
        // Én gang pr. kvittering, hvad end den forsvinder af.
        let vaek = false;
        const plads = () => { if (vaek) return; vaek = true; koe.vist--; visNaeste(koe); };
        // En stille kvittering står i Sonners liveområde som alle andre, men dens tekst er skjult for skærmlæsere: den
        // faste tekst i kortet har allerede sagt det.
        // Den må da heller ikke være et tabstop: Sonner giver hver kvittering tabindex 0, og uden læsbar tekst var det
        // et fokusstop uden navn (del E, Codex P3.5; Chromes tilgængelighedstræ: »listitem« uden navn). Sonner har ingen
        // indstilling for det, så attributten sættes på dens <li>, når teksten monteres; React rører den ikke igen, for
        // Sonners egen tabIndex-prop ændrer sig aldrig. En handlingsknap i kvitteringen er stadig sit eget tabstop.
        const udAfTabraekken = (e: HTMLElement | null) => { e?.closest("[data-sonner-toast]")?.setAttribute("tabindex", "-1"); };
        const tekst = (t: string | undefined) => (t && k.stille ? <span aria-hidden="true" ref={udAfTabraekken}>{t}</span> : t);
        toast(tekst(k.titel), {
            description: tekst(k.tekst), onDismiss: plads, onAutoClose: plads,
            // Sonner 2.0.8 lukker kvitteringen efter handlingen uden at kalde onDismiss (læst i dens kilde: handlingsknappen
            // kalder deleteToast() direkte): giv pladsen fri her, ellers ville køen stå stille efter tre brugte handlinger.
            action: k.handling ? { label: k.handling.navn, onClick: () => { k.handling!.klik(); plads(); } } : undefined,
        });
    }
}

export default function KvitteringsVisning() {
    const sendt = useSyncExternalStore(abonnerKvitteringer, antalSendt, () => 0);
    const { modus } = useTema();
    const koe = useRef<Koe>({ venter: [], vist: 0 });

    useEffect(() => {
        koe.current.venter.push(...tagKvitteringer());
        visNaeste(koe.current);
    }, [sendt]);

    return (
        <Toaster theme={modus === "moerk" ? "dark" : "light"} position="bottom-right" containerAriaLabel="Kvitteringer" duration={5000}
            visibleToasts={SAMTIDIGE} expand toastOptions={{ className: "fjv-kvittering" }} />
    );
}
