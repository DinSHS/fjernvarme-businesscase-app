// Runde 18, spor logik (frontend-review, øvrige): tankens kapacitet uden e_max_mwh regnede appen med 1,163 kWh/(m³·K),
// men modellen bruger V × RHO_WATER × CP_WATER × ΔT / SEC_PER_HOUR / 1000 = 1000 × 4,186 / 3600 = 1,16278 kWh/(m³·K)
// (modelrepoet ved pin 939228a, src/config.py:22-24 og :571-575). For 5.000 m³ og ΔT 40 K er modellens kapacitet
// 232,56 MWh, appens 232,60: et startindhold på 232,58 MWh sætter modellen til halvfuldt, men advarslen udeblev.
import { describe, expect, it } from "vitest";
import { validerVaerk } from "./validering";
import { LAGER_KAPACITET_FOD, lager } from "./gruppering";

const tank = (e0: string) => new Map([
    ["storage.tank.volume_m3", "5000.0"], ["storage.tank.delta_t_k", "40.0"], ["storage.tank.e_max_mwh", "null"],
    ["storage.tank.e_initial_mwh", e0], ["storage.tank.p_max_charge_mw", "20.0"], ["storage.tank.p_max_discharge_mw", "20.0"],
    ["storage.tank.self_discharge_per_hour", "0.001"],
]);
const halvfuld = (e0: string) => validerVaerk(tank(e0)).filter((f) => f.sti === "storage.tank.e_initial_mwh" && /halvfuldt/.test(f.besked));

describe("tankens kapacitet som modellen regner den (r18)", () => {
    it("232,58 MWh i en tank på 232,556 MWh: advarslen om halvfuldt kommer", () => {
        expect(halvfuld("232.58")).toHaveLength(1);
    });
    it("kontrol: 232,55 MWh er inden for kapaciteten", () => {
        expect(halvfuld("232.55")).toHaveLength(0);
    });
    it("kapaciteten, Konfiguration viser, er modellens", () => {
        const blade = [...tank("100.0")].map(([sti, vaerdi_json]) => ({ sti, rel: sti.slice("storage.tank.".length), vaerdi_json }));
        const l = lager({ sektion: "storage", navn: "tank", blade } as never);
        expect(l.kapacitet).toBeCloseTo((5000 * 1000 * 4.186 * 40) / 3600 / 1000, 9);
    });
    it("advarslen modsiger ikke sig selv: den viste kapacitet er mindre end det viste startindhold", () => {
        const [f] = halvfuld("232.58");
        const [, start, kap] = /startindholdet \(([\d.,]+) MWh\).*kapaciteten \(([\d.,]+) MWh\)/.exec(f.besked)!;
        const somTal = (t: string) => Number(t.replace(",", "."));
        expect(somTal(kap)).toBeLessThan(somTal(start));
        expect(start).toBe("232,58");                          // dansk decimalkomma, som kapaciteten
    });
    it("tabellens fod nævner modellens konstant, så formlen giver det viste tal", () => {
        expect(LAGER_KAPACITET_FOD).toContain("1,16278 kWh/(m³·K)");
        expect(LAGER_KAPACITET_FOD).not.toContain("1,163 ");
    });
});
