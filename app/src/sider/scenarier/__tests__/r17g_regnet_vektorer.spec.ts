// Runde 17, del G, trin 7 (leads afgørelse G4): *Regnet før* finder et par ved at holde kørslernes frosne input op mod det
// input, siden selv vil fryse (forventetFrosset). Det er kun sikkert, hvis browserens forventning er præcis det, BEGGE
// udgavers backend fryser. Den binding står i de fælles vektorer skema/vektorer/byg_frosset_input.json: genereret af
// Fabric-udgavens bygFrossetInput (TypeScript) og prøvet mod den lokale udgaves Python-port
// (community/fjernvarme_app/logik/tests/test_vektorer.py). Her prøves browserens forventning mod hvert tilfælde med et
// frosset input: samme kort (uden værkets rækker og pins), ellers kan *Regnet før* hverken finde eller afvise et par.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { forventetFrosset, frosset, sammeKort, type Scenariefelter, type Ændring } from "../logik";
import type { TidsserieInfo } from "../varmelast";

type Vektor = {
    navn: string;
    input: {
        params: { sti: string; vaerdi_json: string }[];
        aendringer: { type: Ændring["type"]; sti: string; vaerdi_json: string | null; raekkefoelge: number | null }[];
        scenarie: Partial<Scenariefelter>;
        tidsserier?: (Omit<TidsserieInfo, "status"> & { sti: string; oploesning: string; start: string; slut: string })[];
    };
    ud: { rækker?: { kilde: string; sti: string; vaerdi_json: string }[] };
};
const FIL = resolve(__dirname, "../../../../../skema/vektorer/byg_frosset_input.json");
const vektorer = (JSON.parse(readFileSync(FIL, "utf8")) as { tilfaelde: Vektor[] }).tilfaelde.filter((t) => t.ud?.rækker);

const TOM: Scenariefelter = {
    periode_start: null, periode_slut: null, med_balancering: false, balancing_method: null,
    mip_rel_gap: null, mip_abs_gap: null, tidsgraense_s: null, ekstra_flag: null, heat_csv: null,
};

describe("browserens forventede frysning = de fælles vektorer for begge udgavers backend", () => {
    it("vektorfilen har tilfælde med et frosset input", () => {
        expect(vektorer.length).toBeGreaterThan(40);
    });
    it.each(vektorer.map((v) => [v.navn, v] as const))("%s", (_navn, v) => {
        const blade = new Map(v.input.params.map((p) => [p.sti, p.vaerdi_json]));
        // Ændringerne i den rækkefølge, backenden anvender dem (raekkefoelge; null = 0, stabil sortering).
        const ændringer: Ændring[] = [...v.input.aendringer].map((a, i) => ({ a, i }))
            .sort((x, y) => (x.a.raekkefoelge ?? 0) - (y.a.raekkefoelge ?? 0) || x.i - y.i)
            .map(({ a }) => ({ type: a.type, sti: a.sti, vaerdi_json: a.vaerdi_json }));
        const serier: TidsserieInfo[] = (v.input.tidsserier ?? []).map((s) => ({ ...s, status: "gyldig" }));
        const klient = forventetFrosset(ændringer, { ...TOM, ...v.input.scenarie }, blade, serier);
        const backend = frosset(v.ud.rækker!);
        expect([...klient.entries()].sort()).toEqual([...backend.entries()].sort());
        expect(sammeKort(klient, backend)).toBe(true);
    });
});
