//-----------------------------------------------------------------------
// *Regnet før* på *Nyt scenarie* (runde 17, del G, trin 7; UX-gennemgangens fund 8; leads afgørelse G4).
//
// Et svar vises KUN for et færdigt par, hvor begge sider har præcis det frosne input, siden selv vil fryse:
//   * begge kørsler er færdige (status "faerdig");
//   * referencens frosne input (uden værkets rækker og pins) = det, referencen vil få; scenariets ligeså (`sammeKort`).
//     Browserens forventning er bundet til begge udgavers backend af de fælles vektorer
//     (skema/vektorer/byg_frosset_input.json; r17g_regnet_vektorer.spec.ts);
//   * begge er regnet med de pins (model og df-data), en ny kørsel får fra Motor (`pinsPasser`, som genbruget);
//   * Analysers ene dom over parret siger "direkte sammenlignelig" (koersel-logik.ts › modReference › koerselsDom);
//   * det er det OPRINDELIGE par (del H, P2.3; leads afgørelse H3): scenariets scenarie er oprettet med referencens som
//     reference (analyser/data.ts › parRelation = "ab"). Analysers rollevalg (anbefaling.ts › ordnPar) lader relationen gå
//     forud, så *Se svaret* viser samme retning som forslaget. Før kunne to kørsler fra hver sit par vælges, og Analyser
//     byttede rollerne: forslaget sagde "mere", sammenligningen "billigere".
// Tallet er kørslernes egen differens (objektiv_dkk, scenariet minus referencen; analyser/beregn.ts › difference) — intet
// genberegnes. Værkets revision og det ønskede gab er allerede filtreret af kandidatlisten i NytScenarie.
// Sammenligningen bruger den korte frosne profil (lib/data/frossen-profil.ts): den bærer alle kørslens egne rækker
// (ændringer, periode, pins, tidsserier, gab), som er præcis det, `frosset` holder op mod forventningen.
//-----------------------------------------------------------------------

import type { InputRække } from "@/lib/data/afflad";
import { absolutGab, beløbOrd, loesningTekst, type Difference } from "../analyser/beregn";
import type { Koersel } from "../../../rayfin/data/Koersel";
import type { Scenarie } from "../../../rayfin/data/Scenarie";
import { parRelation } from "../analyser/data";
import { modReference } from "./koersel-logik";
import { frosset, pinsAf, pinsPasser, sammeKort, type Pins } from "./logik";
import { SPOERGSMAAL_VISNING } from "./viden.data";

/**
 * `sikker`: Analysers dom er ENTYDIG (del H, P2.4; leads afgørelse H4) — begge gab kendt (optimal eller med kendt gab), og
 * fortegnet afgjort (det sande Δ-interval rummer ikke nul). Ellers vises intet beløb, men `grund`: før blev en
 * tidsstoppet reference uden kendt gab vist som "6.000 kr. mindre", selv om dens optimum kunne ligge under scenariets.
 */
export type RegnetFør = { ref: Koersel; scen: Koersel; diff: Difference; sikker: boolean; grund?: string };

export function entydighed(ref: Koersel, scen: Koersel, d: Difference): { sikker: boolean; grund?: string } {
    if (d.tolerance === null || d.interval === null) {
        const ukendt = ([["referencen", ref], ["scenariet", scen]] as const).filter(([, k]) => absolutGab(k).kr === null)
            .map(([navn, k]) => `${navn} ${loesningTekst(k.solve_status)}, gabet kendes ikke`);
        return { sikker: false, grund: `solverstatus: ${ukendt.join("; ") || "gabet kendes ikke"}` };
    }
    const [lo, hi] = d.interval;
    if (d.delta === 0 && d.tolerance === 0) return { sikker: true };
    if (d.indenForTolerance || (lo <= 0 && hi >= 0)) return { sikker: false, grund: "forskellen ligger inden for solverens tolerance, så fortegnet er ikke afgjort" };
    return { sikker: true };
}

export function regnetFør(a: {
    kandidater: readonly Koersel[];
    profiler: ReadonlyMap<string, readonly InputRække[]> | undefined;
    forventetRef: ReadonlyMap<string, string> | undefined;
    forventetScen: ReadonlyMap<string, string> | undefined;
    pins: Pins | undefined;
    /** Værkets scenarier (også arkiverede): parrelationen afgør, om de to kørsler er ét par. */
    scenarier: readonly Pick<Scenarie, "id" | "vaerk_id" | "navn" | "reference_scenarie_id" | "beskrivelse">[] | undefined;
}): RegnetFør | undefined {
    const { profiler, forventetRef, forventetScen, pins, scenarier } = a;
    if (!profiler || !forventetRef || !forventetScen || !pins || !scenarier) return undefined;
    // Det nyeste færdige først: er spørgsmålet regnet flere gange, er det seneste svaret.
    const færdige = a.kandidater.filter((k) => k.status === "faerdig")
        .sort((x, y) => new Date(y.bestilt ?? 0).getTime() - new Date(x.bestilt ?? 0).getTime());
    const passer = (forventet: ReadonlyMap<string, string>) => færdige.filter((k) => {
        const p = profiler.get(k.id);
        return !!p && p.length > 0 && sammeKort(forventet, frosset(p)) && pinsPasser(pins, pinsAf(p, k));
    });
    const scenarie = (k: Koersel) => scenarier.find((s) => s.id === k.scenarie_id);
    const refs = passer(forventetRef);
    // Alle kombinationer af det oprindelige par, nyeste scenarie og nyeste reference først (del H, P3.1): afvises den nyeste
    // af Analysers dom (fx en nyere kørsel uden kendt ønsket gab), prøves den næste. Et entydigt svar går forud for et
    // usikkert; findes kun usikre, vises det nyeste af dem.
    let usikker: RegnetFør | undefined;
    for (const s of passer(forventetScen)) {
        for (const r of refs) {
            if (r.id === s.id || parRelation(scenarie(r), scenarie(s)) !== "ab") continue;
            const m = modReference(r, s, { reference: profiler.get(r.id), k: profiler.get(s.id) });
            if (!m.diff) continue;
            const svar = { ref: r, scen: s, diff: m.diff, ...entydighed(r, s, m.diff) };
            if (svar.sikker) return svar;
            usikker ??= svar;
        }
    }
    return usikker;
}

/**
 * Svaret i SPØRGSMÅLETS retning (del H, H9; brugerens ønske fra runde 16): "Tanken sparer 23.516 kr." i stedet for "Ændret
 * koster 23.516 kr. mere end som i dag". Skabelonen pr. spørgsmål står i viden/spoergsmaal_visning.json (egen antagelse);
 * fortegnet er kørslernes egen differens (Δ = scenarie − reference). Uden skabelon, uden knap eller ved Δ = 0: den
 * neutrale tekst. Bruges også af Analysers sammenligning, når knappen kendes.
 */
export function svarTekst(d: Difference, knapId?: string | null): string {
    const beløb = beløbOrd(d.delta);
    const s = knapId ? SPOERGSMAAL_VISNING.svar[knapId] : undefined;
    const kerne = d.retning === "ens" ? "Ændret koster det samme som i dag"
        : s ? (d.retning === "dyrere" ? s.positiv : s.negativ).replace("{beløb}", beløb)
            : d.retning === "dyrere" ? `Ændret koster ${beløb} mere end som i dag` : `Ændret koster ${beløb} mindre end som i dag`;
    return d.indenForTolerance ? `${kerne} — inden for solverens tolerance, så forskellen kan ikke skelnes fra nul` : kerne;
}
