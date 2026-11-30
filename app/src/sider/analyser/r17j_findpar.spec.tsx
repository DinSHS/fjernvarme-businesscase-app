// Runde 17, del J, J2 (Codex gennemgang 5, P2.2): findPar må ikke smide ældre færdige kørsler på samme scenarie-id
// væk, før det er afprøvet, om de kan sammenlignes. Den nyeste kørsel, der KAN sammenlignes, vinder.
//
//   Før   findPar beholdt kun seneste færdige kørsel pr. scenarie-id. Med I6-fixturen og SAMME referencescenarie genkørt
//         på revision 2 fik Codex nul par for rev. 1: tank- og balancemarkedsscenariet på rev. 1 stod "ikke parret endnu" i
//         kørselslisten, og Anbefalinger mistede parrene.
//   Nu    Alle færdige kørsler er kandidater; pr. scenarie vælges den nyeste kørsel, der har en sammenlignelig reference.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { findPar, type Side } from "./anbefaling";
import { profil, samlNoegletal, type Koersel, type Noegletal, type Scenarie } from "./beregn";
import { grupper, listeRaekker, type ListeGrundlag } from "./sammensaetning";

const t = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock("./anbefaling-data", () => ({ useAnbefalingsData: () => ({ data: t.data, fejl: undefined, indlæser: false, genindlæs: () => {} }) }));
import Anbefalinger from "./anbefalinger";

afterEach(cleanup);

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
const VAERK = (rev: 1 | 2) => [ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "units.kedel.type", "\"gas_boiler\""), ind("vaerk", "units.kedel.enabled", "true"),
    ind("vaerk", "units.kedel.efficiency", rev === 1 ? "0.95" : "0.9")];
const REF = "Hvad er tanken værd? · reference", SCEN = "Hvad er tanken værd? · scenarie", BAL = "Hvad er balancemarkedet værd for os? · scenarie";
const scenarier = new Map<string, Scenarie>();

function side(id: string, sid: string, navn: string, objektiv: number, rev: 1 | 2, minut: number, o: { uden?: boolean; bal?: boolean; refId?: string } = {}): Side {
    const input = [...VAERK(rev), ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-06\""),
        ind("scenarie", "_koersel.med_balancering", String(!!o.bal)), ...(o.uden ? [ind("aendring", "storage.tank.enabled", "false")] : [])];
    const k = {
        id, scenarie_id: sid, vaerk_id: "v", vaerk_revision: rev, status: "faerdig", kilde: "app", bestilt: new Date(Date.UTC(2026, 10, 30, 9, minut)), bestilt_af: "a@example.org",
        model_commit: "90fb16eb1e2d5aa8e619b5a951b93760fa803985", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    scenarier.set(sid, { id: sid, navn, vaerk_id: "v", arkiveret: false, med_balancering: !!o.bal, reference_scenarie_id: o.refId ?? null } as Scenarie);
    return { k, navn, vaerkNavn: "Andeby", input, profil: profil(k, "Andeby", null, input),
        samlet: samlNoegletal([{ id: `n-${id}`, koersel_id: id, gruppe: "objektiv", noegle: "objektiv_dkk", vaerdi: objektiv } as Noegletal]) };
}
/** Codex' modprøve: SAMME referencescenarie (s-ref) kørt på rev. 1 og igen på rev. 2. */
const SIDER = () => [
    side("ref1", "s-ref", REF, 866_567.72, 1, 1), side("scen1", "s-scen1", SCEN, 867_219.55, 1, 2, { uden: true, refId: "s-ref" }),
    side("bal1", "s-bal1", BAL, 860_000, 1, 3, { bal: true, refId: "s-ref" }),
    side("ref2", "s-ref", REF, 870_000, 2, 10), side("scen2", "s-scen2", SCEN, 871_000, 2, 11, { uden: true, refId: "s-ref" }),
];
const refAf = (sid: string) => scenarier.get(sid)?.reference_scenarie_id ?? null;
const parTekst = (sider: Side[]) => findPar(sider, refAf).map((p) => `${p.scen.k.id}<-${p.ref.k.id}`).sort();

describe("findPar afprøver også ældre kørsler på samme scenarie-id (J2)", () => {
    it("rev. 1-scenarierne parres med rev. 1-kørslen af referencen, rev. 2 med rev. 2", () => {
        expect(parTekst(SIDER())).toEqual(["bal1<-ref1", "scen1<-ref1", "scen2<-ref2"]);          // før: kun scen2<-ref2
    });
    it("rækkefølgen i datasættet ændrer intet", () => {
        expect(parTekst([...SIDER()].reverse())).toEqual(["bal1<-ref1", "scen1<-ref1", "scen2<-ref2"]);
    });
    it("kontrol: et scenarie genkørt på SAMME grundlag giver stadig kun ét par — det nyeste", () => {
        const sider = [...SIDER(), side("scen2b", "s-scen2", SCEN, 871_000, 2, 20, { uden: true, refId: "s-ref" })];
        const p = findPar(sider, refAf).filter((x) => x.scen.k.scenarie_id === "s-scen2");
        expect(p.map((x) => x.scen.k.id)).toEqual(["scen2b"]);
    });
    it("kørselslisten: ingen 'ikke parret endnu' og ingen kørsler uden par", () => {
        const rk = listeRaekker({ sider: SIDER(), scenarier, koder: new Map([["v", "andeby"]]), bekraeft: new Map() } as ListeGrundlag);
        expect(rk.map((r) => r.rolle.tekst).join(" | ")).not.toMatch(/ikke parret endnu/);
        expect(grupper(rk).some((g) => g.type === "uden_par")).toBe(false);
    });
    it("Anbefalinger viser de tre par", () => {
        t.data = { sider: SIDER(), scenarier, koder: new Map([["v", "andeby"]]), referenceScenarie: new Map([...scenarier].map(([id, s]) => [id, s.reference_scenarie_id ?? null])),
            bekraeft: new Map(), tidsserienavne: new Map(), vaerker: new Map() };
        render(<Anbefalinger gåTil={() => {}} />);
        expect(screen.getByText(/^3 par:/)).toBeInTheDocument();                                  // før: "1 par"
        expect([...document.querySelectorAll(".fjv-a-kand-rk")].map((a) => a.getAttribute("href")).sort())
            .toEqual(["#/analyser/sammenlign/ref1/bal1", "#/analyser/sammenlign/ref1/scen1", "#/analyser/sammenlign/ref2/scen2"]);
    });
});
