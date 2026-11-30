//-----------------------------------------------------------------------
// Kvitteringernes plads i skallen. Tegner INTET og henter intet, før den første kvittering er sendt; så hentes
// visningen (Sonner) som sin egen fil. Skallen betaler derfor ikke for biblioteket ved start (målt: 0 kB i startfilen).
//
// Kan visningen ikke hentes (runde 17, review: en 404 på filen væltede hele appen), tager den kun sig selv med
// (DovenGraense): kvitteringen er et supplement, den faste tekst i kortet er der stadig. De ventende kvitteringer
// kasseres (de ville ellers dukke op længe efter), og næste kvittering prøver importen igen med en ny dovne komponent —
// React gemmer en afvist import, så den gamle kan ikke bruges.
//-----------------------------------------------------------------------

import { lazy, Suspense, useState, useSyncExternalStore } from "react";
import { abonnerKvitteringer, antalSendt, tagKvitteringer } from "@/lib/kvittering";
import { DovenGraense } from "./DovenGraense";

const hentVisning = () => import("./KvitteringsVisning");

export function Kvitteringer() {
    const sendt = useSyncExternalStore(abonnerKvitteringer, antalSendt, () => 0);
    const [Visning, setVisning] = useState(() => lazy(hentVisning));
    /** Antal sendte, da visningen sidst fejlede: først en NY kvittering giver et nyt forsøg (ingen løkke). */
    const [fejletVed, setFejletVed] = useState(-1);
    // Når den første er sendt, bliver visningen stående (dens liste over viste kvitteringer lever i Sonner).
    if (sendt === 0 || sendt <= fejletVed) return null;
    return (
        <DovenGraense key={fejletVed} vedFejl={() => { tagKvitteringer(); setFejletVed(antalSendt()); setVisning(() => lazy(hentVisning)); }}>
            <Suspense fallback={null}><Visning /></Suspense>
        </DovenGraense>
    );
}
