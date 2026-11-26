//-----------------------------------------------------------------------
// Forslagets rene tekster på *Nyt scenarie* (runde 17, del G, trin 6): parrets forskelle felt for felt (tabellen under
// *Grundlag og antagelser*) og de samme forskelle i driftens ord (*Som i dag* og *Ændret*).
//-----------------------------------------------------------------------

import { visVaerdi } from "@/lib/data/vaerdi";
import type { Modelkoersel } from "@/lib/modelspejl";
import { stiEtiket } from "./hjaelp";
import { erTil, type Blade, type Forslag } from "./logik";
import { læsVarmelast, varmelastTekst, type TidsserieInfo, type Varmelastvalg } from "./varmelast";

/**
 * Hvad er forskelligt — værkets værdi, referencens og scenariets. `refAendret`: afviger referencen fra værket? Sat, hvor
 * kolonnernes tekst ikke kan sammenlignes ("Uden" mod "Uden (modelrepoet)", "værkets" mod metodens navn) — ellers
 * sammenlignes teksten (runde 17, E4: referencens "Uden" stod markeret som ændret, selv om den var værkets værdi).
 */
export type Parrække = { hvad: string; vaerk: string; ref: string; scen: string; refAendret?: boolean };

export function parRaekker(par: { reference: Forslag; scenarie: Forslag }, blade: Blade, serier: readonly TidsserieInfo[], mk: Modelkoersel | undefined, standardVarmelast: Varmelastvalg): Parrække[] {
    type Række = Parrække;
    const rækker: Række[] = [];
    const bal = (b: boolean) => (b ? "Med" : "Uden");
    // "Værket"-kolonnen er standarden: modelrepoets kørsel af casen, ellers appens egen antagelse (uden).
    rækker.push({ hvad: "Balancemarked", vaerk: mk ? `${bal(mk.med_balancering)} (modelrepoet)` : "Uden (egen antagelse)", ref: bal(par.reference.felter.med_balancering), scen: bal(par.scenarie.felter.med_balancering),
        refAendret: par.reference.felter.med_balancering !== (mk?.med_balancering ?? false) });
    if (par.reference.felter.balancing_method || par.scenarie.felter.balancing_method) {
        rækker.push({ hvad: "Indtægtsmetode", vaerk: visVaerdi(blade.get("balancing.method")), ref: par.reference.felter.balancing_method ?? "værkets", scen: par.scenarie.felter.balancing_method ?? "værkets",
            refAendret: !!par.reference.felter.balancing_method && par.reference.felter.balancing_method !== visVaerdi(blade.get("balancing.method")) });
    }
    const vl = (f: Forslag) => varmelastTekst(læsVarmelast(f.aendringer, f.felter.heat_csv, serier), serier);
    const vVl = varmelastTekst(standardVarmelast, serier);
    if (vl(par.reference) !== vVl || vl(par.scenarie) !== vVl) rækker.push({ hvad: "Varmelast", vaerk: vVl, ref: vl(par.reference), scen: vl(par.scenarie) });
    if (par.scenarie.felter.ekstra_flag || par.reference.felter.ekstra_flag) {
        rækker.push({ hvad: "Ekstra flag", vaerk: "–", ref: par.reference.felter.ekstra_flag ?? "–", scen: par.scenarie.felter.ekstra_flag ?? "–" });
    }
    const stier = new Map<string, Række>();
    const vis = (a: Forslag["aendringer"][number]) => (a.type === "set" ? visVaerdi(a.vaerdi_json) : a.type === "enable" ? "Til" : "Fra");
    const nøgle = (a: Forslag["aendringer"][number]) => (a.type === "set" ? a.sti : a.sti);
    for (const [side, f] of [["ref", par.reference], ["scen", par.scenarie]] as const) {
        for (const a of f.aendringer) {
            if (a.sti.startsWith("_tidsserie.")) continue;   // står i rækken "Varmelast"
            const k = nøgle(a);
            const enabled = a.type === "set" ? undefined : erTil(a.sti, blade) ? "true" : "false";
            const r = stier.get(k) ?? {
                hvad: a.type === "set" ? stiEtiket(a.sti) : `${a.sti} i drift`,
                vaerk: a.type === "set" ? visVaerdi(blade.get(a.sti)) : enabled === "true" ? "Til" : "Fra",
                ref: "", scen: "",
            };
            r[side] = vis(a);
            stier.set(k, r);
        }
    }
    for (const r of stier.values()) { r.ref ||= r.vaerk; r.scen ||= r.vaerk; rækker.push(r); }
    return rækker;
}

/**
 * "Som i dag" og "Ændret" i driftens ord (del G, trin 6; fund 5): af de samme rækker som tabellen under *Grundlag og
 * antagelser*. Før stod tabellens `tank_lav i drift · Fra` som det eneste svar på, hvad der ændres.
 */
export function somIdagOgÆndret(rækker: readonly Parrække[]): { somIdag: string; ændret: string } {
    const ord = (r: Parrække, v: string): { navn?: string; tekst: string } => {
        const m = /^(.+) i drift$/.exec(r.hvad);
        if (m) return { navn: m[1], tekst: v === "Fra" ? "slået fra" : "slået til" };
        if (r.hvad === "Balancemarked") return { tekst: v === "Med" ? "med balancemarked" : "uden balancemarked" };
        return { tekst: `${r.hvad.charAt(0).toLowerCase()}${r.hvad.slice(1)}: ${v}` };
    };
    // Enheder og lagre med samme ændring samles: "tank_lav og tank_hoej slået fra".
    const saml = (xs: { navn?: string; tekst: string }[]) => {
        const ud: string[] = [];
        for (const tekst of [...new Set(xs.map((x) => x.tekst))]) {
            const navne = xs.filter((x) => x.tekst === tekst && x.navn).map((x) => x.navn!);
            if (navne.length) ud.push(`${navne.length > 1 ? `${navne.slice(0, -1).join(", ")} og ${navne.at(-1)}` : navne[0]} ${tekst}`);
            if (xs.some((x) => x.tekst === tekst && !x.navn)) ud.push(tekst);
        }
        return ud.join("; ");
    };
    const ref = rækker.filter((r) => r.refAendret ?? (r.vaerk !== "–" && r.ref !== r.vaerk));
    const scen = rækker.filter((r) => r.scen !== r.ref);
    return {
        somIdag: ref.length ? `Værket, men ${saml(ref.map((r) => ord(r, r.ref)))}` : "Værket, som det står",
        ændret: scen.length ? saml(scen.map((r) => ord(r, r.scen))) : "Intet — samme som referencen",
    };
}
