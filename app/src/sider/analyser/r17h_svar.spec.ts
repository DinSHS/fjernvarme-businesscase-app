// Runde 17, del H, H9: Analysers sammenligning bruger samme svar i spørgsmålets retning som *Regnet før*, når parret
// stammer fra et spørgsmål (knappen kendes af Analysers eget rollevalg, anbefaling.ts › ordnPar). Ellers er budskabet
// uændret: uden knap, uden skabelon, eller når dommen ikke er entydig (H4).
import { describe, expect, it } from "vitest";
import { andebyKoersel } from "../scenarier/__tests__/regnet.testdata";
import { sammenligningsSvar } from "./svar";

const ref = andebyKoersel({ objektiv_dkk: 3_441_004.22, best_bound: 3_441_004.22 });
const scen = andebyKoersel({ objektiv_dkk: 3_464_520.18, best_bound: 3_464_520.18 });

describe("svaret foran sammenligningens budskab", () => {
    it("knappen kendes og har en skabelon: svaret i spørgsmålets retning", () => {
        expect(sammenligningsSvar(ref, scen, "tankens_vaerdi")).toBe("Tanken sparer 23.516 kr. i perioden.");
        expect(sammenligningsSvar(scen, ref, "tankens_vaerdi")).toBe("Tanken koster 23.516 kr. ekstra i perioden.");
    });
    it("uden knap eller uden skabelon: intet (budskabet er uændret)", () => {
        expect(sammenligningsSvar(ref, scen, null)).toBeNull();
        expect(sammenligningsSvar(ref, scen, "elafgift")).toBeNull();
    });
    it("en dom, der ikke er entydig (gab ukendt): intet", () => {
        const tidsstop = { ...ref, best_bound: undefined, opnaaet_gap: undefined, solve_status: "time_limit" } as typeof ref;
        expect(sammenligningsSvar(tidsstop, scen, "tankens_vaerdi")).toBeNull();
    });
});
