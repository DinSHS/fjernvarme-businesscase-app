// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): feltnavne, der ikke passer til det synlige.
//  * En talliste (fx grundlastprofilen, "24 tal … for time 0–23" i feltkataloget) viser indekset 0-baseret ("0" ud for
//    time 0), men feltets navn sagde "element 1" (Felt.tsx:151) — og fejlteksten sagde også "element 1" (listeJson).
//    En skærmlæser- eller talestyringsbruger fik et andet nummer end det, der står. Det synlige indeks er modellens
//    (time 0–23), så navnet og fejlteksten følger det.
//  * Lofterne i "Tilføj balancemarked" hed ens ("Loft pr. enhed", "aFRR", "mFRR") for hver enhed (BalancemarkedFane.tsx:118);
//    navnet siger nu, hvilken enhed loftet gælder.
// Skrevet FØR rettelsen: navnet var "…: element 1" ud for "0", og to lofter havde samme navn.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import { FeltInput } from "./Felt";
import { findFelt } from "./katalog";
import { listeJson } from "./redigering";
import { TilfoejBalancemarked } from "./BalancemarkedFane";
import type { RedigeringsTilstand } from "./useRedigering";
import { validerVaerk } from "./validering";

afterEach(cleanup);

describe("tallisten: navnet har det synlige indeks", () => {
    it("feltet ud for '0' hedder '…: element 0', og fejlen for det nævner element 0", () => {
        const sti = "heat_load_params.baseline_profile_mw";
        render(<FeltInput sti={sti} post={findFelt(sti)} gammel="[1.0,2.0,3.0]" k={undefined} sæt={vi.fn()} />);
        const første = screen.getAllByRole("textbox")[0];
        const synlig = første.closest("label")!.textContent!.trim();
        expect(synlig).toBe("0");
        expect(første.getAttribute("aria-label")).toMatch(/: element 0$/);                // før: "element 1"
        expect(() => listeJson(null, [[{ tekst: "4,5", base: "4" }]])).toThrow(/element 0/);
    });
});

describe("lofterne i Tilføj balancemarked har enhedens navn", () => {
    it("hvert loftfelt har sit eget navn med enheden", () => {
        const nu = new Map([...Object.entries(MODELSPEJL.cases.andeby.blade)].map(([s, [v]]) => [s, v] as [string, string]).filter(([s]) => !s.startsWith("balancing.")));
        const t = { nu, grundFund: validerVaerk(nu), red: { aktiv: false, udkast: new Map(), sæt: () => {} }, sender: false, svar: undefined, send: vi.fn() } as unknown as RedigeringsTilstand;
        render(<TilfoejBalancemarked kode="ark" rt={t} gåTil={vi.fn()} />);
        for (const n of ["elkedel_ny", "elkedel_gl"]) {
            const boks = screen.getByRole("checkbox", { name: new RegExp(n) }) as HTMLInputElement;
            if (!boks.checked) fireEvent.click(boks);
        }
        const lofter = screen.getAllByRole("textbox").filter((x) => x.closest("label")?.textContent?.startsWith("Loft pr. enhed"));
        expect(lofter.length).toBeGreaterThan(1);
        const navne = lofter.map((x) => x.getAttribute("aria-label") ?? "");
        expect(new Set(navne).size).toBe(lofter.length);                                    // før: alle uden eget navn
        expect(navne).toContain("Loft pr. enhed for elkedel_ny");
    });
});
