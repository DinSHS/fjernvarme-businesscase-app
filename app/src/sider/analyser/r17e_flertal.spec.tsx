// Runde 17, del E (leads afgørelse B3): ental og flertal i indledningerne.
//
// Set i slutbillederne af del D: kørselslistens indledning skrev »1 referencer« og »1 enkeltkørsler« — navneordet stod i
// flertal uanset antallet. Samme fejl i de øvrige indledninger, der tæller noget, som kan være ét: scenarielisten
// (»1 scenarier«, og »31 kørseler regner« — entalsformen med -er sat på), røgtestgruppen, emnernes kildehenvisninger,
// værkslistens enheder og lagre.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { flertal } from "@/lib/format";
import { tekstBudskab } from "../information/emneTekst";
import { budskabForTabel } from "../konfiguration/budskaber";
import { oversigtsbudskab } from "../scenarier/oversigt-logik";
import Liste from "./liste";

type Raekke = { id: string; k: { id: string; vaerk_id: string }; side: { vaerkNavn: string }; rolle: { type: string }; oprindelse: { type: string } };
const raekke = (id: string, rolle: string, oprindelse = "app"): Raekke => ({ id, k: { id, vaerk_id: "v" }, side: { vaerkNavn: "Andeby" }, rolle: { type: rolle }, oprindelse: { type: oprindelse } });
const prøve = vi.hoisted(() => ({ raekker: [] as unknown[] }));

vi.mock("./anbefaling-data", () => ({ useAnbefalingsData: () => ({ data: { sider: [] }, fejl: undefined, indlæser: false, genindlæs: () => {} }) }));
vi.mock("./forklaring", () => ({ SammensaetningForklaring: () => null }));
vi.mock("./liste-tabel", () => ({ KoerselTabel: () => null }));
vi.mock("./sammensaetning", async (original) => ({
    ...(await original<typeof import("./sammensaetning")>()),
    listeRaekker: () => prøve.raekker,
    filtrer: (r: unknown[]) => r,
    grupper: () => [{ noegle: "a", type: "par", raekker: prøve.raekker }],
    sorterGrupper: (g: unknown[]) => g,
    eksempel: () => null,
    titelOpslag: () => new Map(),
}));
vi.mock("@/lib/data/frossen-profil", () => ({ useKortFrossenProfil: () => ({ data: new Map() }) }));

afterEach(cleanup);
const indledning = (c: HTMLElement) => c.querySelector('[data-layout="side"] p, header p')?.textContent ?? c.textContent ?? "";

describe("flertal(n, ental, flertal)", () => {
    it("ét er ental; nul og flere er flertal", () => {
        expect([0, 1, 2].map((n) => flertal(n, "reference", "referencer"))).toEqual(["0 referencer", "1 reference", "2 referencer"]);
    });
});

describe("kørselslistens indledning", () => {
    it("én reference og ét scenarie: »1 reference«, »1 scenarie« (før: »1 referencer«)", () => {
        prøve.raekker = [raekke("r", "reference"), raekke("s", "scenarie")];
        const { container } = render(<Liste gåTil={() => {}} />);
        expect(indledning(container)).toContain("2 kørsler: 1 scenarie med en reference, 1 reference, 0 gentagelser og 0 enkeltkørsler.");
    });
    it("én enkeltkørsel og én skjult røgtest: »1 kørsel«, »1 enkeltkørsel«, »1 røgtest er skjult«", () => {
        prøve.raekker = [raekke("e", "enkelt"), raekke("t", "enkelt", "roegtest")];
        const { container } = render(<Liste gåTil={() => {}} />);
        expect(indledning(container)).toContain("1 kørsel: 0 scenarier med en reference, 0 referencer, 0 gentagelser og 1 enkeltkørsel — 1 røgtest er skjult.");
    });
});

describe("de øvrige indledninger", () => {
    it("scenarielisten: »1 scenarie på 1 værk«, »1 kørsel regner«, »2 kørsler regner« (før: »kørseler«)", () => {
        const r = (id: string) => ({ s: { id, vaerk_id: "v" }, vaerk: "Andeby", seneste: undefined, reference: undefined }) as never;
        const k = (status: string) => ({ status }) as never;
        expect(oversigtsbudskab([r("a")], [])).toBe("1 scenarie på 1 værk; 0 har en færdig seneste kørsel, og 0 kan sammenlignes direkte med en reference. Køen er tom.");
        expect(oversigtsbudskab([r("a"), r("b")], [k("koerer")])).toContain("2 scenarier på 1 værk");
        expect(oversigtsbudskab([r("a")], [k("koerer")])).toContain("1 kørsel regner, 0 venter.");
        expect(oversigtsbudskab([r("a")], [k("koerer"), k("startet"), k("koe")])).toContain("2 kørsler regner, 1 venter.");
    });
    it("emnets linje: »1 kildehenvisning«", () => {
        expect(tekstBudskab({ blokke: [], tekst: "Et ord. (Kilde: README.md:1)" })).toMatch(/· 1 kildehenvisning$/);
        expect(tekstBudskab({ blokke: [], tekst: "(Kilde: a) og (Kilder: b, c)" })).toMatch(/· 2 kildehenvisninger$/);
    });
    it("værkslisten: »1 enhed og 1 lager«", () => {
        expect(budskabForTabel([{ enheder: 1, enhederTil: 1, lagre: 1 }])).toBe("I alt 1 enhed og 1 lager på tværs af værkerne.");
        expect(budskabForTabel([{ enheder: 8, enhederTil: 6, lagre: 2 }, undefined])).toBe("I alt 8 enheder og 2 lagre på tværs af værkerne.");
    });
});
