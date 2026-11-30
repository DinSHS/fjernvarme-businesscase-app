// Runde 18, spor logik: rettelser fra frontend-reviewet (noter_ekspert/r18_ultracode_frontend.md).
import { describe, expect, it } from "vitest";
import { fjernObjekt } from "./redigering";

describe("fjern enhed — budloftet matches på præcis sti (r18 fund 1)", () => {
    it("at fjerne vp sletter ikke budloftet for vp_ny", () => {
        const blade = [
            { sti: "units.vp.p_max_heat", vaerdi_json: "1.0" },
            { sti: "units.vp_ny.p_max_heat", vaerdi_json: "1.0" },
            { sti: "balancing.ancillary_caps.per_unit_mw.vp", vaerdi_json: "2.0" },
            { sti: "balancing.ancillary_caps.per_unit_mw.vp_ny", vaerdi_json: "3.0" },
            { sti: "balancing.ancillary_caps.per_unit_market_mw.vp.afrr", vaerdi_json: "1.0" },
            { sti: "balancing.ancillary_caps.per_unit_market_mw.vp_ny.afrr", vaerdi_json: "1.0" },
        ].map((b) => ({ ...b, sektion: b.sti.split(".")[0] }));
        const f = fjernObjekt("units", "vp", blade);
        expect(f.medslettes.sort()).toEqual([
            "balancing.ancillary_caps.per_unit_market_mw.vp.afrr",
            "balancing.ancillary_caps.per_unit_mw.vp",
        ]);
        expect(f.ændringer.map((æ) => æ.sti)).not.toContain("balancing.ancillary_caps.per_unit_mw.vp_ny");
    });
});
