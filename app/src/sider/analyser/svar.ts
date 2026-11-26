//-----------------------------------------------------------------------
// Svaret i spørgsmålets retning på Analysers sammenligning (runde 17, del H, H9): samme funktion som *Regnet før* på Nyt
// scenarie (scenarier/regnet-foer.ts › svarTekst), med skabelonen fra viden/spoergsmaal_visning.json (egen antagelse).
// Kun når parret stammer fra et spørgsmål (knappen kendes af rollevalget), spørgsmålet har en skabelon, og dommen er
// entydig (begge gab kendt og fortegnet afgjort; H4). Ellers null, og sidens budskab er uændret.
//-----------------------------------------------------------------------

import type { Koersel } from "../../../rayfin/data/Koersel";
import { entydighed, svarTekst } from "../scenarier/regnet-foer";
import { SPOERGSMAAL_VISNING } from "../scenarier/viden.data";
import { difference } from "./beregn";

export function sammenligningsSvar(ref: Koersel, scen: Koersel, knap: string | null): string | null {
    if (!knap || !SPOERGSMAAL_VISNING.svar[knap]) return null;
    const d = difference(ref, scen);
    if (!d || d.retning === "ens" || !entydighed(ref, scen, d).sikker) return null;
    return `${svarTekst(d, knap)} i perioden.`;
}
