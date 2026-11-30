// Runde 17, del H, P3.8 (Codex, fjerde gennemgang; leads afgørelse H8): dækningsadvarslen kunne pege på en solprofil, som
// arbejderen erstatter. Med en aktiv solprofil-tidsserie, der dækker 5.–6. oktober 2026, accepterede tjekSolprofil serien,
// mens periodetjekket advarede "perioden ligger uden for, så kørslen stopper", fordi repoets fil slutter 3. oktober.
// Arbejderen lægger den frosne serie på den ene aktive solvarmeenhed (fabric/fjv/byg_case.py › _saet_solprofil). Nu
// tjekkes dækningen på den EFFEKTIVE profil for hver side: repoets fil kun på de aktive enheder, der stadig læser den.
import { describe, expect, it } from "vitest";
import { tjekPeriode, type Ændring } from "../logik";
import type { TidsserieInfo } from "../varmelast";
import { BLADE } from "./regnet.testdata";

const SOL: TidsserieInfo = {
    id: "44444444-4444-4444-8444-444444444444", rolle: "solprofil", navn: "Andeby sol 2026", sha256: "d".repeat(64), status: "gyldig", aktiv: true,
    start: "2026-01-01T00:00:00Z", slut: "2026-12-31T23:00:00Z",
} as TidsserieInfo;
const profil = (sider: { ændringer: Ændring[]; serier: TidsserieInfo[] }[] | undefined) =>
    tjekPeriode("2026-10-05", "2026-10-06", BLADE, { medBalancering: false, idag: "2026-11-26", sider }).fund.filter((f) => /profil/i.test(f.tekst));

describe("dækningen tjekkes på den profil, kørslen faktisk bruger", () => {
    it("aktiv solprofil-tidsserie: repoets fil bruges ikke, ingen advarsel om den", () => {
        expect(profil([{ ændringer: [], serier: [SOL] }])).toEqual([]);                  // før: "… perioden ligger uden for"
    });
    it("kontrol: uden tidsserie læser solvarmen repoets fil, som slutter 3. oktober", () => {
        expect(profil([{ ændringer: [], serier: [] }])).toHaveLength(1);
        expect(profil(undefined)).toHaveLength(1);                                       // uden sider: værkets egne felter (som før)
    });
    it("solvarmen slået fra i scenariet: dens fil læses ikke på den side", () => {
        const f = profil([{ ændringer: [], serier: [] }, { ændringer: [{ type: "disable", sti: "solvarme" }], serier: [] }]);
        expect(f).toHaveLength(1);                                                      // kun referencens side
        expect(profil([{ ændringer: [{ type: "disable", sti: "solvarme" }], serier: [] }])).toEqual([]);
    });
    it("en valgt solprofil i scenariet erstatter også repoets fil", () => {
        expect(profil([{ ændringer: [{ type: "set", sti: "_tidsserie.solprofil", vaerdi_json: JSON.stringify(SOL.id) }], serier: [{ ...SOL, aktiv: false }] }])).toEqual([]);
    });
});
