// Runde 17, del C, trin 3: designsproget som tema. Ejeren valgte retning 1's opbygning med retning 3's designsprog —
// og brugerne skal senere kunne vælge det stramme udtryk i stedet. Derfor er radius, skygge og flader TEMA-tokens:
// to offentlige temaer, "Arbejdsbord" (blødt, ny standard) og "Kontrolrum" (stramt), deler samme komponenter.
// Tætheden (kontrolhøjde, rækkehøjde, luft) står i layout.css og følger ikke temaet.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { kontrast } from "./farve";
import { BASISTEMA, cssErklaeringer, loes, maal, mangler, validerFil, type Tema, type TemaFil } from "./tema-kerne";

const filer = import.meta.glob<TemaFil>("./temaer/*.json", { eager: true, import: "default" });
const basis = loes(Object.values(filer).find((f) => f.id === BASISTEMA)!, undefined);
const offentlige: Tema[] = Object.values(filer).map((f) => (f.id === BASISTEMA ? basis : loes(f, basis)));
const tema = (id: string) => offentlige.find((t) => t.id === id);
const erkl = (t: Tema, m: "lys" | "moerk") => new Map(cssErklaeringer(t, m).map((d) => d.split(/:\s(.+)/).slice(0, 2) as [string, string]));
const layout = readFileSync(resolve(__dirname, "layout.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regel = (vaelger: RegExp) => [...layout.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => vaelger.test(m[1].trim())).map((m) => m[2]).join(" ");

describe("temaformatet bærer form: radius for segmenter og mærker, skygge for det valgte", () => {
    const gyldig = { id: "eget", navn: "Eget", beskrivelse: "x" };
    it("accepterer radius_segment og radius_maerke (0–999 px: 999 = pilleform)", () => {
        expect(validerFil({ ...gyldig, form: { radius_kort: 12, radius_felt: 8, radius_segment: 999, radius_maerke: 999 } })).toEqual([]);
        expect(validerFil({ ...gyldig, form: { radius_segment: 3, radius_maerke: 2 } })).toEqual([]);
    });
    it("afviser en radius, der ikke er et tal i intervallet", () => {
        expect(validerFil({ ...gyldig, form: { radius_segment: -1 } }).join(" ")).toMatch(/form\.radius_segment/);
        expect(validerFil({ ...gyldig, form: { radius_maerke: "rund" } }).join(" ")).toMatch(/form\.radius_maerke/);
        // Kort og felter er stadig 0–24: et kort med 999 px radius er en fejl, ikke en pille.
        expect(validerFil({ ...gyldig, form: { radius_kort: 999 } }).join(" ")).toMatch(/form\.radius_kort/);
    });
    it("accepterer skygge_valgt pr. modus som en box-shadow og afviser alt, der ikke er det", () => {
        expect(validerFil({ ...gyldig, lys: { skygge_valgt: "0 1px 2px rgba(16, 24, 40, 0.14)" }, moerk: { skygge_valgt: "none" } })).toEqual([]);
        expect(validerFil({ ...gyldig, lys: { skygge_valgt: "0 0 4px red; } body { display: none" } }).join(" ")).toMatch(/lys\.skygge_valgt/);
    });

    it("skriver formens tokens som CSS-variabler — kun når temaet sætter dem", () => {
        const t = loes({ id: "eget", navn: "Eget", beskrivelse: "x", form: { radius_segment: 999, radius_maerke: 2 }, lys: { skygge_valgt: "0 1px 2px rgba(16, 24, 40, 0.14)" } }, basis);
        const lys = erkl(t, "lys"), moerk = erkl(t, "moerk");
        expect(lys.get("--r-segment")).toBe("999px");
        expect(lys.get("--r-maerke")).toBe("2px");
        expect(lys.get("--fjv-skygge-valgt")).toBe("0 1px 2px rgba(16, 24, 40, 0.14)");
        // Mørk modus har ingen egen: stilarkets standard (en ring i feltkantens farve) gælder.
        expect(moerk.has("--fjv-skygge-valgt")).toBe(false);
        expect(erkl(basis, "lys").has("--r-segment")).toBe(false);
    });

    it("giver kortet en kant, når det ingen skygge har — og omvendt (afledt, ikke et felt i filen)", () => {
        // Et hævet kort (skygge) med en kant oveni er to afgrænsninger; et fladt kort uden kant flyder ud i baggrunden.
        expect(erkl(basis, "lys").get("--fjv-kort-kant")).toBe(basis.lys.streg);
        const haevet = loes({ id: "eget", navn: "Eget", beskrivelse: "x", lys: { skygge_kort: "0 1px 2px rgba(0, 0, 0, 0.1)" } }, basis);
        expect(erkl(haevet, "lys").get("--fjv-kort-kant")).toBe("transparent");
        expect(erkl(haevet, "moerk").get("--fjv-kort-kant")).toBe(basis.moerk.streg);
    });
});

describe("stilarket læser formen fra temaet", () => {
    it("kortets kant, segmentets og mærkets radius og det valgtes skygge er variabler", () => {
        expect(regel(/^\.fjv-kort$/)).toMatch(/border:\s*1px solid var\(--fjv-kort-kant\)/);
        expect(regel(/^\.fjv-segment$/)).toMatch(/border-radius:\s*var\(--r-segment\)/);
        expect(regel(/^\.fjv-maerke$/)).toMatch(/border-radius:\s*var\(--r-maerke\)/);
        // Runde 17, review: skyggen er et TILLÆG til ringen (r17_segment.spec.ts), ikke en erstatning for den.
        expect(regel(/^\.fjv-segment button\[aria-pressed="true"\]$/)).toMatch(/box-shadow:\s*0 0 0 1px var\(--fjv-segment-ring\), var\(--fjv-skygge-valgt,/);
    });
    it("har standarder, så de eksisterende temaer ser ud som før", () => {
        // Segmentet fulgte feltets radius, og mærker var piller; det gælder stadig for et tema uden de nye felter.
        expect(layout).toMatch(/--r-segment:\s*var\(--r-felt\)/);
        expect(layout).toMatch(/--r-maerke:\s*999px/);
    });
});

describe("to offentlige temaer med samme opbygning: Arbejdsbord (blødt) og Kontrolrum (stramt)", () => {
    const a = tema("arbejdsbord"), k = tema("kontrolrum");
    it("findes, er gyldige og komplette", () => {
        expect(a, "arbejdsbord.json").toBeDefined();
        expect(k, "kontrolrum.json").toBeDefined();
        for (const t of [a!, k!]) { expect(mangler(t)).toEqual([]); expect(t.uofficielt).toBe(false); }
    });
    it("holder alle kontrast- og farveblindhedskrav i begge modi", () => {
        for (const t of [a!, k!]) expect(maal(t).filter((f) => f.niveau === "brud")).toEqual([]);
    });
    it("Arbejdsbord er den offentlige udgaves standard", () => {
        const hoejest = [...offentlige].sort((x, y) => y.standard - x.standard)[0];
        expect(hoejest.id).toBe("arbejdsbord");
        // Nordisk er stadig basistemaet, som de andre arver fra, og kan stadig vælges.
        expect(tema("nordisk")).toBeDefined();
    });
    it("Arbejdsbord: bløde flader — 12/8 px radius, pilleformede segmenter, skygge i lys og kant i mørk, navy primær", () => {
        expect(a!.form).toMatchObject({ radius_kort: 12, radius_felt: 8, radius_segment: 999 });
        expect(a!.lys.skygge_kort).not.toBe("none");
        expect(erkl(a!, "lys").get("--fjv-kort-kant")).toBe("transparent");
        // Mørk: en 1 px ring i stregfarven i stedet for en skygge, som ikke ses på en mørk baggrund.
        expect(a!.moerk.skygge_kort).toBe(`0 0 0 1px ${a!.moerk.streg}`);
        expect(a!.lys.primaer).toBe("#1d4f7c");
    });
    it("Kontrolrum: stramt — 4/3 px radius, ingen skygger, kanter, blæk som primær", () => {
        expect(k!.form).toMatchObject({ radius_kort: 4, radius_felt: 3, radius_segment: 3, radius_maerke: 2 });
        expect(k!.lys.skygge_kort).toBe("none");
        expect(k!.moerk.skygge_kort).toBe("none");
        expect(erkl(k!, "lys").get("--fjv-kort-kant")).toBe(k!.lys.streg);
        // Blæk: primærknappen er næsten sort på lyst og næsten hvid på mørkt.
        expect(kontrast(k!.lys.primaer, "#000000")).toBeLessThan(1.3);
        expect(kontrast(k!.moerk.primaer, "#ffffff")).toBeLessThan(1.3);
    });
    it("rører ikke IBCS-notationens farver: de arves uændret fra Nordisk", () => {
        const NOTATION = ["ac", "py", "pl", "delta_pos", "delta_neg", "delta_neutral", "heatmap_op", "heatmap_ned", "heatmap_groen", "heatmap_roed", "heatmap_blaa"] as const;
        for (const t of [a!, k!]) for (const m of ["lys", "moerk"] as const) for (const f of NOTATION) expect(`${t.id}.${m}.${f}: ${t[m][f]}`).toBe(`${t.id}.${m}.${f}: ${basis[m][f]}`);
        for (const t of [a!, k!]) for (const m of ["lys", "moerk"] as const) expect(t[m].serie).toEqual(basis[m].serie);
    });
});
