// Runde 17, del I, I4 (TRO-6): balancemarkedets fortegnskrav.
//
// Regelfilen (viden/knapper.json › balancemarkedets_vaerdi › anbefaling.forventet_fortegn, efter modelrepoets
// doc/BUDSTRATEGI.md:56): "≤ 0 — men kun når scenariet ikke har kapacitetsprisgaten i mode 'driven' … Med driven-gate:
// intet fortegnskrav." En driven-gate tvinger en fast blok ind, når gaten er åben, og det kan koste. Før stillede
// anbefaling.ts kravet ubetinget, så en korrekt dyrere kørsel med fast blok fik "Fortegnet kan ikke passe" og ingen
// anbefaling — samme fejltype, som runde 16 rettede for tanken. Leads afgørelse I4: kan modet ikke aflæses af kørslen,
// stilles intet krav. Kravet står altså kun, når det er BEVIST, at gaten ikke er driven (slået fra, eller til i et andet mode).
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { profil, samlNoegletal, type Koersel, type Noegletal } from "./beregn";
import { ordnPar, vurder, type Side } from "./anbefaling";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): Noegletal => ({ id: `r17i-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as Noegletal);

const VINDUE = [ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-07\"")];
function side(navn: string, objektiv: number, vaerk: InputRække[], medBal: boolean): Side {
    const input = [ind("vaerk", "meta.titel", "\"Testværk\""), ...vaerk, ...VINDUE, ind("scenarie", "_koersel.med_balancering", String(medBal))];
    const k = {
        id: navn, scenarie_id: navn, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date("2026-11-30T08:00:00Z"),
        model_commit: "939228aa048563c8498382a79d207c8b03fbda57", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    return { k, navn, vaerkNavn: "Testværk", input, samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), profil: profil(k, "Testværk", null, input) };
}
/** Gaten, som værket har den; `undefined` = feltet står ikke i kørslens input. */
const gate = (enabled?: string, mode?: string) => [
    ...(enabled === undefined ? [] : [ind("vaerk", "balancing.reservation_gate.enabled", enabled)]),
    ...(mode === undefined ? [] : [ind("vaerk", "balancing.reservation_gate.mode", `"${mode}"`)]),
];
/** "Hvad er balancemarkedet værd?": referencen uden, scenariet med balancemarked. Scenariet er 20.000 kr. DYRERE. */
const dyrere = (v: InputRække[]) => ordnPar(side("uden", 1_150_000, v, false), side("med", 1_170_000, v, true));
const UMULIG = /Fortegnet kan ikke passe/;

describe("balancemarkedets fortegnskrav gælder ikke med en driven-gate (I4)", () => {
    it("driven-gate: en dyrere kørsel med fast blok er et resultat, ikke 'kan ikke passe'", () => {
        const p = dyrere(gate("true", "driven"));
        expect(p.knap).toBe("balancemarkedets_vaerdi");
        const v = vurder(p);
        expect(v.begrundelse).not.toMatch(UMULIG);                                       // før: "… forventer ≤ 0 — men kun når …"
        expect(v.kategori).toBe("fraraades");
        expect(v.saetning).toMatch(/dyrere/);
    });
    it("modet kan ikke aflæses (gaten slået til uden mode): intet krav", () => {
        expect(vurder(dyrere(gate("true"))).begrundelse).not.toMatch(UMULIG);
    });
    it("gaten står slet ikke i kørslens input: intet krav", () => {
        expect(vurder(dyrere(gate())).begrundelse).not.toMatch(UMULIG);
    });
    it("bound-gate: kravet står (frie bud inden for blokken kan ikke gøre driften dyrere)", () => {
        const v = vurder(dyrere(gate("true", "bound")));
        expect(v.begrundelse).toMatch(UMULIG);
        expect(v.kategori).toBe("kan_ikke_afgoeres");
    });
    it("gaten slået fra (også med mode driven): kravet står", () => {
        expect(vurder(dyrere(gate("false", "driven"))).begrundelse).toMatch(UMULIG);
        expect(vurder(dyrere(gate("false"))).begrundelse).toMatch(UMULIG);
    });
    it("billigere med driven-gate: anbefalingen som før", () => {
        const p = ordnPar(side("uden", 1_150_000, gate("true", "driven"), false), side("med", 1_130_000, gate("true", "driven"), true));
        const v = vurder(p);
        expect(v.begrundelse).not.toMatch(UMULIG);
        expect(v.kategori).not.toBe("fraraades");
    });
});

// Runde 17, del J, J6 (Codex 5, P3.1): kun de gyldige modes tæller som aflæst. `bound` er altid en øvre grænse (en fast
// blok tvinges aldrig ind), så et aflæst `bound` beviser, at gaten ikke er driven — også uden `enabled` (pinnens standard
// er falsk). En ukendt tekst er ikke aflæst: intet krav.
describe("kun bound og driven tæller som aflæst mode (J6)", () => {
    it("bound uden enabled: kravet står (før: intet krav)", () => {
        const v = vurder(dyrere([ind("vaerk", "balancing.reservation_gate.mode", "\"bound\"")]));
        expect(v.begrundelse).toMatch(UMULIG);
    });
    it("en ukendt tekst som mode, gaten slået til: intet krav (før: kravet stod)", () => {
        expect(vurder(dyrere(gate("true", "fast_blok"))).begrundelse).not.toMatch(UMULIG);
    });
    it("kontrol: slået til med driven, og slået til uden mode (modellens standard driven): intet krav", () => {
        expect(vurder(dyrere(gate("true", "driven"))).begrundelse).not.toMatch(UMULIG);
        expect(vurder(dyrere(gate("true"))).begrundelse).not.toMatch(UMULIG);
    });
});
