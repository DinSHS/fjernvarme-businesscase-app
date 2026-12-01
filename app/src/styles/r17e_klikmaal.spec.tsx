// Runde 17, del E (leads afgørelse B4): klikmål på mindst 24 × 24 px (WCAG 2.5.8).
//
// Målt efter del D (maal.mjs ved 1440 og 390 px): scenariesiden 31 og kørselslisten 17 klikmål under 24 px — og samme
// slags på de øvrige sider. Det var få slags (C:\fjv17\vaerktoej\maal_24.mjs lister dem alle):
//   - afkrydsningsfelternes etiketter, 20 px høje (Vis alle felter, Med balancering, enhederne i drift, Vis røgtests …)
//   - kørselslistens sorteringsknapper, 16 px (all: unset)
//   - fritstående links, 17–20 px høje: »Se kørslen«, »Gå til referencen«, analysens trin, forrige/næste i Information,
//     kørselskortenes navne på telefon — og »Se« på 14 px bredde
//   - nøgletallenes ⓘ, 18 × 18 px; »Tilføj et felt«-foldens summary, 23,6 px
// Et link i løbende tekst er undtaget (WCAG 2.5.8 »inline«), og et afkrydsningsfelt i en etiket på mindst 24 × 24 px
// tæller som etikettens mål (klik på etiketten slår feltet til og fra) — det er appens fortolkning; se maal.mjs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { KpiCard } from "@/ibcs/KpiCard";

afterEach(cleanup);
const laes = (sti: string) => readFileSync(resolve(__dirname, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regel = (css: string, vaelger: string) => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim().split(/\s*,\s*/).includes(vaelger)).map((m) => m[2]).join(" ");
const layout = laes("layout.css"), analyser = laes("../sider/analyser/analyser.css"), konfiguration = laes("../sider/konfiguration/konfiguration.css");
const scenarier = laes("../sider/scenarier/scenarier.css"), information = laes("../sider/information/information.css");
const MINDST = /min-height:\s*24px/;

describe("fritstående links og knapper er mindst 24 px", () => {
    it("et link, der står for sig selv (en blok eller et flex-element), er mindst 24 × 24 px; i løbende tekst er reglen virkningsløs", () => {
        expect(regel(layout, "a.fjv-lnk")).toMatch(MINDST);
        expect(regel(layout, "a.fjv-lnk")).toMatch(/min-width:\s*24px/);
        expect(regel(layout, "a.fjv-lnk")).toMatch(/align-content:\s*center/);
    });
    it("værkslistens »Til eksport« og fritstående links i en fod, en celle eller en lille linje (runde 20) har blokvisning, så min-height virker", () => {
        expect(regel(layout, ".fjv-linje-tillaeg > a.fjv-lnk")).toMatch(/display:\s*inline-flex/);
        expect(regel(layout, ".fjv-linje-tillaeg > a.fjv-lnk")).toMatch(/min-height:\s*var\(--l-kontrol-h\)/);
        for (const v of [".fs-lille > a.fjv-lnk:only-child", ".fjv-fod > a.fjv-lnk:only-child", ".fjv-tabel td > a.fjv-lnk:only-child"]) expect(regel(layout, v)).toMatch(/display:\s*inline-block/);
    });
    it("forrige/næste i Information og ordlistens krydshenvisninger", () => {
        expect(regel(layout, ".fjv-nabo a")).toMatch(MINDST);
        expect(regel(information, ".fjv-ordliste dt a")).toMatch(/min-width:\s*24px/);
    });
    it("kørselslistens sorteringsknapper", () => {
        expect(regel(analyser, ".fjv-a-kl-sort")).toMatch(MINDST);
    });
    it("foldene »Tilføj et felt« og »Ikke med i arket«", () => {
        // Runde 20: alle folder er layoutets .fjv-fold; klikmålet står ét sted og gælder dem alle.
        expect(regel(layout, ".fjv-fold > summary")).toMatch(/min-height:\s*28px/);
        const tilfoej = readFileSync(resolve(__dirname, "../sider/konfiguration/TilfoejFelt.tsx"), "utf8");
        expect(tilfoej).toMatch(/<details className="kf-tilfoej fjv-fold"/);
        const eksport = readFileSync(resolve(__dirname, "../sider/konfiguration/eksport/EksportKort.tsx"), "utf8");
        expect(eksport).toMatch(/<details key=\{g\} className="fjv-fold"/);
    });
});

describe("afkrydsningsfelter: etiketten er målet", () => {
    it("etiketterne om felterne er mindst 24 px høje", () => {
        expect(regel(konfiguration, ".kf-kontakt")).toMatch(MINDST);
        expect(regel(scenarier, ".fs-afkryds")).toMatch(MINDST);
        expect(regel(analyser, ".fjv-a-kl-afkryds")).toMatch(MINDST);
    });
    it("kørselslistens »Vælg til sammenligning« står i en etiket på 24 × 24 px, som ikke åbner kørslen", () => {
        const kilde = readFileSync(resolve(__dirname, "../sider/analyser/liste-tabel.tsx"), "utf8");
        expect((kilde.match(/<label className="fjv-a-vaelg-maal"[^>]*>\s*<input type="checkbox" className="fjv-a-vaelg"/g) ?? []).length).toBe(2);
        expect(kilde).toMatch(/<label className="fjv-a-vaelg-maal" onClick=\{stop\}>/);
        expect(regel(analyser, ".fjv-a-vaelg-maal")).toMatch(/min-width:\s*24px/);
        expect(regel(analyser, ".fjv-a-vaelg-maal")).toMatch(MINDST);
    });
    it("arkivets »Medtag arkiverede scenarier« er en afkrydsningsetiket som de andre", () => {
        expect(readFileSync(resolve(__dirname, "../sider/scenarier/Arkiv.tsx"), "utf8")).toMatch(/<label className="fs-afkryds"><input type="checkbox" checked=\{medArkiverede\}/);
    });
});

describe("nøgletallenes ⓘ", () => {
    it("knappen er 24 × 24 px; cirklen inden i er stadig 18 px", () => {
        render(<KpiCard label="Driftsomkostning" unit="i t.kr." value={3.4645e6} scale={{ factor: 1e3, prefix: "t", decimals: 1 }} align="start" definition="Modellens objektiv." variances={[]} />);
        const knap = screen.getByRole("button", { name: "Om Driftsomkostning" });
        expect(knap.style.width).toBe("24px");
        expect(knap.style.height).toBe("24px");
        const cirkel = knap.querySelector("span[aria-hidden='true']") as HTMLElement;
        expect(cirkel.style.width).toBe("18px");
        expect(cirkel.style.borderRadius).toBe("50%");
    });
});
