// Runde 17, trin 1: typografisk skala og linjemål. Stilarkene læses som tekst (en ?raw-import af .css er tom under
// vitest), og reglerne nedenfor er dem, DOM-målet (skaermbilleder/maal.mjs --krav) efterprøver i en rigtig browser.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "..");
const layout = readFileSync(resolve(__dirname, "layout.css"), "utf8");

function filer(mappe: string, endelse: RegExp): string[] {
    return readdirSync(mappe).flatMap((n) => {
        const sti = join(mappe, n);
        return statSync(sti).isDirectory() ? filer(sti, endelse) : endelse.test(n) ? [sti] : [];
    });
}

interface Regel { vaelger: string; krop: string; medie: string }
/** Stilarkets regler, også dem inde i @media (kommentarer fjernes først). */
function regler(css: string): Regel[] {
    const ud: Regel[] = [];
    const ren = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const gå = (tekst: string, medie: string) => {
        let i = 0;
        while (i < tekst.length) {
            const åbn = tekst.indexOf("{", i);
            if (åbn < 0) break;
            let dybde = 1, j = åbn + 1;
            for (; j < tekst.length && dybde > 0; j++) dybde += tekst[j] === "{" ? 1 : tekst[j] === "}" ? -1 : 0;
            const vaelger = tekst.slice(i, åbn).trim(), krop = tekst.slice(åbn + 1, j - 1);
            if (/^@(media|supports|layer)/.test(vaelger)) gå(krop, vaelger); else ud.push({ vaelger, krop, medie });
            i = j;
        }
    };
    gå(ren, "");
    return ud;
}
const alleCss = filer(SRC, /\.css$/).map((sti) => ({ sti: relative(SRC, sti).replace(/\\/g, "/"), regler: regler(readFileSync(sti, "utf8")) }));
const layoutRegler = regler(layout);
const regel = (vaelger: RegExp, medie = /^$/) => layoutRegler.filter((r) => vaelger.test(r.vaelger) && medie.test(r.medie));

/** Graf-tokens: tekst i SVG skaleres med grafen og følger IBCS-notationen (app/IBCS.md), som denne runde ikke rører. */
const GRAF_TOKENS = ["--t-akse", "--t-datalabel"];
const MINDSTE = 12;

describe("typografisk skala (E1)", () => {
    const tokens = [...layout.matchAll(/(--t-[a-zæøå-]+):\s*([\d.]+)px/g)].map((m) => [m[1], Number(m[2])] as const).filter(([n]) => !n.endsWith("-lh"));

    it("har ingen skriftstørrelse under 12 px uden for graferne", () => {
        expect(tokens.length).toBeGreaterThan(8);
        // Før: tabel 12,5, tabelhoved og fodnote 11,5, mærke 11 — målt 41–77 % af arbejdssidernes tekst under 12 px.
        expect(tokens.filter(([n, px]) => !GRAF_TOKENS.includes(n) && px < MINDSTE)).toEqual([]);
    });

    it("lader grafernes to tokens stå (IBCS-diagrammerne røres ikke i denne runde)", () => {
        expect(Object.fromEntries(tokens.filter(([n]) => GRAF_TOKENS.includes(n)))).toEqual({ "--t-akse": 11, "--t-datalabel": 11 });
    });

    it("bruger kun grafernes tokens på SVG-tekst (en regel med fill), aldrig på HTML-tekst", () => {
        // .kf-uge (tarifskemaets timetal, HTML) stod i --t-akse = 11 px.
        const html = alleCss.flatMap((f) => f.regler.filter((r) => /font-size:\s*var\(--t-(akse|datalabel)\)/.test(r.krop) && !/\bfill:/.test(r.krop)).map((r) => `${f.sti}: ${r.vaelger}`));
        expect(html).toEqual([]);
    });

    it("har ingen fast skriftstørrelse under 12 px i stilark eller i komponenternes inline-stil", () => {
        const css = alleCss.flatMap((f) => f.regler.filter((r) => [...r.krop.matchAll(/font-size:\s*([\d.]+)px/g)].some((m) => Number(m[1]) < MINDSTE)).map((r) => `${f.sti}: ${r.vaelger}`));
        // src/ibcs/charts er grafernes layoutfunktioner (SVG); alt andet er HTML-tekst. Tests tæller ikke.
        const tsx = filer(SRC, /\.tsx$/).filter((s) => !/\.spec\.tsx$/.test(s) && !/[\\/]ibcs[\\/]charts[\\/]/.test(s)).flatMap((s) =>
            readFileSync(s, "utf8").split(/\r?\n/).flatMap((l, i) => [...l.matchAll(/fontSize:\s*([\d.]+)\b/g)].filter((m) => Number(m[1]) < MINDSTE).map(() => `${relative(SRC, s).replace(/\\/g, "/")}:${i + 1}`)));
        expect([...css, ...tsx]).toEqual([]);
    });

    it("holder tabel og brødtekst på hver sit trin over fodnoten, og budskabet over begge", () => {
        const t = Object.fromEntries(tokens);
        expect(t["--t-fodnote"]).toBe(12);
        expect(t["--t-tabelhoved"]).toBe(12);
        expect(t["--t-mærke"]).toBe(12);
        expect(t["--t-tabel"]).toBeGreaterThan(t["--t-fodnote"]);
        expect(t["--t-brod"]).toBeGreaterThanOrEqual(t["--t-tabel"]);
        expect(t["--t-budskab"]).toBeGreaterThan(t["--t-kort-titel"]);
    });
});

