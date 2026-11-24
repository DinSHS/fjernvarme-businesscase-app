// Runde 16, punkt 5 (UX-gennemgangen 18. november 2026, top 10 nr. 9): "en periode i 2020 accepteres".
//
// df-data (spotpriser og DMI-vejr) begynder 31. december 2022 kl. 23 UTC, så den første hele dato, en kørsel kan
// begynde, er 1. januar 2023. Appen kender dækningen (viden/data_krav.json › maalt_daekning), men periodetjekket
// brugte den ikke: en periode i 2020 gik igennem og fejlede først i regnemotoren.
//
// Målt med run_case.py uændret ved 939228a og df-data 106b9fc (cases/billund_idag.yaml, 24. november 2026):
//   5.–6. januar 2020             exit 1  FileNotFoundError: "Ingen CSV'er fundet for dmi/karup …"
//   31. december 2022 – 1. januar 2023  exit 1  CoverageError: "dmi/karup: dækning mangler … 23/48 buckets"
//   1.–2. januar 2023             exit 0  (objektiv 101.303 kr.)
// Skrevet FØR rettelsen og kørt mod den gamle kode: de tre første tests fejlede (ingen fejl for 2020 og 2022).
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DAEKNING, tjekPeriode, type Blade } from "../logik";

const blade = (o: Record<string, string> = {}): Blade => new Map(Object.entries({ "time.resolution": "\"1h\"", "data.dmi_area": "\"karup\"", ...o }));
const fejl = (start: string | null, slut: string | null, b: Blade = blade()) =>
    tjekPeriode(start, slut, b, { medBalancering: false, idag: "2026-11-24" }).fund.filter((f) => f.niveau === "fejl").map((f) => f.tekst);

describe("en periode før df-datas begyndelse afvises i formularen", () => {
    it("gennemgangens tilfælde: 5.–6. januar 2020 er en fejl, der siger, hvornår data begynder", () => {
        const f = fejl("2020-01-05", "2020-01-06");
        expect(f).toHaveLength(1);                                                     // før: [] — perioden blev accepteret
        expect(f[0]).toMatch(/05-01-2020/);
        expect(f[0]).toMatch(/1\. januar 2023/);
        expect(f[0]).toMatch(/spotpriser og vejr/);
    });
    it("grænsen er datoen: 31. december 2022 afvises, 1. januar 2023 gør ikke (målt i modellen)", () => {
        expect(fejl("2022-12-31", "2023-01-01")).toHaveLength(1);
        expect(fejl("2023-01-01", "2023-01-02")).toEqual([]);
        expect(fejl("2026-01-05", "2026-01-06")).toEqual([]);
    });
    it("også værkets egen periode (ingen datoer i scenariet) tjekkes", () => {
        const gammel = blade({ "time.start": "\"2020-01-01T00:00:00Z\"", "time.end": "\"2020-01-31T23:00:00Z\"" });
        expect(fejl(null, null, gammel)).toHaveLength(1);
        const ny = blade({ "time.start": "\"2025-07-01T00:00:00Z\"", "time.end": "\"2026-06-30T23:00:00Z\"" });
        expect(fejl(null, null, ny)).toEqual([]);
    });
    it("en ugyldig periode får kun sin egen fejl", () => {
        expect(fejl("2020-01-06", "2020-01-05")).toEqual([expect.stringMatching(/ligger før startdatoen/)]);
    });
});

describe("grænsen er appens egen viden, ikke et tal skrevet i hånden", () => {
    it("DAEKNING.dfDataFra = første hele UTC-dato, hvor både spot og vejr findes (viden/data_krav.json › maalt_daekning)", () => {
        const rod = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../..");
        const d = JSON.parse(readFileSync(resolve(rod, "viden/data_krav.json"), "utf8")) as { maalt_daekning: { datasaet: Record<string, { fra_utc: string }> } };
        const fra = Object.entries(d.maalt_daekning.datasaet).filter(([navn]) => /^(spot|dmi)\//.test(navn)).map(([, v]) => Date.parse(v.fra_utc));
        expect(fra.length).toBeGreaterThanOrEqual(6);
        // Den seneste begyndelse blandt spot- og vejrserierne, rundet OP til en hel dato (scenariets datoer begynder kl. 00 UTC).
        const seneste = Math.max(...fra);
        const foersteDato = new Date(Math.ceil(seneste / 86_400_000) * 86_400_000).toISOString().slice(0, 10);
        expect(DAEKNING.dfDataFra).toBe(foersteDato);
        expect(foersteDato).toBe("2023-01-01");
    });
});
