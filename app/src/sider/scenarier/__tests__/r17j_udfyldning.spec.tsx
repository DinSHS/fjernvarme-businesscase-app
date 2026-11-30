// Runde 17, del J, J7 (Codex gennemgang 5, P3.2): når en målt varmelast dækker mindst 95 % af kørslens timer, siger
// teksten, at målingerne mangler, og at modellen udfylder dem — ikke at timerne "mangler også i kørslen".
//
// Ved pinnen udfylder modellen små huller i en målt varmelast ved lineær interpolation og kanterne med nærmeste værdi
// (modelrepoets src/data_loader.py:952-967). Henvisningen står i folden Grundlag og antagelser, ikke i teksten.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { tjekVarmelast, type TidsserieInfo } from "../varmelast";
import { PARAMETRE } from "./regnet.testdata";

const LILLE = {
    id: "55555555-5555-4555-8555-555555555556", rolle: "varmelast", navn: "Målt jan 2026 hul 24", sha256: "e".repeat(64),
    sti: "Files/fjv/tidsserier/andeby/hul24.csv", oploesning: "1h", start: "2026-01-01T00:00:00Z", slut: "2026-01-31T23:00:00Z",
    status: "gyldig", aktiv: true, antal_huller: 24,
    validering_json: JSON.stringify({ huller: [["2026-01-12T00:00:00Z", "2026-01-12T23:00:00Z", 24]], huller_fuld: true }),
};

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([LILLE]),
    useKoersler: () => hentet([]),
    useScenarier: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

describe("små huller i en målt varmelast: modellen udfylder dem (J7)", () => {
    it("teksten siger, at målingerne mangler, og at modellen udfylder dem — uden kildehenvisning", () => {
        const f = tjekVarmelast({ type: "aktiv" }, [LILLE as TidsserieInfo], { start: "2026-01-01", slut: "2026-01-31" });
        expect(f.map((x) => x.niveau)).toEqual(["advarsel"]);
        expect(f[0].tekst).toMatch(/24 af kørslens 744 timer/);
        expect(f[0].tekst).toMatch(/modellen udfylder dem/);
        expect(f[0].tekst).not.toMatch(/mangler også i kørslen/);                      // før
        expect(f[0].tekst).not.toMatch(/data_loader|\.py/);
    });
    it("på siden: kilden står i folden Grundlag og antagelser", () => {
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "2026-01-01_2026-01-31"]} gåTil={() => {}} bruger="a@example.org" />);
        const forslag = document.querySelector<HTMLElement>(".fs-forslag")!;
        const grundlag = [...forslag.querySelectorAll("details")].find((d) => /^Grundlag og antagelser$/.test(d.querySelector("summary")?.textContent ?? ""))!;
        expect(grundlag.textContent).toMatch(/src\/data_loader\.py:952-967/);
        const synligt = forslag.cloneNode(true) as HTMLElement;
        synligt.querySelectorAll("details").forEach((d) => d.remove());
        expect(synligt.textContent).toMatch(/modellen udfylder dem/);
        expect(synligt.textContent).not.toMatch(/data_loader/);
    });
    it("uden huller i perioden: ingen linje om udfyldning i folden", () => {
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "2026-01-20_2026-01-31"]} gåTil={() => {}} bruger="a@example.org" />);
        expect(document.querySelector(".fs-forslag")!.textContent).not.toMatch(/data_loader/);
    });
});