describe("linjemål (K18, I12)", () => {
    it("giver fodnoten en læselinje — uden at afkorte stregen over den", () => {
        // 236 tegn pr. linje i 11,5 px (målt). Stregen over kortets fodnote går fra kant til kant; derfor begrænses linjen
        // med luft i højre side og ikke med max-width på boksen.
        expect(layout).toMatch(/--l-fod-maks:\s*\d+ch/);
        const fod = regel(/^\.fjv-fod\b/).map((r) => r.krop).join(" ");
        expect(fod).toMatch(/padding-inline-end:\s*max\(0px,\s*calc\(100% - var\(--l-fod-maks\)\)\)/);
        expect(regel(/\.fjv-kort > \.fjv-fod/).map((r) => r.krop).join(" ")).not.toMatch(/max-width/);
    });

    it("giver brødtekstens afsnit og lister samme læselinje som budskaberne", () => {
        const brod = layoutRegler.filter((r) => /\.fjv-brod/.test(r.vaelger) && /max-width:\s*var\(--l-tekst-maks\)/.test(r.krop)).map((r) => r.vaelger).join(", ");
        // Kun teksten: .fjv-brod bruges også som ramme om formularer og knapper, som ikke må klemmes.
        expect(brod).toMatch(/p\.fjv-brod/);
        expect(brod).toMatch(/\.fjv-brod > p/);
        expect(brod).toMatch(/\.fjv-brod li/);
    });
});

describe("linjemål i sidernes egne stilark", () => {
    const fil = (navn: string) => alleCss.find((f) => f.sti.endsWith(navn))!.regler;
    it("dokumenternes afsnit og lister følger brødtekstens læselinje", () => {
        // Før: 100ch, målt til ca. 108 tegn pr. linje i 13 px. Trin 1 satte brødtekstens 80ch; trin 10 strammer læsevisningen
        // til sit eget, kortere mål (68ch ≈ 78 tegn i 14 px, r17_trin10.spec.tsx).
        expect(fil("markdown.css").some((r) => /\.fjv-md p/.test(r.vaelger) && /max-width:\s*var\(--l-laese-maks\)/.test(r.krop))).toBe(true);
    });
    it("scenariernes fundliste har en læselinje", () => {
        // Målt: et punkt på 135 tegn pr. linje under Nyt scenarie ("En tank kan skjule en urealistisk antagelse …").
        expect(fil("scenarier.css").some((r) => /^\.fs-fund li$/.test(r.vaelger) && /max-width:\s*var\(--l-tekst-maks\)/.test(r.krop))).toBe(true);
    });
});

describe("tal- og datoceller", () => {
    it("bryder ikke en talcelle over flere linjer", () => {
        expect(regel(/\.fjv-tabel td\.fjv-h/).some((r) => /white-space:\s*nowrap/.test(r.krop))).toBe(true);
    });
    it("har én klasse til celler og tekst, der ikke må deles (datoer, perioder)", () => {
        expect(regel(/^\.fjv-fast\b|,\s*\.fjv-fast\b/).some((r) => /white-space:\s*nowrap/.test(r.krop))).toBe(true);
    });
});

describe("spring til et anker", () => {
    it("lander under den klæbende topbjælke", () => {
        // Målt: efter klik i indholdslisten lå overskriften ved y = 16, topbjælkens bund ved 55 px.
        expect(layout).toMatch(/--l-top-h:\s*\d+px/);
        expect(layout).toMatch(/--l-rulmargen:\s*calc\(var\(--l-top-h\) \+ 16px\)/);
        expect(regel(/:target/).some((r) => /scroll-margin-top:\s*var\(--l-rulmargen\)/.test(r.krop))).toBe(true);
        // Under 900 px klæber topbjælken ikke: ingen ekstra margen.
        expect(layoutRegler.some((r) => /max-width:\s*899px/.test(r.medie) && /^:root$/.test(r.vaelger) && /--l-top-h:\s*0px/.test(r.krop))).toBe(true);
    });
    it("har ingen side med sin egen faste rulmargen", () => {
        const egne = alleCss.flatMap((f) => f.regler.filter((r) => /scroll-margin-top:\s*\d/.test(r.krop)).map((r) => `${f.sti}: ${r.vaelger}`));
        expect(egne).toEqual([]);
    });
});

describe("kontrolhøjde på touch", () => {
    it("er 40 px, når pegeredskabet er groft", () => {
        expect(layoutRegler.some((r) => /pointer:\s*coarse/.test(r.medie) && /^:root$/.test(r.vaelger) && /--l-kontrol-h:\s*40px/.test(r.krop))).toBe(true);
    });
    it("følges af knapper, felter og ikonknapper (ingen egen fast højde)", () => {
        for (const v of [/^\.fjv-knap$/, /^\.fjv-felt$/, /^\.fjv-ikonknap$/])
            expect(regel(v).some((r) => /(min-)?height:\s*var\(--l-kontrol-h\)/.test(r.krop)), String(v)).toBe(true);
    });
});
