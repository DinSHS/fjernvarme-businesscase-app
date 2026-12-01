// Efterprøvningen af runde 20 før udrulning: CLS målt i Chrome på alle ruter (1280 og 390 px, med og uden 250 ms
// forsinkelse på dataforespørgslerne). Reglerne her er dem, målingen gav anledning til. jsdom har intet layout, så selve
// hoppet kan ikke måles her: reglerne låses som tekst og markup, og tallene står i noter_ekspert/r20_rapport.md.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HistorieKort } from "@/sider/scenarier/HistorieKort";

afterEach(cleanup);
const laes = (sti: string) => readFileSync(resolve(__dirname, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const layout = laes("layout.css"), scenarier = laes("../sider/scenarier/scenarier.css"), analyser = laes("../sider/analyser/analyser.css");

describe("sidefoden hopper ikke, mens indholdet hentes", () => {
    it("sidefoden er ikke med, så længe der står et skelet i indholdet (målt før: 0,06 ved 1280 px, 0,11-0,13 ved 390 px)", () => {
        expect(layout).toMatch(/\.fjv-indhold:has\(\.fjv-skelet\)\s*\+\s*\.fjv-sidefod\s*\{\s*display:\s*none;?\s*\}/);
    });
    it("negativ kontrol: visibility ville tælle som et hop, når foden bliver synlig et nyt sted", () => {
        expect(layout).not.toMatch(/\.fjv-indhold:has\(\.fjv-skelet\)\s*\+\s*\.fjv-sidefod\s*\{[^}]*visibility/);
    });
});

describe("kortets budskab har sin plads fra første billede", () => {
    it("pladsen er to linjer under 640 px og ingen fast højde derover", () => {
        expect(layout).toMatch(/\.fjv-kortbudskab-plads\s*\{\s*display:\s*block;?\s*\}/);
        expect(layout).toMatch(/@media \(max-width: 640px\)\s*\{\s*\.fjv-kortbudskab-plads\s*\{\s*min-height:\s*calc\(2 \* var\(--t-kort-budskab-lh\)\);?\s*\}\s*\}/);
    });
    it("scenariets budskab har plads til fem linjer under 640 px (med differensen fylder det fem ved 390 px)", () => {
        expect(layout).toMatch(/\.fjv-budskab-plads\[data-plads="tre"\]\s*\{\s*min-height:\s*calc\(5 \* var\(--t-budskab-lh\)\)/);
    });
    it("Værk-filteret i kørselslisten har sin bredde, før værkernes navne er hentet", () => {
        expect(analyser).toMatch(/\.fjv-a-filtre select\.fjv-a-filter-vaerk\s*\{\s*width:\s*28ch;?\s*\}/);
    });
});

describe("Scenariet fortalt: skelettet står på budskabets plads", () => {
    it("mens der ventes, er skelettet kortets budskab, og der er intet skelet i indholdet", () => {
        const { container: c } = render(<HistorieKort fase="efter" saetninger={[]} venter fod="Henter kørslernes resultater …" />);
        expect(c.querySelector(".fjv-kort-budskab .fjv-skelet.fs-historie-skelet")).not.toBeNull();
        expect(c.querySelector(".fjv-kort-budskab [aria-busy='true']")?.getAttribute("role")).toBe("status");
        expect(c.querySelector(".fjv-kort-indhold .fjv-skelet")).toBeNull();
    });
    it("med en sætning er der intet skelet, heller ikke når der ventes", () => {
        const { container: c } = render(<HistorieKort fase="før" saetninger={["I dette scenarie slår vi tanken fra."]} venter />);
        expect(c.querySelector(".fjv-skelet")).toBeNull();
        expect(c.querySelector(".fjv-kort-budskab")?.textContent).toBe("I dette scenarie slår vi tanken fra.");
    });
    it("uden venter og uden sætning er der hverken budskab eller skelet", () => {
        const { container: c } = render(<HistorieKort fase="før" saetninger={[]} />);
        expect(c.querySelector(".fjv-kort-budskab")).toBeNull();
        expect(c.querySelector(".fjv-skelet")).toBeNull();
    });
    it("skelettet har historiens højde: 148 px, og 334 px under 640 px", () => {
        expect(scenarier).toMatch(/\.fs-historie-skelet\s*\{\s*display:\s*block;\s*height:\s*148px;?\s*\}/);
        expect(scenarier).toMatch(/@media \(max-width: 640px\)\s*\{\s*\.fs-historie-skelet\s*\{\s*height:\s*334px;?\s*\}\s*\}/);
    });
});
