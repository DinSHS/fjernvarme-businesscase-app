// Runde 16, punkt 2 (UX-gennemgangen 18. november 2026, afsnit 3.2 — energikonsulentens tre fund om tekster):
//  (a) næste skridt henviste til en fil, brugeren ikke kan se ("se anbefalingsregler.json → investering");
//  (b) "Kør parret igen med balancemarkedet slået til" blev foreslået for et par, der var regnet med balancemarked;
//  (c) knappen *Ny enhed* kaldte differensen "den årlige driftsbesparelse" — også for 3 døgn.
// Skrevet FØR rettelsen og kørt mod den gamle kode: alle fem tests fejlede.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { profil, samlNoegletal, type Koersel, type Noegletal } from "./beregn";
import { ANNUITET_HREF, ordnPar, vurder, type Side } from "./anbefaling";
import { KNAPPER } from "./anbefaling.data";
import { NaesteSkridt } from "./anbefaling-kort";
import { KNAPPER as SPOERGSMAAL } from "../scenarier/viden.data";
import { overskrifter, parsMarkdown } from "../dokumentation/markdown/parse";
import { DOKUMENTER } from "../dokumentation/dokumenter";

afterEach(cleanup);
const tekster = import.meta.glob("../dokumentation/indhold/**/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): Noegletal => ({ id: `r16t-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as Noegletal);
const VAERK = [
    ind("vaerk", "meta.titel", "\"Testværk\""),
    ind("vaerk", "units.elkedel.type", "\"electric_boiler\""), ind("vaerk", "units.elkedel.enabled", "false"),
    ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "storage.tank.volume_m3", "4000"),
    ind("vaerk", "storage.tank.e_initial_mwh", "0"), ind("vaerk", "storage.tank.self_discharge_per_hour", "0.0005"),
];
function side(navn: string, objektiv: number, egne: InputRække[], medBalance: boolean): Side {
    const input = [...VAERK, ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-07\""),
        ind("scenarie", "_koersel.med_balancering", String(medBalance)), ...egne];
    const k = {
        id: navn, scenarie_id: navn, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date("2026-11-24T08:00:00Z"),
        model_commit: "939228aa048563c8498382a79d207c8b03fbda57", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    return { k, navn, vaerkNavn: "Testværk", input, samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), profil: profil(k, "Testværk", null, input) };
}
/** Gennemgangens par: en ny elkedel, 3 døgn — med eller uden balancemarked i BEGGE kørsler. */
const nyEnhed = (medBalance: boolean) => vurder(ordnPar(side("ref", 1_500_000, [], medBalance), side("ny", 1_131_518, [ind("aendring", "units.elkedel.enabled", "true")], medBalance)));
const udenTank = (medBalance: boolean) => vurder(ordnPar(side("ref", 1_131_518, [], medBalance), side("uden", 1_500_000, [ind("aendring", "storage.tank.enabled", "false")], medBalance)));
const BALANCE = /balancemarkedet slået til/;

describe("(a) næste skridt henviser til et sted i appen, ikke til en fil", () => {
    it("ingen knaps næste skridt nævner en .json-fil", () => {
        const med = Object.entries(KNAPPER).flatMap(([id, k]) => ((k.anbefaling.naeste_skridt as string[] | undefined) ?? []).filter((s) => /\.json/.test(s)).map((s) => `${id}: ${s}`));
        expect(med).toEqual([]);                                                       // før: "ny_enhed: Beregn annuiteten … (se anbefalingsregler.json → investering)"
    });
    it("annuitetens skridt linker til afsnittet i Dokumentation, og afsnittet har formlen", () => {
        const v = nyEnhed(false);
        const skridt = v.naesteSkridt.find((s) => /annuitet/i.test(s));
        expect(skridt).toMatch(/Dokumentation › Metoden bag modellen/);
        const { container } = render(<NaesteSkridt skridt={v.naesteSkridt} vaerkKode="andeby" knap={v.knap} />);
        const link = [...container.querySelectorAll("a")].find((a) => a.textContent === "Se formlen");
        expect(link?.getAttribute("href")).toBe(ANNUITET_HREF);
        // Linket peger på et dokument og en overskrift, der findes — og formlen står under den.
        const [, id, anker] = /^#\/dokumentation\/([^%#]+)(?:%23|#)(.+)$/.exec(ANNUITET_HREF) ?? [];
        const dok = DOKUMENTER.find((d) => d.id === id);
        expect(dok?.titel).toBe("Metoden bag modellen");
        const md = tekster[`../dokumentation/indhold/${dok!.fil}`];
        const o = overskrifter(parsMarkdown(md)).find((x) => x.id === decodeURIComponent(anker));
        expect(o?.tekst).toMatch(/^6a\./);
        const afsnit = md.slice(md.indexOf(`## ${o!.tekst}`)).split(/\n## /)[0];
        expect(afsnit).toMatch(/annuitet A = I × r/);
    });
});

describe("(b) 'kør igen med balancemarkedet' foreslås ikke, når parret er regnet med balancemarked", () => {
    it("ny enhed MED balancemarked i begge kørsler: skridtet er væk (før: foreslået)", () => {
        expect(nyEnhed(true).naesteSkridt.filter((s) => BALANCE.test(s))).toEqual([]);
        expect(nyEnhed(true).naesteSkridt.some((s) => /^Kør helåret/.test(s))).toBe(true);     // de øvrige skridt står
    });
    it("tankens værdi MED balancemarked: skridtet er væk; UDEN balancemarked står det stadig (kontrol)", () => {
        expect(udenTank(true).naesteSkridt.filter((s) => BALANCE.test(s))).toEqual([]);
        expect(udenTank(false).naesteSkridt.filter((s) => BALANCE.test(s))).toHaveLength(1);
        expect(nyEnhed(false).naesteSkridt.filter((s) => BALANCE.test(s))).toHaveLength(1);
    });
});

describe("(c) knappen 'Ny enhed' kalder ikke en periodes differens for årlig", () => {
    it("forklaringen siger periodens driftsbesparelse; årlig er den kun for et helt år", () => {
        const f = SPOERGSMAAL.find((k) => k.id === "ny_enhed")!.forklaring;
        expect(f).not.toMatch(/Differensen er den årlige driftsbesparelse/);
        expect(f).toMatch(/driftsbesparelsen i perioden/);
        expect(f).toMatch(/helt år/);
    });
});
