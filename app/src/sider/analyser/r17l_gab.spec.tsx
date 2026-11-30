// Runde 17, del L (Codex gennemgang 6, P2 · J2/J3): kørselslisten mister et gyldigt par ved skift af det ønskede gab.
//
//   Før   Samme referencescenarie, værksrevision, data og periode (5.–6. januar 2026); den ældre reference kørt med 100 kr.
//         i absolut gab, den nyere med 50 kr. Anbefalinger (findPar) parrer balancemarkedet med den ældre og tanken med den
//         nyere — gabet er en del af den direkte sammenlignelighed. Kørselslisten valgte én primær kørsel pr. (værk,
//         revision, data, navn, periode): den ældre reference blev "gentagelse", og balancemarkedet røg til "uden par".
//   Nu    En kørsel, der bærer et gyldigt par (som reference eller scenarie), er altid sin egen primære kørsel og en rod i
//         sit træ; kun kørsler uden par kan være gentagelser.
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { findPar, type Side } from "./anbefaling";
import { profil, samlNoegletal, type Koersel, type Noegletal, type Scenarie } from "./beregn";
import { grupper, listeRaekker, type ListeGrundlag } from "./sammensaetning";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
const VAERK = [ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "units.kedel.type", "\"gas_boiler\""), ind("vaerk", "units.kedel.enabled", "true")];
const REF = "Hvad er tanken værd? · reference", SCEN = "Hvad er tanken værd? · scenarie", BAL = "Hvad er balancemarkedet værd for os? · scenarie";
const scenarier = new Map<string, Scenarie>();

function side(id: string, sid: string, navn: string, objektiv: number, minut: number, absGab: number, o: { uden?: boolean; bal?: boolean; refId?: string } = {}): Side {
    const input = [...VAERK, ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-06\""),
        ind("scenarie", "_koersel.med_balancering", String(!!o.bal)), ...(o.uden ? [ind("aendring", "storage.tank.enabled", "false")] : [])];
    const k = {
        id, scenarie_id: sid, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", kilde: "app", bestilt: new Date(Date.UTC(2026, 10, 30, 9, minut)), bestilt_af: "a@example.org",
        model_commit: "90fb16eb1e2d5aa8e619b5a951b93760fa803985", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: absGab, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    scenarier.set(sid, { id: sid, navn, vaerk_id: "v", arkiveret: false, med_balancering: !!o.bal, reference_scenarie_id: o.refId ?? null } as Scenarie);
    return { k, navn, vaerkNavn: "Andeby", input, profil: profil(k, "Andeby", null, input),
        samlet: samlNoegletal([{ id: `n-${id}`, koersel_id: id, gruppe: "objektiv", noegle: "objektiv_dkk", vaerdi: objektiv } as Noegletal]) };
}
/** Codex' modprøve: samme referencescenarie (s-ref) med 100 kr. og siden 50 kr. i absolut gab. */
const SIDER = () => [
    side("refGl", "s-ref", REF, 866_567.72, 1, 100), side("bal", "s-bal", BAL, 860_000, 2, 100, { bal: true, refId: "s-ref" }),
    side("refNy", "s-ref", REF, 866_560.00, 10, 50), side("scen", "s-scen", SCEN, 867_219.55, 11, 50, { uden: true, refId: "s-ref" }),
];
const grundlag = (sider: Side[]): ListeGrundlag => ({ sider, scenarier, koder: new Map([["v", "andeby"]]), bekraeft: new Map() });

describe("et skift af ønsket gab bevarer begge referencers par i kørselslisten (del L)", () => {
    it("Anbefalingernes par (findPar): balancemarkedet mod den ældre, tanken mod den nyere reference", () => {
        const p = findPar(SIDER(), (x) => scenarier.get(x)?.reference_scenarie_id ?? null).map((x) => `${x.scen.k.id}<-${x.ref.k.id}`).sort();
        expect(p).toEqual(["bal<-refGl", "scen<-refNy"]);
    });
    it("listen: begge referencer er referencer, ingen gentagelser", () => {
        const r = Object.fromEntries(listeRaekker(grundlag(SIDER())).map((x) => [x.k.id, x.rolle.type]));
        expect(r).toEqual({ refGl: "reference", bal: "scenarie", refNy: "reference", scen: "scenarie" });   // før: refGl "gentagelse"
    });
    it("listen: balancemarkedet står i sin references familie, ikke under 'uden par'", () => {
        const gs = grupper(listeRaekker(grundlag(SIDER())));
        const fam = gs.find((g) => g.raekker.some((x) => x.k.id === "bal"))!;
        expect(fam.type).toBe("par");                                                                   // før: "uden_par"
        expect(fam.raekker.map((x) => x.k.id)).toContain("refGl");
        expect(gs.some((g) => g.type === "uden_par")).toBe(false);
    });
    it("kontrol: en reference uden par, kørt igen med samme gab, er stadig en gentagelse", () => {
        const sider = [...SIDER(), side("refNy2", "s-ref", REF, 866_560.00, 20, 50)];
        const r = Object.fromEntries(listeRaekker(grundlag(sider)).map((x) => [x.k.id, x.rolle.type]));
        expect(r.refNy2 === "gentagelse" || r.refNy === "gentagelse").toBe(true);
        expect(r.refGl).toBe("reference");
    });
});
