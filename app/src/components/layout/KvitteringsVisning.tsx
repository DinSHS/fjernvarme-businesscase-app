//-----------------------------------------------------------------------
// Visningen af kvitteringer: Sonner (MIT). Hentes af Kvitteringer.tsx første gang, der er noget at vise.
// Sonner giver området aria-live="polite", så en skærmlæser læser kvitteringen op, og respekterer selv
// prefers-reduced-motion. Udseendet følger temaet (.fjv-kvittering i layout.css): teksten på en mørk flade i lys
// modus og omvendt — tekst mod baggrund, som kontrastscriptet måler.
//-----------------------------------------------------------------------

import { useEffect, useSyncExternalStore } from "react";
import { Toaster, toast } from "sonner";
import { abonnerKvitteringer, antalSendt, tagKvitteringer } from "@/lib/kvittering";
import { useTema } from "@/styles/tema";

export default function KvitteringsVisning() {
    const sendt = useSyncExternalStore(abonnerKvitteringer, antalSendt, () => 0);
    const { modus } = useTema();
    useEffect(() => {
        for (const k of tagKvitteringer()) {
            toast(k.titel, { description: k.tekst, action: k.handling ? { label: k.handling.navn, onClick: k.handling.klik } : undefined });
        }
    }, [sendt]);
    return (
        <Toaster theme={modus === "moerk" ? "dark" : "light"} position="bottom-right" containerAriaLabel="Kvitteringer" duration={5000}
            toastOptions={{ className: "fjv-kvittering" }} />
    );
}
