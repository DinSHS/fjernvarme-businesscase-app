// Runde 17, del D, trin 10: Information og Dokumentation (bilag D: I5, I6, I8, I11, I17; E6).
//
//   Overskriftsskala   Dokumentets H1 var 16 px, H2 14 px og H3 13 px grå = brødstørrelse: 1–2 px mellem niveauerne kan ikke
//                      aflæses ved skimning. Nu 20 / 18 / 15 px i tekstfarven, og kun H2 har skillelinje.
//   Læselinje          Brødlinjer på 100–110 tegn i 13 px (80ch er nullets bredde ≈ 96 tegn). Læseteksten er nu 14/22 px
//                      på højst 68ch (ca. 78 tegn).
//   Aktivt afsnit      Indholdslisten viste ikke, hvor i dokumentet man var. Nu markeres det afsnit, der står øverst.
//   Ordlisten          læstes på tværs ("Ab værk · Aktivering / Aktiveret andel · …"). Nu to spalter, der læses nedad,
//                      og et bogstavregister.
//   Ingen versaler     Husets regel (layout.css): hierarki bæres af vægt, størrelse og farve. text-transform ændrede
//                      også teksten: commit-id'et 939228a stod som "939228A" i et tabelhoved, "kr." som "KR.".
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { aktivtAfsnit } from "./hjaelp";
import { Indholdsliste } from "./komponenter";
import { bogstavregister, type Ordpost } from "../information/ordliste";

