// Runde 18, spor logik (frontend-review, øvrige): Sammensætningen kaldte en periode på 364 døgn "helår", mens
// anbefalingen først regner en periode som et år fra HELAAR_DOEGN (365, viden/anbefalingsregler.json:96 — appens egen
// regel; modelrepoets helår er 1. juli 2025 – 30. juni 2026 = 365 døgn). Samme grænse begge steder.
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { profil, samlNoegletal, type Koersel, type Noegletal } from "./beregn";
import { doegn, HELAAR_DOEGN, type Side } from "./anbefaling";
import { periodeLaengde } from "./sammensaetning";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): Noegletal => ({ id: `r18h-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as Noegletal);
const VAERK = [
    ind("vaerk", "meta.titel", "\"Testværk\""),
    ind("vaerk", "units.kedel.type", "\"gas_boiler\""), ind("vaerk", "units.kedel.enabled", "true"),
    ind("vaerk", "units.elkedel.type", "\"electric_boiler\""), ind("vaerk", "units.elkedel.enabled", "false"),
    ind("vaerk", "storage.tank.enabled", "true"), ind("vaerk", "storage.tank.volume_m3", "4000"),
    ind("vaerk", "prices.natural_gas.value", "606.0"), ind("vaerk", "prices.straw.value", "205.0"),
    ind("vaerk", "electricity.electricity_tax", "72.0"), ind("vaerk", "electricity.tariff_consumption.fixed_components.elafgift_net", "72.0"),
    ind("vaerk", "heat_load_params.gaf_mw_per_k", "0.5"),
];
function side(slut: string): Side {
    const navn = "s", objektiv = 1_000_000, gab = 0;
    const input = [...VAERK, ind("scenarie", "_koersel.start", "\"2025-07-01\""), ind("scenarie", "_koersel.slut", JSON.stringify(slut)), ind("scenarie", "_koersel.med_balancering", "false")];
    const k = {
        id: navn, scenarie_id: navn, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date("2026-10-16T08:00:00Z"),
        model_commit: "b49aeb0af097be42938b80a0fea6acdd77162836", data_commit: "392992c7fe35992e79fba8d1ba7b91967e8d1481",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv - gab,
    } as Koersel;
    return { k, navn, vaerkNavn: "Testværk", input, samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), profil: profil(k, "Testværk", null, input) };
}

describe("helår i Sammensætningen følger HELAAR_DOEGN (r18)", () => {
    it("364 døgn er ikke et helår", () => {
        const s = side("2026-06-29");
        expect(doegn(s.profil)).toBe(364);
        expect(periodeLaengde(s)).toBe("364 døgn");
    });
    it("kontrol: 1. juli 2025 – 30. juni 2026 er et helår", () => {
        const s = side("2026-06-30");
        expect(doegn(s.profil)).toBe(HELAAR_DOEGN);
        expect(periodeLaengde(s)).toBe("helår");
    });
});
