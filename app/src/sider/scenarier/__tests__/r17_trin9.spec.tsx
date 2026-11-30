// Runde 17, del D, trin 9: Nyt scenarie (designgennemgangens fund 7; E2, E3).
//
//   Opsætningen    (E3) tre kontroller i 190 px brede spalter: valget var skåret af, og hjælpen var seks linjer à 30 tegn.
//                  Nu står etiketten til venstre og kontrollen med sin hjælp til højre, i fuld bredde.
//   Forløbet       efter bestillingen viser forslaget de to kørslers vej gennem køen.
// Del G fjernede trinlinjen, de tre spalter og gruppeknapperne (leads afgørelse G3): se r17g_forslag.spec.tsx og
// r17g_spoergsmaal.spec.tsx.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Forloeb } from "../forloeb";

afterEach(cleanup);

describe("forløbet efter bestilling", () => {
    it("viser kørslens trin og status: i kø, regner, færdig", () => {
        const vis = (status: string | undefined) => { cleanup(); render(<Forloeb navn="Reference" status={status} />); return [...screen.getAllByRole("listitem")].map((l) => [l.textContent, l.getAttribute("data-tilstand")]); };
        expect(vis("koe")).toEqual([["I kø", "nu"], ["Regner", "senere"], ["Færdig", "senere"]]);
        expect(vis("koerer")).toEqual([["I kø", "klaret"], ["Regner", "nu"], ["Færdig", "senere"]]);
        expect(vis("indlaeser")).toEqual([["I kø", "klaret"], ["Regner", "nu"], ["Færdig", "senere"]]);
        expect(vis("faerdig")).toEqual([["I kø", "klaret"], ["Regner", "klaret"], ["Færdig", "klaret"]]);
        // Status kendes ikke endnu (listen er ikke hentet igen): bestilt, i kø.
        expect(vis(undefined)).toEqual([["I kø", "nu"], ["Regner", "senere"], ["Færdig", "senere"]]);
    });
    it("en fejlet eller annulleret kørsel siger det med ord (ikke kun med en farve)", () => {
        render(<Forloeb navn="Scenarie" status="fejl" />);
        expect(screen.getByRole("group", { name: "Scenarie: Fejl" })).toBeInTheDocument();
        expect(screen.getByText("Fejl")).toHaveAttribute("data-tone", "fejl");
    });
});

describe("opsætningens form (scenarier.css)", () => {
    const css = readFileSync(resolve(__dirname, "../scenarier.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const blok = (medie: RegExp) => [...css.matchAll(new RegExp(medie.source + "\\s*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}", "g"))].map((m) => m[1]).join(" ");
    const regel = (kilde: string, vaelger: string) => [...kilde.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");
    it("E3: etiketten til venstre, kontrollen og hjælpen til højre, når spalten er bred nok (container, ikke vindue)", () => {
        expect(regel(css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, ""), ".fs-felter")).not.toMatch(/minmax\(min\(100%, 190px\)/);
        expect(regel(css, ".fs-felter")).toMatch(/container-type:\s*inline-size/);
        const bred = blok(/@container \(min-width: 30rem\)/);
        expect(regel(bred, ".fs-felt")).toMatch(/grid-template-columns:\s*minmax\(0, 12rem\) minmax\(0, 1fr\)/);
    });
});
