// Runde 17, del I, I5 (ekstra test N4): en varmelast med et hul i kørslens periode spærrer knappen, før der klikkes.
//
//   Før   En målt januarserie med 48 manglende timer (12.–13. januar) og perioden 12.–13. januar: siden sagde kun
//         "Tidsserien … har 48 huller", og »Bekræft og kør begge« var aktiv. Først backenden afviste: "dækker kun 0 % af
//         perioden (2026-01-01–2026-01-31)" — seriens periode, ikke kørslens. Klienten regnede kun dækningen ud fra
//         seriens første og sidste time; hullernes placering (validering_json.huller) læste den ikke.
//   Nu    Som solprofilen (C2): samme regel som backendens manglendeTimer (timer uden for serien + hullerne i kørslens
//         akse), under 95 % er en fejl, der spærrer knappen, og beskeden nævner kørslens periode.
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Afvisning, bygFrossetInput, type TidsserieRad } from "../../../../rayfin/functions/src/logik";
import Scenarier from "../index";
import type { Blade, Scenariefelter } from "../logik";
import { nulstilParbestillinger } from "../parbestilling";
import { tjekVarmelast, type TidsserieInfo } from "../varmelast";
import { PARAMETRE } from "./regnet.testdata";

const HUL = {
    id: "55555555-5555-4555-8555-555555555555", rolle: "varmelast", navn: "Målt jan 2026 hul 48", sha256: "e".repeat(64),
    sti: "Files/fjv/tidsserier/andeby/hul.csv", oploesning: "1h", start: "2026-01-01T00:00:00Z", slut: "2026-01-31T23:00:00Z",
    status: "gyldig", aktiv: true, antal_huller: 48,
    validering_json: JSON.stringify({ start: "2026-01-01T00:00:00Z", slut: "2026-01-31T23:00:00Z", huller: [["2026-01-12T00:00:00Z", "2026-01-13T23:00:00Z", 48]], huller_fuld: true }),
};
const tjek = (start: string, slut: string, s = HUL) => tjekVarmelast({ type: "aktiv" }, [s as TidsserieInfo], { start, slut });

// Backendens dom (den betroede logik, uændret) over samme serie og periode.
const blade: Blade = new Map(PARAMETRE.map((p) => [p.sti, p.vaerdi_json]));
const felter = (start: string, slut: string): Scenariefelter => ({
    periode_start: start, periode_slut: slut, med_balancering: false, balancing_method: null, mip_rel_gap: 0.0002, mip_abs_gap: 100,
    tidsgraense_s: null, ekstra_flag: null, heat_csv: null,
});
const rad = (s: typeof HUL): TidsserieRad => ({ id: s.id, rolle: s.rolle, navn: s.navn, sha256: s.sha256, sti: s.sti, oploesning: s.oploesning, start: s.start, slut: s.slut, aktiv: s.aktiv, validering_json: s.validering_json } as TidsserieRad);
function backend(start: string, slut: string): string | null {
    try { bygFrossetInput([...blade].map(([sti, vaerdi_json]) => ({ sti, vaerdi_json })), [], felter(start, slut), {}, [rad(HUL)]); return null; }
    catch (e) { if (e instanceof Afvisning) return e.message; throw e; }
}

describe("varmelastens huller i kørslens periode (I5)", () => {
    it("N4's tilfælde, 12.–13. januar: en fejl før klik, med kørslens periode — og backenden afviser også", () => {
        expect(backend("2026-01-12", "2026-01-13")).toMatch(/dækker kun 0 %/);
        const f = tjek("2026-01-12", "2026-01-13");
        expect(f.map((x) => x.niveau)).toContain("fejl");                                 // før: kun en advarsel om 48 huller
        const fejl = f.find((x) => x.niveau === "fejl")!.tekst;
        expect(fejl).toMatch(/12-01-2026 – 13-01-2026/);                                   // kørslens periode
        expect(fejl).toMatch(/48 af kørslens 48 timer/);
        expect(fejl).not.toMatch(/31-01-2026|2026-01-31/);                                 // ikke seriens periode
    });
    it("hele januar: 48 af 744 timer mangler (93 %) — under 95 %, fejl begge steder", () => {
        expect(backend("2026-01-01", "2026-01-31")).toMatch(/dækker kun 93 %/);
        expect(tjek("2026-01-01", "2026-01-31").find((x) => x.niveau === "fejl")?.tekst).toMatch(/48 af kørslens 744 timer/);
    });
    it("et hul under 5 % af perioden: advarsel, ingen fejl — og backenden fryser", () => {
        // 1. jan – 28. feb er uden for serien efter 31. jan; brug i stedet en serie med ét hul på 24 timer i 1.–31. januar.
        const lille = { ...HUL, antal_huller: 24, validering_json: JSON.stringify({ huller: [["2026-01-12T00:00:00Z", "2026-01-12T23:00:00Z", 24]], huller_fuld: true }) };
        const f = tjek("2026-01-01", "2026-01-31", lille);
        expect(f.map((x) => x.niveau)).toEqual(["advarsel"]);
        expect(f[0].tekst).toMatch(/24 af kørslens 744 timer/);
    });
    it("hullet ligger uden for kørslens periode: intet fund", () => {
        expect(backend("2026-01-20", "2026-01-31")).toBeNull();
        expect(tjek("2026-01-20", "2026-01-31")).toEqual([]);
    });
    it("hullernes placering er ukendt (listen afkortet): advarsel om, at backenden afgør det — ingen fejl", () => {
        const ukendt = { ...HUL, validering_json: JSON.stringify({ huller: [], huller_fuld: false }) };
        const f = tjek("2026-01-20", "2026-01-31", ukendt);
        expect(f.map((x) => x.niveau)).toEqual(["advarsel"]);
    });
});

// ---- På siden: knappen er spærret, før der klikkes.
const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([HUL]),
    useKoersler: () => hentet([]),
    useScenarier: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

describe("på spørgsmålssiden (I5)", () => {
    it("»Regn begge (2 kørsler)« er spærret med perioden 12.–13. januar og den aktive serie med hullet", () => {
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "2026-01-12_2026-01-13"]} gåTil={() => {}} bruger="a@example.org" />);
        const forslag = document.querySelector<HTMLElement>(".fs-forslag")!;
        expect(within(forslag).getByRole("button", { name: "Regn begge (2 kørsler)" })).toBeDisabled();   // før: aktiv
        expect(forslag.textContent).toMatch(/kørslens 48 timer/);
    });
    it("samme serie med perioden 20.–31. januar: knappen er aktiv", () => {
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "2026-01-20_2026-01-31"]} gåTil={() => {}} bruger="a@example.org" />);
        const forslag = document.querySelector<HTMLElement>(".fs-forslag")!;
        expect(within(forslag).getByRole("button", { name: "Regn begge (2 kørsler)" })).toBeEnabled();
    });
});
