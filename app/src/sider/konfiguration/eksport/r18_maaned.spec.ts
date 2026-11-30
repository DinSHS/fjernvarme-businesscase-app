// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): Excel gør en måned skrevet som "2026-03" til en
// dato. Importen (fabric/fjv/arklag.py › _noegle, linje 375-379) læser et serietal i 20000–80000 som datoens måned;
// uploadens forhåndsvisning (lag.ts › læsLag) brugte serietallet som tekst og viste fx
// balancing.availability.afrr.mw_by_month.46082 — et felt, importen aldrig skriver.
// Skrevet FØR rettelsen: stien endte på .46082.
import { describe, expect, it } from "vitest";
import { BALANCEMARKED, læsLag, STI_OVERSKRIFT } from "./lag";
import type { Læstværdi } from "./xlsx";

function fane(nøgle: Læstværdi): Map<string, ReadonlyMap<string, Læstværdi>> {
    return new Map([[BALANCEMARKED, new Map<string, Læstværdi>([
        ["A10", "Månedsloft"], ["A11", STI_OVERSKRIFT], ["B11", "balancing.availability.afrr.mw_by_month.{måned}"],
        ["A12", nøgle], ["B12", 5],
    ])]]);
}

describe("en måned, som Excel har gjort til en dato", () => {
    it("serietallet 46082 (1.3.2026) læses som 2026-03, som importen gør", () => {
        const lag = læsLag(fane(46082));
        expect([...lag.keys()]).toEqual(["balancing.availability.afrr.mw_by_month.2026-03"]);   // før: ….46082
        expect(lag.get("balancing.availability.afrr.mw_by_month.2026-03")?.v).toBe(5);
    });
    it("en dato midt i måneden (15.3.2026 = 46096) og en med klokkeslæt giver også 2026-03", () => {
        expect([...læsLag(fane(46096)).keys()]).toEqual(["balancing.availability.afrr.mw_by_month.2026-03"]);
        expect([...læsLag(fane(46096.75)).keys()]).toEqual(["balancing.availability.afrr.mw_by_month.2026-03"]);
    });
    it("teksten 2026-03 er uændret, og et tal uden for 20000–80000 er ikke en dato", () => {
        expect([...læsLag(fane("2026-03")).keys()]).toEqual(["balancing.availability.afrr.mw_by_month.2026-03"]);
        expect([...læsLag(fane(12)).keys()]).toEqual(["balancing.availability.afrr.mw_by_month.12"]);
    });
});
