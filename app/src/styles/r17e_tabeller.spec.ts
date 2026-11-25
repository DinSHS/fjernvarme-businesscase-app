// Runde 17, del E (leads afgørelse B2): ingen tabel ruller vandret i sin ramme ved 1280–1440 px på demo-installationen.
//
// Målt efter del D (rammens clientWidth/scrollWidth, px): scenarielisten 750/769 ved 1440 og 643/769 ved 1280;
// kørselslisten 1.150/1.439 og 990/1.439; enhedstabellen ved inspektøren 643/715 ved 1280; referencetallenes tabel i det
// smalle tekstkort 400/773. Det meste af bredden var ord, der ikke måtte brydes: tabelhovederne ("Driftsomkostning
// (t.kr.)" på én linje) og mærkerne. Et TAL brydes stadig aldrig.
//
// Prøverne her holder reglerne fast; selve målingen er layout.mjs R7 mod den kørende app.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const laes = (sti: string) => readFileSync(resolve(__dirname, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regler = (css: string) => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]] as const);
const regel = (css: string, vaelger: string) => regler(css).filter(([v]) => v.split(/\s*,\s*/).includes(vaelger)).map(([, r]) => r).join(" ");
const layout = laes("layout.css"), analyser = laes("../sider/analyser/analyser.css"), konfiguration = laes("../sider/konfiguration/konfiguration.css");

describe("tabelhoveder må ombrydes; tal brydes aldrig", () => {
    it("et tabelhoved er tekst og må stå på to linjer", () => {
        expect(regel(layout, ".fjv-tabel th")).not.toMatch(/white-space:\s*nowrap/);
        expect(regel(layout, ".fjv-tabel th.fjv-h")).not.toMatch(/white-space:\s*nowrap/);
    });
    it("en talcelle brydes stadig ikke", () => {
        expect(regel(layout, ".fjv-tabel td.fjv-h")).toMatch(/white-space:\s*nowrap/);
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
    it("mærkerne i listen (oprindelse, anbefaling, status) må ombrydes, og talkolonnernes hoveder også", () => {
        expect(regel(analyser, ".fjv-a-kl td .fjv-maerke")).toMatch(/white-space:\s*normal/);
        expect(regel(analyser, ".fjv-a-kl-th")).toMatch(/flex-wrap:\s*wrap/);
        // Tallene selv står stadig på én linje.
        expect(regel(analyser, '.fjv-a-kl td[data-kolonne="objektiv"]')).toMatch(/white-space:\s*nowrap/);
        expect(regel(analyser, ".fjv-a-kl-delta")).toMatch(/white-space:\s*nowrap/);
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
