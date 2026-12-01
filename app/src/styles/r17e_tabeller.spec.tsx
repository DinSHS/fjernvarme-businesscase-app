// Runde 17, del E (leads afgørelse B2): ingen tabel ruller vandret i sin ramme ved 1280–1440 px på demo-installationen.
//
// Målt efter del D (rammens clientWidth/scrollWidth, px): scenarielisten 750/769 ved 1440 og 643/769 ved 1280;
// kørselslisten 1.150/1.439 og 990/1.439; enhedstabellen ved inspektøren 643/715 ved 1280; referencetallenes tabel i det
// smalle tekstkort 400/773. Det meste af bredden var ord, der ikke måtte brydes: tabelhovederne ("Driftsomkostning
// (t.kr.)" på én linje) og mærkerne. Et TAL brydes stadig aldrig.
//
// Del F (Codex P3.5): prøverne læste reglerne som tekst og bestod med et stilark, der lagde tabelhovederne på én linje
// igen. Ombrydningen måles nu på den BEREGNEDE stil i jsdom med appens stilark, og hver måling har en negativ kontrol med
// Codex' stilark. Om en tabel ruller i sin ramme, kan jsdom ikke måle (intet layout): det krav står i layout.mjs R7 og
// maal.mjs K5 mod den kørende app (Codex' stilark gav fire R7-brud ved 1280 px). Container-reglerne nedenfor er stadig
// tekst: jsdom regner ikke container-enheder ud.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { Tabel } from "@/components/layout";
import { indsaetRegel, indsaetStilark } from "./stilark.testdata";

let fjernStilark = () => {};
beforeAll(() => { fjernStilark = indsaetStilark("styles/layout.css", "sider/analyser/analyser.css"); });
afterAll(() => fjernStilark());
afterEach(cleanup);
const HOVEDER = "Driftsomkostning (t.kr.)";
const tabel = () => render(<Tabel rækker={["a"]} nøgle={(x) => x} kolonner={[
    { navn: "Værk", vis: (x) => x }, { navn: HOVEDER, tal: true, vis: () => "3.464,5" }, { navn: "jan. 2026", tal: true, vis: () => "1" }]} />).container;
/** white-space som beregnet; jsdom giver "" for standardværdien, normal. */
const ws = (e: Element | null) => (e ? getComputedStyle(e).whiteSpace || "normal" : "(intet element)");

const laes = (sti: string) => readFileSync(resolve(__dirname, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regler = (css: string) => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]] as const);
const regel = (css: string, vaelger: string) => regler(css).filter(([v]) => v.split(/\s*,\s*/).includes(vaelger)).map(([, r]) => r).join(" ");
const layout = laes("layout.css"), analyser = laes("../sider/analyser/analyser.css"), konfiguration = laes("../sider/konfiguration/konfiguration.css");

describe("tabelhoveder må ombrydes; tal og datoer brydes aldrig (beregnet stil)", () => {
    it("et tekstligt hoved — også over en talkolonne — må stå på to linjer; et datohoved og en talcelle står på én", () => {
        const c = tabel();
        const [vaerk, drift, jan] = [...c.querySelectorAll("th")];
        expect([ws(vaerk), ws(drift), ws(jan)]).toEqual(["normal", "normal", "nowrap"]);
        expect(ws(c.querySelector("td.fjv-h"))).toBe("nowrap");
    });
    it("negativ kontrol: med Codex' stilark (hovederne på én linje) ser målingen det", () => {
        const fjern = indsaetRegel(".fjv-tabel th { white-space: nowrap !important }");
        try {
            expect(ws(tabel().querySelectorAll("th")[1])).toBe("nowrap");
        } finally { fjern(); }
    });
});

