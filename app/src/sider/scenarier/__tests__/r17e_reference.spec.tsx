// Runde 17, del E (Codex' anden gennemgang, P2.2; leads afgørelse B1): mærket i kolonnen Reference ombrydes.
//
// Et mærke brydes aldrig (.fjv-maerke: white-space: nowrap). I scenarielisten bærer mærket hele dommen: »… (kan ikke
// afgøres: periode, opløsning, datagrundlag (df-data), modelversion, ønsket relativt gab, ønsket absolut gab kendes ikke for
// begge)« blev målt til 1.195 px. På telefon, hvor hver række er et kort, skulle rammen rulles 937–1.007 px for at nå
// slutningen — og dokumentets bredde viste intet, for det er rammen, der ruller. Ved 1440 px var parrets navn skåret af i
// højre kant (README-billedet scenarier.png).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Maerke } from "@/components/layout";
import { ReferenceCelle } from "../Oversigt";

afterEach(cleanup);

type R = Parameters<typeof ReferenceCelle>[0]["r"];
const par = (ekstra: Record<string, unknown>) => ({ art: "par", navn: "Hvad er tanken værd? · reference", delta: undefined, ...ekstra }) as unknown as R;
const UKENDT = ["periode", "opløsning", "datagrundlag (df-data)", "modelversion", "ønsket relativt gab", "ønsket absolut gab"];

describe("mærket i kolonnen Reference må fylde flere linjer", () => {
    it("alle tre domme om et par og »reference for N scenarier« er mærker, der ombrydes", () => {
        for (const r of [par({ direkte: true }), par({ direkte: false, dom: "ukendt", ukendt: UKENDT }), par({ direkte: false, dom: "afviger", afviger: ["periode"] }),
            { art: "er_reference", antal: 2 } as unknown as R]) {
            const { container } = render(<ReferenceCelle r={r} />);
            expect(container.querySelector(".fjv-maerke")?.getAttribute("data-bryd")).toBe("true");   // før: intet — én linje på 1.195 px
            cleanup();
        }
    });

    it("et almindeligt mærke brydes stadig ikke", () => {
        const { container } = render(<Maerke tone="ok">Færdig</Maerke>);
        expect(container.querySelector(".fjv-maerke")?.hasAttribute("data-bryd")).toBe(false);
    });
});

describe("formen (layout.css)", () => {
    const css = readFileSync(resolve(__dirname, "../../../styles/layout.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const regel = (vaelger: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim().split(/\s*,\s*/).includes(vaelger)).map((m) => m[2]).join(" ");
    it("et mærke med data-bryd ombrydes; prikken står ved første linje", () => {
        expect(regel('.fjv-maerke[data-bryd="true"]')).toMatch(/white-space:\s*normal/);
        expect(regel('.fjv-maerke[data-bryd="true"]')).toMatch(/align-items:\s*flex-start/);
    });
    it("i en stablet række kan værdien krympe, så en lang tekst ombrydes i stedet for at gøre rækken bredere end rammen", () => {
        expect(regel('.fjv-tabel[data-stablet="true"] td > *')).toMatch(/min-width:\s*0/);
    });
    it("et navn uden mellemrum deles i den stablede række (592 px mod værst tænkelige data), og det skjulte hoved er en blok", () => {
        expect(regel('.fjv-tabel[data-stablet="true"] td')).toMatch(/overflow-wrap:\s*anywhere/);
        // En tabelgruppe tager hverken bredde eller overflow: som blok fylder det skjulte hoved 1 px og giver intet at rulle til.
        expect(regel('.fjv-tabel[data-stablet="true"] thead')).toMatch(/display:\s*block/);
    });
});
