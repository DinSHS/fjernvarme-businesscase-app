// Runde 17, del D, trin 6: tabeller og gitter (designgennemgangens fund 4 og 8; leads afgørelse 1 om R2).
//
//   Gitter hoejde="egen"   Kort i samme række var ALTID lige høje (layoutreglen R2). Målt ved 1440 px: 28 af 56 rækker havde
//                          mindst 200 px tom flade i et kort; indholdslisten ved siden af en lang tekst var strakt fra 283 til
//                          4.184 px. Undtagelsen er udtrykkelig (data-hoejde="egen"), så et utilsigtet ulige par stadig er
//                          et brud i layout.mjs.
//   Kort klaeb             Indholdslisten bliver stående under kontekstlinjen ved rul (E6: den rullede væk efter første skærm).
//   Fodnoten               følger indholdet, ikke kortets bund: i et strakt kort stod den op til 1.700 px fra sin tabel.
//   Tabel stablet          På telefon blev de afgørende kolonner skåret af uden tegn på rul ("Ens?", ΔRef, Status). En tabel,
//                          hvor dommen står i sidste kolonne, bliver under 640 px til ét kort pr. række med kolonnens navn
//                          foran hver værdi.
//   Rulletegn, fast første kolonne   En tabel, der ruller vandret i sit kort, viser det med en skygge i kanten, og første
//                          kolonne (det, rækken handler om) bliver stående.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Gitter, Kort, Tabel } from "./index";

afterEach(cleanup);
const css = readFileSync(resolve(__dirname, "../../styles/layout.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const blok = (medie: RegExp) => [...css.matchAll(new RegExp(medie.source + "\\s*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}", "g"))].map((m) => m[1]).join(" ");
const regel = (kilde: string, vaelger: string) => [...kilde.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger || m[1].trim().split(/\s*,\s*/).includes(vaelger)).map((m) => m[2]).join(" ");
const UDEN_MEDIER = css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, "");

describe("Gitter: egen højde er en udtrykkelig undtagelse fra lige høje kort", () => {
    it("hoejde='egen' mærker gitteret; uden den er intet ændret", () => {
        const { container, rerender } = render(<Gitter form="3-9" hoejde="egen"><p>a</p><p>b</p></Gitter>);
        expect(container.firstElementChild).toHaveAttribute("data-hoejde", "egen");
        expect(container.firstElementChild).toHaveClass("fjv-gitter", "fjv-gitter-3-9");
        rerender(<Gitter form="3-9"><p>a</p><p>b</p></Gitter>);
        expect(container.firstElementChild).not.toHaveAttribute("data-hoejde");
    });
    it("kun det mærkede gitter lader kortene have egen højde", () => {
        expect(regel(UDEN_MEDIER, ".fjv-gitter")).toMatch(/align-items:\s*stretch/);
        expect(regel(css, '.fjv-gitter[data-hoejde="egen"]')).toMatch(/align-items:\s*start/);
    });
});

describe("Kort: klæbende kort og fodnote ved indholdet", () => {
    it("klaeb mærker kortet, og det bliver stående under kontekstlinjen fra 900 px", () => {
        render(<Kort titel="Indhold" klaeb><p>liste</p></Kort>);
        expect(screen.getByRole("article")).toHaveAttribute("data-klaeb", "true");
        const bred = regel(blok(/@media \(min-width: 900px\)/), '.fjv-kort[data-klaeb="true"]');
        expect(bred).toMatch(/position:\s*sticky/);
        expect(bred).toMatch(/top:\s*var\(--l-rulmargen\)/);
        expect(bred).toMatch(/overflow-y:\s*auto/);
        // Under 900 px står kortene under hinanden: intet klæb.
        expect(regel(UDEN_MEDIER, '.fjv-kort[data-klaeb="true"]')).not.toMatch(/sticky/);
    });
    it("fodnoten følger indholdet (ingen margin-top: auto, der skubber den til bunden af et strakt kort)", () => {
        expect(regel(css, ".fjv-kort > .fjv-fod")).not.toMatch(/margin-top:\s*auto/);
        expect(regel(css, ".fjv-kort > .fjv-fod")).toMatch(/border-top/);
    });
});