describe("kørselslisten: tekstkolonnerne ombrydes, og deres mindstebredde følger rammen", () => {
    it("rammen er en container, så mindstebredderne kan regnes af den plads, der er", () => {
        expect(regel(analyser, ".fjv-a-kl-tabelrul")).toMatch(/container-type:\s*inline-size/);
    });
    it("Rolle får resten af pladsen: mindst 11 tegn i en smal ramme, højst 26 (E8) i en bred", () => {
        expect(regel(analyser, '.fjv-a-kl td[data-kolonne="rolle"]')).toMatch(/min-width:\s*clamp\(11ch,\s*calc\([^)]*cqw[^)]*\),\s*26ch\)/);
        expect(regel(analyser, '.fjv-a-kl td[data-kolonne="spoergsmaal"]')).toMatch(/min-width:\s*clamp\(160px,[^,]*cqw,\s*200px\)/);
        expect(regel(analyser, '.fjv-a-kl td[data-kolonne="aendringer"]')).toMatch(/min-width:\s*clamp\(80px,[^,]*cqw,\s*120px\)/);
    });
    it("mærkerne i listen (oprindelse, anbefaling, status) må ombrydes, og talkolonnernes hoveder også (beregnet stil)", () => {
        const { container: c } = render(<table className="fjv-tabel fjv-a-kl"><thead><tr><th><span className="fjv-a-kl-th"><button type="button" className="fjv-a-kl-sort">Driftsomkostning (t.kr.)</button></span></th></tr></thead>
            <tbody><tr><td><span className="fjv-maerke" data-tone="advarsel">Undersøg nærmere</span></td>
                <td data-kolonne="objektiv">3.111,6</td><td><span className="fjv-a-kl-delta">−329,4</span></td></tr></tbody></table>);
        expect(ws(c.querySelector(".fjv-maerke"))).toBe("normal");
        // Runde 20 (slutgennemgangen): ⓘ bliver på linje med navnet (nowrap); navnet ombrydes inde i sorteringsknappen.
        expect(getComputedStyle(c.querySelector(".fjv-a-kl-th")!).flexWrap).toBe("nowrap");
        // Efterprøvningen af runde 20: i en ramme under 1.200 px må ⓘ gå på næste linje. Med nowrap alene var listen 1.110 px
        // i en ramme på 990 px ved 1280 px, og Anbefaling og Status lå uden for rammen (B2). Container-reglen er tekst
        // her; at listen ikke ruller, måles af layout.mjs R7 mod den kørende app.
        expect(analyser).toMatch(/@container \(max-width: 1199px\)\s*\{\s*\.fjv-a-kl-th\s*\{\s*flex-wrap:\s*wrap;?\s*\}\s*\}/);
        expect(regel(analyser, ".fjv-a-kl-th .fjv-hjaelp")).toMatch(/margin-inline:\s*-4px/);
        expect(ws(c.querySelector(".fjv-a-kl-sort"))).not.toBe("nowrap");
        // Tallene selv står stadig på én linje.
        expect(ws(c.querySelector('td[data-kolonne="objektiv"]'))).toBe("nowrap");
        expect(ws(c.querySelector(".fjv-a-kl-delta"))).toBe("nowrap");
        const fjern = indsaetRegel(".fjv-maerke { white-space: nowrap !important }");      // negativ kontrol
        try { expect(ws(c.querySelector(".fjv-maerke"))).toBe("nowrap"); } finally { fjern(); }
    });
});

describe("enhedstabellen: inspektøren går under tabellen, når der ikke er plads til begge", () => {
    it("fanen er en container, og under 1140 px fylder tabel og inspektør hver hele bredden", () => {
        expect(regel(konfiguration, ".kf-enheder")).toMatch(/container:\s*kf-enheder\s*\/\s*inline-size/);
        const smal = [...konfiguration.matchAll(/@container kf-enheder \(max-width:\s*(\d+)px\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
        expect(smal.map((m) => Number(m[1]))).toEqual([1139]);
        expect(regel(smal[0][2], ".kf-enheder > .fjv-gitter > *")).toMatch(/grid-column:\s*span 12/);
    });
    it("tidsserieoversigten (otte kolonner, 804 px) står i fuld bredde, til fanen er 1.280 px", () => {
        expect(regel(konfiguration, ".kf-tidsserier")).toMatch(/container:\s*kf-tidsserier\s*\/\s*inline-size/);
        const smal = [...konfiguration.matchAll(/@container kf-tidsserier \(max-width:\s*(\d+)px\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
        expect(smal.map((m) => Number(m[1]))).toEqual([1279]);
        expect(regel(smal[0][2], ".kf-tidsserier > .fjv-gitter > *")).toMatch(/grid-column:\s*span 12/);
        expect(readFileSync(resolve(__dirname, "../sider/konfiguration/Tidsserier.tsx"), "utf8")).toMatch(/<div className="kf-tidsserier">\s*<Gitter form="8-4">/);
    });
    it("fanens gitter står i containeren", () => {
        const kilde = readFileSync(resolve(__dirname, "../sider/konfiguration/Enheder.tsx"), "utf8");
        expect(kilde).toMatch(/<div className="kf-enheder">\s*<Gitter form="8-4" hoejde="egen">/);
    });
});

describe("referencetal: tekstens tabel har kortets fulde bredde", () => {
    const kilde = readFileSync(resolve(__dirname, "../sider/information/ReferencetalSide.tsx"), "utf8");
    it("emnets tekst står i fuld bredde, ikke i et halvt kort ved siden af Spor B", () => {
        expect(kilde).not.toMatch(/<Gitter form="6-6">\s*<EmneTekstKort/);
        expect(kilde).toMatch(/<Gitter form="12">\s*<EmneTekstKort/);
    });
    it("Spor B-tabellen strækkes ikke ud over hele kortet", () => {
        expect(kilde).toMatch(/className="fjv-tabel fjv-tabel-smal"/);
        expect(regel(layout, ".fjv-tabel-smal")).toMatch(/width:\s*auto/);
    });
});
