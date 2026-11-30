// Runde 17, del J, J3 (Codex gennemgang 5, P2.3): gentagelsesnøglen tager de FROSNE data med, ikke kun revisionen.
//
//   Før   Nøglen var værk, revision, navn og periode. At aktivere en målt varmelast ændrer ingen værksrevision: med
//         syntetisk last og dernæst målt last på rev. 1 (5.–6. januar 2026, samme scenarienavne) blev de to syntetiske
//         kørsler "gentagelser", og balancemarkedsscenariet røg til "uden par", selv om det har sin sammenlignelige
//         reference.
//   Nu    Nøglen har også de frosne tidsseriers kilde (sha256 for varmelast og solprofil, en repo-fil eller syntesen) og
//         kørslens pins (model og df-data).
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { findPar, type Side } from "./anbefaling";
import { profil, samlNoegletal, type Koersel, type Noegletal, type Scenarie } from "./beregn";
import { grupper, listeRaekker, type ListeGrundlag } from "./sammensaetning";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
const VAERK = [ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "units.kedel.type", "\"gas_boiler\""), ind("vaerk", "units.kedel.enabled", "true")];
const REF = "Hvad er tanken værd? · reference", SCEN = "Hvad er tanken værd? · scenarie", BAL = "Hvad er balancemarkedet værd for os? · scenarie";
const MAALT = JSON.stringify({ id: "77777777-7777-4777-8777-777777777777", sha256: "a".repeat(64) });
const scenarier = new Map<string, Scenarie>();

function side(id: string, navn: string, objektiv: number, minut: number, last: "syntetisk" | "maalt", o: { uden?: boolean; bal?: boolean; refId?: string; sid?: string } = {}): Side {
    const input = [...VAERK, ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-06\""),
        ind("scenarie", "_koersel.med_balancering", String(!!o.bal)),
        ind("scenarie", "_koersel.tidsserie.varmelast", last === "maalt" ? MAALT : "\"syntetisk\""),
        ...(o.uden ? [ind("aendring", "storage.tank.enabled", "false")] : [])];
    const sid = o.sid ?? `s-${id}`;
    const k = {
        id, scenarie_id: sid, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", kilde: "app", bestilt: new Date(Date.UTC(2026, 10, 30, 9, minut)), bestilt_af: "a@example.org",
        model_commit: "90fb16eb1e2d5aa8e619b5a951b93760fa803985", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    scenarier.set(sid, { id: sid, navn, vaerk_id: "v", arkiveret: false, med_balancering: !!o.bal, reference_scenarie_id: o.refId ?? null } as Scenarie);
    return { k, navn, vaerkNavn: "Andeby", input, profil: profil(k, "Andeby", null, input),
        samlet: samlNoegletal([{ id: `n-${id}`, koersel_id: id, gruppe: "objektiv", noegle: "objektiv_dkk", vaerdi: objektiv } as Noegletal]) };
}
/** Codex' forløb: tankparret og balancemarkedsscenariet med syntetisk last; så aktiveres en målt serie (ingen ny
 *  værksrevision), og de SAMME to scenarier (s-ref, s-scen) regnes igen. */
const SIDER = () => [
    side("refS", REF, 866_567.72, 1, "syntetisk", { sid: "s-ref" }), side("scenS", SCEN, 867_219.55, 2, "syntetisk", { uden: true, refId: "s-ref", sid: "s-scen" }),
    side("balS", BAL, 860_000, 3, "syntetisk", { bal: true, refId: "s-ref" }),
    side("refM", REF, 880_000, 10, "maalt", { sid: "s-ref" }), side("scenM", SCEN, 881_929, 11, "maalt", { uden: true, refId: "s-ref", sid: "s-scen" }),
];
const grundlag = (sider: Side[]): ListeGrundlag => ({ sider, scenarier, koder: new Map([["v", "andeby"]]), bekraeft: new Map() });

describe("gentagelsesnøglen tager de frosne data med (J3)", () => {
    it("syntetisk og målt varmelast på samme revision: hver sin reference og sit scenarie, ingen gentagelser", () => {
        const r = Object.fromEntries(listeRaekker(grundlag(SIDER())).map((x) => [x.k.id, x.rolle.type]));
        expect(r).toEqual({ refS: "reference", scenS: "scenarie", balS: "scenarie", refM: "reference", scenM: "scenarie" });   // før: refS, scenS "gentagelse"
    });
    it("findPar: ét par pr. frosne data — tankparret med syntetisk og med målt last, og balancemarkedet mod den syntetiske", () => {
        const p = findPar(SIDER(), (x) => scenarier.get(x)?.reference_scenarie_id ?? null).map((x) => `${x.scen.k.id}<-${x.ref.k.id}`).sort();
        expect(p).toEqual(["balS<-refS", "scenM<-refM", "scenS<-refS"]);
    });
    it("balancemarkedsscenariet beholder sit par med den syntetiske reference (før: 'uden par')", () => {
        const gs = grupper(listeRaekker(grundlag(SIDER())));
        expect(gs.find((g) => g.raekker.some((x) => x.k.id === "balS"))!.type).toBe("par");
        expect(gs.some((g) => g.type === "uden_par")).toBe(false);
    });
    it("kontrol: samme scenarie igen med SAMME frosne last er stadig en gentagelse", () => {
        const sider = [...SIDER(), side("refM2", REF, 880_000, 20, "maalt", { sid: "s-ref" })];
        const r = Object.fromEntries(listeRaekker(grundlag(sider)).map((x) => [x.k.id, x.rolle.type]));
        expect([r.refM, r.refM2].sort()).toEqual(["gentagelse", "reference"]);
        expect(r.refS).toBe("reference");
    });
});
