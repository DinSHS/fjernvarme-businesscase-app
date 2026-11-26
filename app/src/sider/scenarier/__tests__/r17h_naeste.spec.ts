// Runde 17, del H, P3.1 (Codex, fjerde gennemgang; leads afgørelse H4): et nyere, uafklaret match skjulte et ældre gyldigt
// svar. En nyere kørsel af referencen med samme frosne rækker og pins, men uden kendt ønsket gab (oensket_rel_gap = null),
// kom med i kandidaterne; Analysers dom for den var "kan ikke afgøres", og *Regnet før* forsvandt, selv om det ældre par
// stadig kunne bruges. Nu prøves den næste kombination, når den nyeste afvises; et entydigt svar går forud for et usikkert.
import { describe, expect, it } from "vitest";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import { frosset } from "../logik";
import { regnetFør } from "../regnet-foer";
import { andebyKoersel, frosneSider, PINS_NU } from "./regnet.testdata";

const TANK = frosneSider("tankens_vaerdi");
const SCENARIER = [{ id: "sref", vaerk_id: "v1", navn: "ref" }, { id: "sscen", vaerk_id: "v1", navn: "scen", reference_scenarie_id: "sref" }];
const pins = { model: PINS_NU.model_commit, data: PINS_NU.data_commit };
const REF = andebyKoersel({ id: "kref", scenarie_id: "sref", objektiv_dkk: 194_000, best_bound: 194_000, bestilt: new Date(Date.UTC(2026, 10, 20)) });
const SCEN = andebyKoersel({ id: "kscen", scenarie_id: "sscen", objektiv_dkk: 200_000, best_bound: 200_000, bestilt: new Date(Date.UTC(2026, 10, 21)) });
const regel = (kandidater: Koersel[]) => regnetFør({
    kandidater, scenarier: SCENARIER, pins, forventetRef: frosset(TANK.reference), forventetScen: frosset(TANK.scenarie),
    profiler: new Map(kandidater.map((k) => [k.id, k.scenarie_id === "sref" ? TANK.reference : TANK.scenarie])),
});

describe("en nyere, uafklaret kørsel skjuler ikke et ældre gyldigt svar", () => {
    it("nyere reference uden kendt ønsket gab og opløsning: det ældre par svarer", () => {
        const ny = andebyKoersel({ id: "kref2", scenarie_id: "sref", objektiv_dkk: 194_100, best_bound: undefined, oensket_rel_gap: null, oploesning: undefined, bestilt: new Date(Date.UTC(2026, 10, 25)) } as unknown as Partial<Koersel>);
        const r = regel([REF, SCEN, ny]);
        expect(r?.ref.id).toBe("kref");                                                  // før: intet svar
        expect(r?.sikker).toBe(true);
        expect(r?.diff.delta).toBe(6_000);
    });
    it("et entydigt ældre svar går forud for et nyere usikkert", () => {
        const ny = andebyKoersel({ id: "kref2", scenarie_id: "sref", objektiv_dkk: 194_100, best_bound: undefined, opnaaet_gap: undefined, solve_status: "time_limit", bestilt: new Date(Date.UTC(2026, 10, 25)) });
        const r = regel([REF, SCEN, ny]);
        expect(r?.ref.id).toBe("kref");                                                  // før: det usikre nyeste
        expect(r?.sikker).toBe(true);
    });
    it("findes kun usikre par, vises det nyeste usikre", () => {
        const ny = andebyKoersel({ id: "kref2", scenarie_id: "sref", objektiv_dkk: 194_100, best_bound: undefined, opnaaet_gap: undefined, solve_status: "time_limit", bestilt: new Date(Date.UTC(2026, 10, 25)) });
        const r = regel([SCEN, ny]);
        expect(r?.ref.id).toBe("kref2");
        expect(r?.sikker).toBe(false);
    });
});
