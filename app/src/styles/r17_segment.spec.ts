// Runde 17, review (Codex P2): "Det valgte segment har for lav kontrast i Arbejdsbord lys."
// Den valgte tilstand var en hvid flade mod banens #eef1f5 (1,13:1) med en skygge på højst ca. 1,33:1 — og forskellen
// mellem valgt og øvrig tekst var 2,28:1. Intet af det når 3:1 (WCAG 1.4.11: en tilstand skal kunne ses), og
// kontrastscriptet målte ikke segmentets tilstand.
//
// Nu bærer det valgte segment ALTID en ring (temaets skygge er et tillæg, ikke en erstatning). Ringens farve er afledt
// i tema-kerne.ts: feltkanten, mørknet netop så den står ≥ 3:1 mod begge de flader, den står imellem — kortets flade
// (indeni) og banen (udenom). Feltkanten selv rakte ikke mod banen i fem temaer (2,74–2,97:1), og temaernes farver røres
// ikke. Kontrastkravene måler ringen.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { kontrast } from "./farve";
import { KOMPOSITKRAV, afledte, cssErklaeringer, loes, maal, validerFil, type TemaFil } from "./tema-kerne";

const css = readFileSync(resolve(__dirname, "layout.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regel = (vaelger: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");
const fil = (id: string) => JSON.parse(readFileSync(resolve(__dirname, `temaer/${id}.json`), "utf8")) as TemaFil;
const basis = loes(fil("nordisk"), undefined);
const OFFENTLIGE = ["nordisk", "arbejdsbord", "kontrolrum", "papir", "hoej_kontrast", "varme"];

describe("segmentets klikmål på touch", () => {
    // Runde 17, review (Codex P3): på touch er kontrolhøjden 40 px, men segmentets knapper var kontrolhøjden minus 6 px
    // (rammens luft og kant) = 34 px. Måleren talte rammen (40 px) og så intet. Målt med den rettede måler: 21 knapper
    // på 34 px på tre sider (kørselslisten, en kørsel, en sammenligning). På touch er hver knap nu selv 40 px.
    it("hver knap er selv kontrolhøjden på touch (rammen bliver højere)", () => {
        const kilde = readFileSync(resolve(__dirname, "layout.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        const touch = [...kilde.matchAll(/@media \(pointer: coarse\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map((m) => m[1]).join(" ");
        expect(touch).toMatch(/\.fjv-segment button\s*\{\s*height:\s*var\(--l-kontrol-h\)/);
    });
});

describe("segmentets valgte tilstand", () => {
    it("har altid en ring — temaets skygge erstatter den ikke", () => {
        const valgt = regel('.fjv-segment button[aria-pressed="true"]');
        expect(valgt).toMatch(/box-shadow:\s*0 0 0 1px var\(--fjv-segment-ring\)/);
        // Før: var(--fjv-skygge-valgt, 0 0 0 1px var(--fjv-streg-felt)) — ringen fandtes kun i temaer UDEN skygge.
        expect(valgt).not.toMatch(/var\(--fjv-skygge-valgt,\s*0 0 0 1px/);
    });

    it("banen er den hævede flade, og det valgte er kortets flade (det er dem, ringen måles imod)", () => {
        expect(regel(".fjv-segment")).toMatch(/background:\s*var\(--dash-elevated\)/);
        expect(regel('.fjv-segment button[aria-pressed="true"]')).toMatch(/background:\s*var\(--color-card\)/);
    });

    it("ringen er ≥ 3:1 mod både det valgte og banen i alle offentlige temaer, lyst og mørkt", () => {
        for (const id of OFFENTLIGE) {
            const tema = id === "nordisk" ? basis : loes(fil(id), basis);
            for (const m of ["lys", "moerk"] as const) {
                const ring = afledte(tema[m]).segment_ring;
                expect(kontrast(ring, tema[m].flade), `${id}/${m} mod fladen`).toBeGreaterThanOrEqual(3);
                expect(kontrast(ring, tema[m].flade_haevet), `${id}/${m} mod banen`).toBeGreaterThanOrEqual(3);
            }
        }
    });

    it("er feltkanten selv, når den rækker — og mørknes kun, når den ikke gør", () => {
        const a = loes(fil("arbejdsbord"), basis).lys;
        expect(kontrast(a.streg_felt, a.flade_haevet)).toBeGreaterThanOrEqual(3);
        expect(afledte(a).segment_ring).toBe(a.streg_felt.toLowerCase());
        // Nordisk lys: feltkanten står 2,8:1 mod banen, så ringen er en anden (mørkere) farve.
        expect(kontrast(basis.lys.streg_felt, basis.lys.flade_haevet)).toBeLessThan(3);
        expect(afledte(basis.lys).segment_ring).not.toBe(basis.lys.streg_felt.toLowerCase());
    });

    it("skrives som variabel, og kontrastkravene måler den mod begge flader med grafikkravet 3:1", () => {
        expect(cssErklaeringer(basis, "lys").join(";")).toMatch(/--fjv-segment-ring:\s*#[0-9a-f]{6}/);
        const krav = KOMPOSITKRAV.filter(([fg]) => fg === "segment_ring");
        expect(krav.map(([, , bg]) => bg).sort()).toEqual(["flade", "flade_haevet"]);
        for (const k of krav) expect(k[4]).toBe(3);
    });

    it("et tema, hvor ingen blanding kan nå 3:1 mod banen, er et brud i kontrastmålingen", () => {
        // En mellemgrå bane i et lyst tema: intet, der står ≥ 3:1 mod den hvide flade, står også ≥ 3:1 mod banen (teksten: 2,7:1).
        const f = fil("arbejdsbord");
        f.id = "proeve";
        f.lys = { ...f.lys, flade_haevet: "#595e66" };
        expect(validerFil(f)).toEqual([]);
        const fund = maal(loes(f, basis)).filter((x) => x.niveau === "brud" && x.modus === "lys" && /segment_ring på flade_haevet/.test(x.detalje));
        expect(fund.length).toBe(1);
    });
});
