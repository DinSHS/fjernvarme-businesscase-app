// Runde 18, spor logik (frontend-review, øvrige): når solverens tolerance er ukendt (et gab mangler), farves Δ i
// Svarkortet og kortet "Δ driftsomkostning" som en reel forskel, og sidens budskab sagde "driften bliver … dyrere" uden
// forbehold. Farven røres ikke (IBCS-notationen er uændret); budskabet får forbeholdet, som kortets mærke allerede har.
import { describe, expect, it } from "vitest";
import { produktionsvarians, sammenligningsBudskab, type Difference } from "./beregn";

const energi = (mwh: number) => `${mwh} MWh`;
const v = produktionsvarians([{ navn: "gaskedel", produktion_mwh: 100 }] as never, [{ navn: "gaskedel", produktion_mwh: 100 }] as never);

describe("sidens budskab ved ukendt tolerance (r18)", () => {
    it("Δ = +89.000 kr. med ukendt tolerance: budskabet siger, at det ikke kan afgøres, om forskellen er reel", () => {
        const d: Difference = { delta: 89_000, tolerance: null, interval: null, indenForTolerance: false, retning: "dyrere" };
        expect(sammenligningsBudskab(v, d, energi)).toBe(
            "Enhedsfordelingen er den samme, og driften bliver 89.000 kr. dyrere — men solverens tolerance kendes ikke, så det kan ikke afgøres, om forskellen kan skelnes fra nul.");
    });
    it("kontrol: kendt tolerance giver intet forbehold", () => {
        const d: Difference = { delta: 89_000, tolerance: 100, interval: [88_950, 89_050], indenForTolerance: false, retning: "dyrere" };
        expect(sammenligningsBudskab(v, d, energi)).toBe("Enhedsfordelingen er den samme, og driften bliver 89.000 kr. dyrere.");
    });
});
