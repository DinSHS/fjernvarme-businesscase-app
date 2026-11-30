// Runde 18, spor logik (frontend-review fund 6): pins-tjekket (K3-N4) blev sprunget over ved "Prøv igen" efter et
// fejlet forsøg med en genbrugt reference. NytScenarie sender ikke `genbrug` igen, når tilstanden allerede har en
// reference (NytScenarie.tsx › bekræft), og vagten krævede `input.genbrug?.pins` — så pins blev aldrig sammenlignet,
// og svaret var "Referencen er genbrugt", selv om parret var frosset på forskellige pins.
import { describe, expect, it } from "vitest";
import { opretOgBestilPar, type ParAfhængigheder, type ParInput } from "../par";

const input: ParInput = {
    vaerkId: "v1",
    spørgsmål: "Hvad er tanken værd?",
    forklaring: "Slå alle lagre fra.",
    fælles: { periode_start: "2026-01-05", periode_slut: "2026-01-16", mip_rel_gap: 0.0002, mip_abs_gap: 1000, tidsgraense_s: null },
    reference: { felter: { med_balancering: false, balancing_method: null, ekstra_flag: null, heat_csv: null }, aendringer: [] },
    scenarie: { felter: { med_balancering: false, balancing_method: null, ekstra_flag: null, heat_csv: null }, aendringer: [{ type: "disable", sti: "tank_lav" }] },
};
const REF_PINS = { model: "939228a", data: "106b9fc" };

describe("genbrugt reference: pins kontrolleres også ved 'Prøv igen' (r18 fund 6)", () => {
    it("første forsøg afvises; df-data skifter; andet forsøg uden genbrug i input bestiller en ny reference", async () => {
        const log: string[] = [];
        let n = 0, bestillinger = 0;
        let scenariePins = REF_PINS;
        const deps: ParAfhængigheder = {
            opretScenarie: async (f) => { n += 1; log.push(`opret:${f.navn}`); return { id: `s${n}` }; },
            gemScenarieAendringer: async () => {},
            bestilKoersel: async (id, _b, nøgle) => {
                bestillinger += 1;
                log.push(`bestil:${id}:${nøgle}`);
                if (bestillinger === 1) return { ok: false, afvist: "Du har allerede 3 ventende kørsler." };
                return { ok: true, koersel_id: `k${bestillinger}` };
            },
            frosnePins: async () => scenariePins,
            sætReference: async (id, ref) => { log.push(`reference:${id}->${ref}`); },
        };
        const første = await opretOgBestilPar({ ...input, genbrug: { scenarie_id: "ref-gammel", koersel_id: "k-gammel", pins: REF_PINS } }, "a@b.dk", "N", {}, deps);
        expect(første.ok).toBe(false);
        expect(første.tilstand.refGenbrugt).toBe(true);

        // Imens flytter en df-data-opdatering pins; NytScenarie sender ikke genbrug igen, fordi refScenarieId er sat.
        scenariePins = { model: "939228a", data: "ffffffff" };
        const andet = await opretOgBestilPar(input, "a@b.dk", "N", første.tilstand, deps);
        expect(andet.ok).toBe(true);
        expect(andet.tilstand.pinsTjekket).toBe(true);
        expect(andet.tilstand.pinsUdskiftet).toBe(true);
        expect(andet.tilstand.refGenbrugt).toBe(false);
        expect(log).toContain("bestil:s2:N-r");
        expect(log).toContain("reference:s1->s2");
    });

    it("kontrol: samme pins ved andet forsøg — referencen forbliver genbrugt", async () => {
        let bestillinger = 0;
        const deps: ParAfhængigheder = {
            opretScenarie: async () => ({ id: "s1" }),
            gemScenarieAendringer: async () => {},
            bestilKoersel: async () => (++bestillinger === 1 ? { ok: false, afvist: "nej" } : { ok: true, koersel_id: "k" }),
            frosnePins: async () => REF_PINS,
        };
        const første = await opretOgBestilPar({ ...input, genbrug: { scenarie_id: "ref-gammel", koersel_id: "k-gammel", pins: REF_PINS } }, "a@b.dk", "N", {}, deps);
        const andet = await opretOgBestilPar(input, "a@b.dk", "N", første.tilstand, deps);
        expect(andet.ok).toBe(true);
        expect(andet.tilstand).toMatchObject({ refGenbrugt: true, pinsTjekket: true, refKoerselId: "k-gammel" });
    });
});
