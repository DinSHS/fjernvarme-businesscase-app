// Runde 17, del H, P3.2 (Codex, fjerde gennemgang; leads afgørelse H5): afrunding gjorde en forskel på 42 øre til lighed.
// Objektiver på 100.000,00 og 100.000,42 kr. med opnået gab nul: differensen er "dyrere", men *Regnet før* sagde "Ændret
// koster det samme som i dag", fordi beløbet blev afrundet til "0". Samme formulering stod i Analyser (beregn.ts ›
// differenceTekst). Nu: "under 1 kr. mere" / "under 1 kr. mindre" — samme ord begge steder (beregn.ts › beløbOrd).
import { describe, expect, it } from "vitest";
import { beløbOrd, difference, differenceTekst } from "../../analyser/beregn";
import { svarTekst } from "../regnet-foer";
import { andebyKoersel } from "./regnet.testdata";

const d = (a: number, b: number) => difference(andebyKoersel({ objektiv_dkk: a, best_bound: a }), andebyKoersel({ objektiv_dkk: b, best_bound: b }))!;

describe("en forskel under visningsgrænsen er ikke lighed", () => {
    it("beløbets ord: under 1 kr. for en forskel under en krone, ellers beløbet; nul er nul", () => {
        expect(beløbOrd(0.42)).toBe("under 1 kr.");
        expect(beløbOrd(-0.42)).toBe("under 1 kr.");
        expect(beløbOrd(23_515.96)).toBe("23.516 kr.");
        expect(beløbOrd(0)).toBe("0 kr.");
    });
    it("Analyser: 42 øre dyrere er 'under 1 kr. mere', ikke 'det samme'", () => {
        expect(differenceTekst(d(100_000, 100_000.42))).toMatch(/^Scenariet koster under 1 kr\. mere end referencen/);   // før: "koster det samme"
        expect(differenceTekst(d(100_000.42, 100_000))).toMatch(/^Scenariet koster under 1 kr\. mindre end referencen/);
        expect(differenceTekst(d(100_000, 100_000))).toMatch(/^Scenariet og referencen koster det samme/);
    });
    it("Regnet før: samme ord", () => {
        expect(svarTekst(d(100_000, 100_000.42))).toBe("Ændret koster under 1 kr. mere end som i dag");             // før: "det samme som i dag"
        expect(svarTekst(d(100_000.42, 100_000))).toBe("Ændret koster under 1 kr. mindre end som i dag");
        expect(svarTekst(d(100_000, 100_000))).toBe("Ændret koster det samme som i dag");
    });
});
