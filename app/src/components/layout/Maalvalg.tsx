//-----------------------------------------------------------------------
// Sammensætningens målvalg (runde 11): MWh · % af total ved kortets titel,
// samme segmenterede knap som farvevalget. Logikken står i src/lib/energimaal.ts.
//-----------------------------------------------------------------------

import { useSyncExternalStore } from "react";
import { abonnerMaal, laesMaal, MAAL, saetMaal, STANDARD_MAAL, type Maal } from "@/lib/energimaal";
import { Segment } from "./Segment";

/** Brugerens mål for sammensætningen; fælles for alle sammensætninger på alle sider. */
export function useMaal(): Maal {
    return useSyncExternalStore(abonnerMaal, laesMaal, () => STANDARD_MAAL);
}

const ETIKET: Record<Maal, string> = { mwh: "MWh", andel: "% af total" };
const FORKLARING: Record<Maal, string> = {
    mwh: "Produktionen i energi (MWh, eller GWh når tallene bliver store)",
    andel: "Hver søjle = 100 %: enhedens andel af søjlens samlede produktion",
};

export function MaalValg() {
    const m = useMaal();
    return (
        <Segment navn="Mål i sammensætningen" data={{ "data-maal": m }} valgt={m} onVælg={saetMaal}
            valg={MAAL.map((x) => ({ v: x, navn: ETIKET[x], title: FORKLARING[x] }))} />
    );
}
