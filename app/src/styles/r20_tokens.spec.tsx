// Runde 20, tokens: én stil pr. rolle for feltetiket, hjælpetekst og gruppenavn, og fejl- og loginskærmen i appens egne
// klasser. Stilarkene læses som tekst (en ?raw-import af .css er tom under vitest).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorFallback } from "@/ErrorFallback";

const SRC = resolve(__dirname, "..");
const læs = (sti: string) => readFileSync(resolve(SRC, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const layout = læs("styles/layout.css");
const sider = ["sider/analyser/analyser.css", "sider/scenarier/scenarier.css", "sider/konfiguration/konfiguration.css", "sider/dokumentation/komponenter.css"].map(læs);
const krop = (css: string, vaelger: string) => {
    const i = css.indexOf(vaelger);
    expect(i, vaelger).toBeGreaterThanOrEqual(0);
    return css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i));
};
/** Regler (vælger og krop), hvor vælgeren rummer `del` som en hel vælger i en liste. */
const regler = (css: string, del: string) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => !/\.fjv-(etiket|gruppenavn)\b/.test(m[1]) && m[1].split(",").some((v) => v.trim() === del)).map((m) => m[2]);

describe("feltetiket og hjælpetekst", () => {
    it("har ét sted for etikettens skrift, også for sidernes etiketter", () => {
        const etiket = krop(layout, ".fjv-etiket,");
        expect(etiket).toMatch(/font-size:\s*var\(--t-fodnote\)/);
        expect(etiket).toMatch(/font-weight:\s*var\(--v-etiket\)/);
        expect(etiket).toMatch(/color:\s*var\(--dash-ink-2\)/);
        for (const v of [".fs-felt > span", ".fjv-a-filtre label", ".kf-formular label", ".kf-liste-gitter label"]) {
            expect(layout, v).toContain(v);
            // Før: tre stile (13 px ink 600, 12 px ink-2 650, 12 px ink-2 400). Siderne sætter ikke selv skriften.
            for (const css of sider) for (const k of regler(css, v)) expect(k, v).not.toMatch(/font-size|font-weight|(^|[^-])color:/);
        }
        expect(krop(layout, ".fjv-hjaelpetekst,")).toMatch(/color:\s*var\(--dash-ink-3\)/);
    });

    it("lader feltets værdi stå i brødtekstens vægt, selv om etiketten omslutter feltet", () => {
        const m = layout.match(/:is\(([^)]*)\)\s*\.fjv-felt\s*\{\s*font-weight:\s*var\(--v-brod\);\s*\}/);
        expect(m, ":is(...) .fjv-felt { font-weight: var(--v-brod); }").not.toBeNull();
        const liste = m![1].split(",").map((v) => v.trim());
        for (const v of [".fjv-etiket", ".kf-formular label", ".fjv-a-filtre label", ".kf-liste-gitter label"]) expect(liste, v).toContain(v);
    });

    it("sætter et eksempel under feltet, men enheden ved etiketten", () => {
        expect(krop(sider[2], ".kf-formular label .kf-hjaelp")).toMatch(/order:\s*1/);
        expect(readFileSync(resolve(SRC, "sider/konfiguration/NytVaerk.tsx"), "utf8")).toContain('<small className="kf-hjaelp">fx Fjernvarme Vesterby</small>');
        expect(readFileSync(resolve(SRC, "sider/konfiguration/NytVaerk.tsx"), "utf8")).toContain("<label>Volumen <small>m³</small>");
    });
});

describe("gruppenavn", () => {
    it("har én stil for skinnens, temapanelets, scenariernes og indholdslistens gruppenavne", () => {
        const k = krop(layout, ".fjv-gruppenavn,");
        expect(k).toMatch(/font-size:\s*var\(--t-mærke\)/);
        expect(k).toMatch(/font-weight:\s*var\(--v-etiket\)/);
        expect(k).toMatch(/color:\s*var\(--dash-ink-3\)/);
        for (const v of [".fjv-skinne-gruppe", ".fjv-tema-legende", ".fs-overskrift", ".fjv-liste-navn"]) {
            expect(layout, v).toMatch(new RegExp(`\\.fjv-gruppenavn,[^{]*${v.replace(".", "\\.")}`));
            for (const css of [layout, ...sider]) for (const kr of regler(css, v)) expect(kr, v).not.toMatch(/font-size|font-weight|(^|[^-])color:/);
        }
    });
});

describe("afstande og tokens", () => {
    it("har ingen --spacing-* (skalaen blev aldrig brugt)", () => {
        expect(læs("global.css")).not.toMatch(/--spacing-/);
    });
    it("bryder mærkets pilleform ét sted", () => {
        expect(layout).toMatch(/--r-maerke-bryd:\s*min\(var\(--r-maerke\), 10px\)/);
        for (const css of [layout, ...sider]) expect(css).not.toMatch(/min\(var\(--r-maerke\), 10px\);\s*text-align/);
    });
    it("giver fejlblokken kortets vandrette luft", () => {
        expect(krop(layout, ".fjv-fejl {")).toMatch(/padding:\s*12px 16px/);
    });
});

describe("fejlskærmen", () => {
    it("bruger appens fejlblok og viser meddelelsen synligt i mono", () => {
        const { container } = render(<ErrorFallback error={new Error("Kunne ikke læse værket")} resetErrorBoundary={() => {}} />);
        expect(container.querySelector(".fjv-rod .fjv-fejl[role=alert]")).not.toBeNull();
        expect(screen.getByRole("heading", { name: "Noget gik galt" })).toBeTruthy();
        expect(container.querySelector("pre.fjv-mono")!.textContent).toBe("Kunne ikke læse værket");
        expect(screen.getByRole("button", { name: "Prøv igen" }).getAttribute("data-variant")).toBe("sekundaer");
    });

    it("holder ikonet ved overskriften, også når meddelelsen er lang", () => {
        // Med flex-basis auto fik en lang pre hele bredden som basis og blev brudt ned under ikonet.
        const k = krop(layout, ".fjv-rod .fjv-fejl-tekst {");
        expect(k).toMatch(/flex:\s*1 1 0;/);
        expect(k).toMatch(/min-width:\s*min\(100%, 14rem\)/);
        expect(krop(layout, ".fjv-rod .fjv-fejl {")).toMatch(/flex-wrap:\s*wrap/);
    });

    it("giver ikke meddelelsesfeltet et navn uden rolle", () => {
        const { container } = render(<ErrorFallback error={new Error("Cannot read properties of undefined (reading 'x')")} resetErrorBoundary={() => {}} />);
        const pre = container.querySelector("pre.fjv-mono")!;
        expect(pre.hasAttribute("aria-label")).toBe(false);
        expect(pre.getAttribute("tabindex")).toBe("0");
    });
});
