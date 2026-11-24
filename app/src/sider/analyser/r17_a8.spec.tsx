// Runde 17, A8 (leads afgørelse 24. november 2026): lige under det røde "+23,5 t.kr. ΔRef" stod et GRØNT mærke med prik,
// "Større end tolerancen". Sidens egen forklaring siger "grøn = bedre, rød = dårligere", så et grønt mærke under et rødt
// tal læses som en godkendelse af scenariet. Mærket siger kun, at forskellen kan skelnes fra nul: det er en oplysning,
// ikke en dom, og skal være neutralt. Farvede mærker er forbeholdt anbefalingen og advarslerne.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { maanedstabel, profil, samlNoegletal, type Koersel, type Noegletal as NT, type Scenarie } from "./beregn";
import type { Pakke } from "./data";
import { DeltaObjektiv } from "./sammenlign";

afterEach(cleanup);

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): NT => ({ id: `r17-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as NT);
const M = "939228a000000000000000000000000000000000", D = "106b9fce9a2e3610090b1a542559024056449b88";

/** En færdig kørsel af Andeby 5.–16. januar 2026 som sammenligningssidens pakke. `gab` = objektivet minus løserens nedre grænse (kr.). */
function pakke(id: string, objektiv: number, egne: InputRække[] = [], gab = 0): Pakke {
    const input = [ind("vaerk", "storage.tank.enabled", "true"), ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-16\""),
        ind("scenarie", "_koersel.med_balancering", "false"), ...egne];
    const k = {
        id, scenarie_id: `s-${id}`, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date(Date.UTC(2026, 10, 24, 11, n++)),
        model_commit: M, data_commit: D, oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal",
        objektiv_dkk: objektiv, best_bound: objektiv - gab, input_hash: id.padEnd(64, "0"),
    } as Koersel;
    return {
        k, vaerkNavn: "Andeby", vaerkKode: "andeby", scenarie: { id: k.scenarie_id, navn: id, med_balancering: false } as Scenarie,
        samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), maaneder: maanedstabel([]), input,
        profil: profil(k, "Andeby", null, input), objekter: { enheder: [], lagre: [] }, tidsserienavne: new Map(),
    };
}
const UDEN_TANK = [ind("aendring", "storage.tank.enabled", "false")];
const maerker = (c: HTMLElement) => [...c.querySelectorAll(".fjv-maerke")].map((x) => [x.textContent, x.getAttribute("data-tone")]);

describe("A8: 'Større end tolerancen' er en oplysning, ikke en dom", () => {
    it("scenariet er dyrere (rødt tal): mærket er neutralt, ikke grønt", () => {
        // Tallene fra demoen: reference 3.441.004,22 kr., uden tanke 3.464.520,18 kr. (+23.516 kr.).
        const { container } = render(<DeltaObjektiv a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK)} />);
        expect(container.querySelectorAll("[data-impact='bad']").length).toBeGreaterThan(0);
        expect(maerker(container)).toEqual([["Større end tolerancen", "neutral"]]);                // før: "ok" (grønt med prik)
    });

    it("scenariet er billigere (grønt tal): mærket er stadig neutralt — farven hører til tallet", () => {
        const { container } = render(<DeltaObjektiv a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_111_637.94, UDEN_TANK)} />);
        expect(container.querySelectorAll("[data-impact='good']").length).toBeGreaterThan(0);
        expect(maerker(container)).toEqual([["Større end tolerancen", "neutral"]]);
    });

    it("advarslerne beholder deres tone: en forskel inden for tolerancen er stadig et forbehold", () => {
        // Hver kørsel har 100 kr. gab, så en forskel på 50 kr. kan ikke skelnes fra nul.
        const { container } = render(<DeltaObjektiv a={pakke("ref", 3_441_004.22, [], 100)} b={pakke("scen", 3_441_054.22, UDEN_TANK, 100)} />);
        expect(maerker(container)).toEqual([["Inden for solverens tolerance", "advarsel"]]);
    });
});