afterEach(cleanup);
const SRC = resolve(__dirname, "../..");
const laes = (sti: string) => readFileSync(resolve(SRC, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regel = (css: string, vaelger: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger || m[1].trim().split(/\s*,\s*/).includes(vaelger)).map((m) => m[2]).join(" ");
const layout = laes("styles/layout.css"), md = laes("sider/dokumentation/markdown/markdown.css");
const token = (navn: string) => Number(new RegExp(`${navn}:\\s*([0-9.]+)px`).exec(layout)?.[1]);

describe("overskriftsskalaen i læsevisningen", () => {
    it("tre trin over brødteksten, hver mindst 2 px fra det næste", () => {
        const skala = [token("--t-dokument"), token("--t-afsnit"), token("--t-underafsnit"), token("--t-laes")];
        expect(skala).toEqual([20, 18, 15, 14]);                          // før: 16 / 14 / 13 / 13
        expect(regel(md, '.fjv-md-h[data-niveau="1"]')).toMatch(/font-size:\s*var\(--t-dokument\)/);
        expect(regel(md, '.fjv-md-h[data-niveau="2"]')).toMatch(/font-size:\s*var\(--t-afsnit\)/);
        expect(regel(md, '.fjv-md-h[data-niveau="3"]')).toMatch(/font-size:\s*var\(--t-underafsnit\)/);
    });
    it("H3 står i tekstfarven (før grå i brødstørrelse), og kun H2 har skillelinje", () => {
        expect(regel(md, '.fjv-md-h[data-niveau="3"]')).not.toMatch(/color:\s*var\(--dash-ink-2\)/);
        expect(regel(md, '.fjv-md-h[data-niveau="2"]')).toMatch(/border-top/);
        expect(regel(md, '.fjv-md-h[data-niveau="3"]')).not.toMatch(/border-top/);
    });
});

describe("læselinjen", () => {
    it("læseteksten er 14/22 px på højst 68ch (ca. 78 tegn; før 13 px på 80ch ≈ 96 tegn)", () => {
        expect(layout).toMatch(/--l-laese-maks:\s*68ch/);
        expect(layout).toMatch(/--t-laes:\s*14px/);
        expect(layout).toMatch(/--t-laes-lh:\s*22px/);
        expect(regel(md, ".fjv-md")).toMatch(/font-size:\s*var\(--t-laes\)/);
        expect(regel(md, ".fjv-md p")).toMatch(/max-width:\s*var\(--l-laese-maks\)/);
    });
});

describe("indholdslisten markerer det afsnit, man læser", () => {
    it("det aktuelle afsnit er det sidste, hvis overskrift er nået toppen (under kontekstlinjen)", () => {
        const toppe = [{ id: "a", top: -900 }, { id: "b", top: -20 }, { id: "c", top: 340 }];
        expect(aktivtAfsnit(toppe, 76)).toBe("b");
        expect(aktivtAfsnit([{ id: "a", top: 200 }, { id: "b", top: 900 }], 76)).toBe("a");      // før første overskrift: den første
        expect(aktivtAfsnit(toppe.map((t) => ({ ...t, top: t.top - 2000 })), 76)).toBe("c");
        expect(aktivtAfsnit([], 76)).toBeUndefined();
    });
    it("det aktuelle punkt i en indholdsfortegnelse er 'location' (en emneliste beholder 'page')", () => {
        render(<Indholdsliste etiket="Indhold" aktueltAfsnit="b" grupper={[{ punkter: [{ id: "a", tekst: "Første", href: "#/x/a" }, { id: "b", tekst: "Andet", href: "#/x/b" }] }]} />);
        expect(screen.getByRole("link", { name: "Andet" })).toHaveAttribute("aria-current", "location");
        expect(screen.getByRole("link", { name: "Første" })).not.toHaveAttribute("aria-current");
        cleanup();
        render(<Indholdsliste etiket="Emner" grupper={[{ punkter: [{ id: "a", tekst: "Emne", href: "#/x/a", aktiv: true }] }]} />);
        expect(screen.getByRole("link", { name: "Emne" })).toHaveAttribute("aria-current", "page");
    });
});

describe("ordlisten læses ned ad spalten og har et bogstavregister", () => {
    const post = (ord: string): Ordpost => ({ ord, navne: [ord], ankre: [ord.toLowerCase().replace(/\s+/g, "-")], forklaring: [], soegetekst: ord.toLowerCase() });
    it("registret har ét punkt pr. begyndelsesbogstav, i ordlistens rækkefølge, og peger på bogstavets første ord", () => {
        expect(bogstavregister([post("Ab værk"), post("aFRR"), post("Balancemarked"), post("COP"), post("Ændring"), post("Øre")])).toEqual([
            { bogstav: "A", anker: "ab-værk" }, { bogstav: "B", anker: "balancemarked" }, { bogstav: "C", anker: "cop" }, { bogstav: "Æ", anker: "ændring" }, { bogstav: "Ø", anker: "øre" }]);
        expect(bogstavregister([])).toEqual([]);
    });
    it("to spalter, der læses nedad (ikke et gitter i rækker), og en post deles ikke over to spalter", () => {
        const css = laes("sider/information/information.css");
        const bred = [...css.matchAll(/@media \(min-width: 900px\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map((m) => m[1]).join(" ");
        expect(regel(bred, ".fjv-ordliste")).toMatch(/columns:\s*2/);
        expect(regel(css, ".fjv-ordliste")).not.toMatch(/display:\s*grid/);
        expect(regel(css, ".fjv-ord")).toMatch(/break-inside:\s*avoid/);
        // Opslagsordet er et klikmål på mindst 24 px (før 43 klikmål under 24 px på siden).
        expect(regel(css, ".fjv-ord dt a")).toMatch(/min-height:\s*24px/);
    });
});

describe("ingen versaler (husets regel i layout.css)", () => {
    function cssFiler(mappe: string): string[] {
        return readdirSync(mappe).flatMap((n) => { const s = join(mappe, n); return statSync(s).isDirectory() ? cssFiler(s) : n.endsWith(".css") ? [s] : []; });
    }
    it("intet stilark i appen sætter text-transform: uppercase", () => {
        const fund = cssFiler(SRC).flatMap((f) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").split(/\r?\n/)
            .map((l, i) => (/text-transform:\s*uppercase/.test(l) ? `${relative(SRC, f).replaceAll("\\", "/")}:${i + 1}` : null)).filter(Boolean));
        expect(fund).toEqual([]);
    });
});
