// Runde 18, spor logik (frontend-review fund 7): anbefalingens hovedsætning sagde "kan ikke skelnes fra nul", også når
// kortet ved siden af viste Δ i farve som "Større end tolerancen" (T < |Δ| ≤ 2T), og når kun væsentlighedsgrænsen V
// bandt (T < |Δ| ≤ V) — mens begrundelsen (TRIN5.vaesentlighed) sagde det modsatte. Reglerne (2 × T og V,
// viden/anbefalingsregler.json trin 5) er uændrede; kun sætningen siger nu, hvilken der binder.
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { profil, samlNoegletal, type Koersel, type Noegletal } from "./beregn";
import { neutralSaetning, ordnPar, vurder, type Side } from "./anbefaling";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): Noegletal => ({ id: `r18-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as Noegletal);
const VAERK = [
    ind("vaerk", "meta.titel", "\"Testværk\""),
    ind("vaerk", "units.kedel.type", "\"gas_boiler\""), ind("vaerk", "units.kedel.enabled", "true"),
    ind("vaerk", "units.elkedel.type", "\"electric_boiler\""), ind("vaerk", "units.elkedel.enabled", "false"),
    ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "storage.tank.volume_m3", "4000"),
    ind("vaerk", "prices.natural_gas.value", "606.0"), ind("vaerk", "prices.straw.value", "205.0"),
    ind("vaerk", "electricity.electricity_tax", "72.0"), ind("vaerk", "electricity.tariff_consumption.fixed_components.elafgift_net", "72.0"),
    ind("vaerk", "heat_load_params.gaf_mw_per_k", "0.5"),
];
const HELAAR = [ind("scenarie", "_koersel.start", "\"2025-07-01\""), ind("scenarie", "_koersel.slut", "\"2026-06-30\""), ind("scenarie", "_koersel.med_balancering", "false")];
function side(navn: string, objektiv: number, egne: InputRække[], gab = 0): Side {
    const input = [...VAERK, ...HELAAR, ...egne];
    const k = {
        id: navn, scenarie_id: navn, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date("2026-10-16T08:00:00Z"),
        model_commit: "b49aeb0af097be42938b80a0fea6acdd77162836", data_commit: "392992c7fe35992e79fba8d1ba7b91967e8d1481",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv - gab,
    } as Koersel;
    return { k, navn, vaerkNavn: "Testværk", input, samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), profil: profil(k, "Testværk", null, input) };
}
const ref = (objektiv = 30_000_000, gab = 0) => side("ref", objektiv, [], gab);

const KEDEL_FRA = [ind("aendring", "units.kedel.enabled", "false")];

describe("anbefalingens neutrale sætning følger den regel, der binder (r18 fund 7)", () => {
    it("a: T = 1.000 kr., Δ = +1.500 kr. (større end T, højst 2T): ikke 'kan ikke skelnes fra nul' uden forbehold", () => {
        const v = vurder(ordnPar(ref(500_000, 500), side("scen", 501_500, KEDEL_FRA, 500)));
        expect(v.tolerance).toBe(1000);
        expect(v.kategori).toBe("kan_ikke_afgoeres");
        expect(v.saetning).not.toMatch(/men den kan ikke skelnes fra nul/);
        expect(v.saetning).toMatch(/større end solverens tolerance, men højst 2 × tolerancen/);
    });
    it("b: lille T, T < |Δ| ≤ V: 'under væsentlighedsgrænsen', ikke 'kan ikke skelnes fra nul'", () => {
        const v = vurder(ordnPar(ref(30_000_000, 100), side("scen", 30_020_000, KEDEL_FRA, 100)));
        expect(v.kategori).toBe("kan_ikke_afgoeres");
        expect(v.saetning).not.toMatch(/skelnes fra nul/);
        expect(v.saetning).toMatch(/under væsentlighedsgrænsen/);
        expect(v.begrundelse).toMatch(/større end solverens tolerance/);
    });
    it("kontrol: |Δ| ≤ T er stadig 'kan ikke skelnes fra nul'", () => {
        expect(neutralSaetning(800, 1000, 1000)).toMatch(/men den kan ikke skelnes fra nul\.$/);
        const v = vurder(ordnPar(ref(30_000_000, 100_000), side("scen", 30_050_000, KEDEL_FRA, 100_000)));
        expect(v.saetning).toMatch(/kan ikke skelnes fra nul/);
    });
});