describe("Tabel: ét kort pr. række på telefon, når dommen står i sidste kolonne", () => {
    const rækker = [{ felt: "Periode", ref: "5.–16. jan. 2026", scen: "5.–16. jan. 2026", ens: "ens" }];
    const kolonner = [
        { navn: "Felt", vis: (r: (typeof rækker)[number]) => r.felt }, { navn: "Reference", vis: (r: (typeof rækker)[number]) => r.ref },
        { navn: "Scenarie", vis: (r: (typeof rækker)[number]) => r.scen }, { navn: "Ens?", vis: (r: (typeof rækker)[number]) => r.ens },
    ];
    it("stablet: hver celle bærer sin kolonnes navn, og tabellen beholder sine roller", () => {
        render(<Tabel stablet rækker={rækker} kolonner={kolonner} nøgle={(r) => r.felt} />);
        const tabel = screen.getByRole("table");
        expect(tabel).toHaveAttribute("data-stablet", "true");
        expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Felt", "Reference", "Scenarie", "Ens?"]);
        const celler = screen.getAllByRole("cell");
        expect(celler.map((c) => c.getAttribute("data-kolonne"))).toEqual(["Felt", "Reference", "Scenarie", "Ens?"]);
        // Rollerne står udtrykkeligt: display: block på tabellens dele fjerner dem ellers i nogle browsere.
        expect(tabel.querySelector("tbody tr")).toHaveAttribute("role", "row");
        expect(celler[3]).toHaveAttribute("role", "cell");
    });
    it("uden stablet er tabellen som før", () => {
        render(<Tabel rækker={rækker} kolonner={kolonner} nøgle={(r) => r.felt} />);
        expect(screen.getByRole("table")).not.toHaveAttribute("data-stablet");
        expect(document.querySelector("td")).not.toHaveAttribute("data-kolonne");
    });
    it("under 640 px: hovedet skjules for øjet, rækken er en blok, og værdien får kolonnens navn foran", () => {
        const smal = blok(/@media \(max-width: 639px\)/);
        expect(regel(smal, '.fjv-tabel[data-stablet="true"] tr')).toMatch(/display:\s*block/);
        expect(regel(smal, '.fjv-tabel[data-stablet="true"] td::before')).toMatch(/content:\s*attr\(data-kolonne\)/);
        // Hovedet er skjult for øjet, ikke for skærmlæseren (ingen display: none).
        const hoved = regel(smal, '.fjv-tabel[data-stablet="true"] thead');
        expect(hoved).toMatch(/clip-path/);
        expect(hoved).not.toMatch(/display:\s*none/);
        // Første celle er rækkens overskrift: uden kolonnenavn foran.
        expect(regel(smal, '.fjv-tabel[data-stablet="true"] td:first-child::before')).toMatch(/content:\s*none/);
    });
});

describe("en tabel, der ruller vandret, viser det — og første kolonne bliver stående", () => {
    it("rulletegn: skygge i kanten, som kun ses, når der er mere i den retning", () => {
        const rul = regel(UDEN_MEDIER, ".fjv-tabelrul");
        expect(rul).toMatch(/overflow-x:\s*auto/);
        // Fire lag: to dæklag, der følger indholdet (local), og to skygger, der bliver ved kanten (scroll).
        expect(rul.match(/\blocal\b/g)?.length).toBe(2);
        expect(rul.match(/\bscroll\b/g)?.length).toBe(2);
        expect(rul).toMatch(/var\(--fjv-streg-felt\)/);
        expect(rul).not.toMatch(/color-mix|opacity/);
    });
    it("første kolonne klæber til venstre kant på kortets flade", () => {
        const foerste = regel(UDEN_MEDIER, ".fjv-tabel :is(th, td):first-child");
        expect(foerste).toMatch(/position:\s*sticky/);
        expect(foerste).toMatch(/left:\s*0/);
        expect(foerste).toMatch(/background:\s*var\(--color-card\)/);
    });
});
