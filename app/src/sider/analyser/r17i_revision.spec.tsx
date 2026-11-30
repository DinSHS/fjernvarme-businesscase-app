// Runde 17, del I, I6 (ekstra test N2): en kørsel på en anden værksrevision er ikke en gentagelse.
//
// Trin i den ekstra test: tankparret og balancemarkedsscenariet på revision 1, en ændring af værket (revision 2) og
// tankparret igen på revision 2. Kørselslisten (grupperet pr. spørgsmål) kaldte rev. 1-referencen og rev. 1-scenariet
// "Gentagelse af samme scenarie og periode" under rev. 2-parret, og balancemarkedsscenariet røg til "Kørsler uden
// sammenligningspar", selv om rev. 1-referencen er sammenlignelig med det. Anbefalingssiden parrede dem rigtigt (4 par).
// Reglen var "samme værk, navn og periode" — parflowet giver alle par af samme spørgsmål samme navne. Fund 3.3 i en ny
// form: perioden indgik, revisionen ikke.
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import type { Side } from "./anbefaling";
import { profil, samlNoegletal, type Koersel, type Noegletal, type Scenarie } from "./beregn";
import { grupper, listeRaekker, type ListeGrundlag } from "./sammensaetning";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
/** Værket i to revisioner: revision 2 har en anden virkningsgrad på kedlen. */
const VAERK = (rev: 1 | 2) => [ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "units.kedel.type", "\"gas_boiler\""), ind("vaerk", "units.kedel.enabled", "true"),
    ind("vaerk", "units.kedel.efficiency", rev === 1 ? "0.95" : "0.9")];
const REF = "Hvad er tanken værd? · reference", SCEN = "Hvad er tanken værd? · scenarie", BAL = "Hvad er balancemarkedet værd for os? · scenarie";
const scenarier = new Map<string, Scenarie>();

function side(id: string, navn: string, objektiv: number, rev: 1 | 2, minut: number, o: { uden?: boolean; bal?: boolean; refId?: string } = {}): Side {
    const input = [...VAERK(rev), ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-06\""),
        ind("scenarie", "_koersel.med_balancering", String(!!o.bal)), ...(o.uden ? [ind("aendring", "storage.tank.enabled", "false")] : [])];
    const sid = `s-${id}`;
    const k = {
        id, scenarie_id: sid, vaerk_id: "v", vaerk_revision: rev, status: "faerdig", kilde: "app", bestilt: new Date(Date.UTC(2026, 10, 30, 9, minut)), bestilt_af: "a@example.org",
        model_commit: "90fb16eb1e2d5aa8e619b5a951b93760fa803985", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    scenarier.set(sid, { id: sid, navn, vaerk_id: "v", arkiveret: false, med_balancering: !!o.bal, reference_scenarie_id: o.refId ?? null } as Scenarie);
    return { k, navn, vaerkNavn: "Andeby", input, profil: profil(k, "Andeby", null, input),
        samlet: samlNoegletal([{ id: `n-${id}`, koersel_id: id, gruppe: "objektiv", noegle: "objektiv_dkk", vaerdi: objektiv } as Noegletal]) };
}
const N2 = () => [
    side("ref1", REF, 866_567.72, 1, 1), side("scen1", SCEN, 867_219.55, 1, 2, { uden: true, refId: "s-ref1" }),
    side("bal1", BAL, 860_000, 1, 3, { bal: true, refId: "s-ref1" }),
    side("ref2", REF, 870_000, 2, 10), side("scen2", SCEN, 871_000, 2, 11, { uden: true, refId: "s-ref2" }),
];
const grundlag = (sider: Side[]): ListeGrundlag => ({ sider, scenarier, koder: new Map([["v", "andeby"]]), bekraeft: new Map() });

describe("en anden værksrevision er ikke en gentagelse (I6)", () => {
    it("rev. 1- og rev. 2-parret har hver sin reference og sit scenarie; ingen gentagelser", () => {
        const r = Object.fromEntries(listeRaekker(grundlag(N2())).map((x) => [x.k.id, x.rolle.type]));
        expect(r).toEqual({ ref1: "reference", scen1: "scenarie", bal1: "scenarie", ref2: "reference", scen2: "scenarie" });   // før: ref1, scen1 "gentagelse"
    });
    it("balancemarkedsscenariet beholder sit par med rev. 1-referencen (før: 'Kørsler uden sammenligningspar')", () => {
        const gs = grupper(listeRaekker(grundlag(N2())));
        const bal = gs.find((g) => g.raekker.some((x) => x.k.id === "bal1"))!;
        expect(bal.type).toBe("par");
        expect(bal.raekker.map((x) => x.k.id)).toEqual(expect.arrayContaining(["ref1", "scen1", "bal1"]));
        expect(gs.filter((g) => g.type === "par")).toHaveLength(2);
        expect(gs.some((g) => g.type === "uden_par")).toBe(false);
    });
    it("kontrol: samme scenarie igen på SAMME revision og periode er stadig en gentagelse", () => {
        const sider = [...N2(), { ...side("ref2igen", REF, 870_000, 2, 20), k: { ...side("ref2igen", REF, 870_000, 2, 20).k, scenarie_id: "s-ref2" } }];
        const r = Object.fromEntries(listeRaekker(grundlag(sider)).map((x) => [x.k.id, x.rolle.type]));
        expect([r.ref2, r.ref2igen].sort()).toEqual(["gentagelse", "reference"]);
        expect(r.ref1).toBe("reference");
    });
});
