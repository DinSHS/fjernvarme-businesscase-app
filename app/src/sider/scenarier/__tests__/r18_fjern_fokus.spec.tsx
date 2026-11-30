// Runde 18, efterprøvningen af fokusrettelsen (2151dff): nøglen `${ændret}|${gemmer}` skiftede også, når man
// trykkede "Fjern" på en ændringsrække, og fjernelsen var den første rettelse (ændret false -> true) eller bragte
// kladden tilbage til start (true -> false). Fjern-knappen forsvinder, fokus er tabt, og krogen flyttede det til
// "Gem ændringer" hhv. "Oversigten" i sidehovedet — et Enter på Oversigten navigerer væk fra kladden. Ved de næste
// fjernelser faldt fokus til <body>. Nu lander fokus på "Tilføj ændring" i listen, og Gem/Fortryd-nøglen skifter kun
// ved Gem og Fortryd. Skrevet FØR rettelsen: fokus endte på Oversigten hhv. Gem ændringer.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Scenarie } from "../../../../rayfin/data/Scenarie";
import type { ScenarieAendring } from "../../../../rayfin/data/ScenarieAendring";
import ScenarieSide from "../ScenarieSide";

vi.setConfig({ testTimeout: 20_000 });
const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [vaerdi_json]]) => ({ sti, vaerdi_json, bekraeft: false }));
const STI = PARAMETRE.find((p) => /^-?\d+(\.\d+)?$/.test(p.vaerdi_json ?? "") && !p.sti.startsWith("_"))!.sti;
const SCENARIE = {
    id: "s1", vaerk_id: "v1", navn: "Prøve", beskrivelse: null, arkiveret: false, periode_start: null, periode_slut: null,
    med_balancering: false, balancing_method: null, mip_rel_gap: null, mip_abs_gap: null, tidsgraense_s: null, ekstra_flag: null, heat_csv: null,
    oprettet: new Date(Date.UTC(2026, 10, 18)), oprettet_af: "a@example.org",
} as unknown as Scenarie;
const data = vi.hoisted(() => ({ aendringer: [] as unknown[] }));

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useHent: () => hentet(undefined),
    useScenarie: () => hentet(SCENARIE),
    useScenarieAendringer: () => hentet(data.aendringer),
    useScenarier: () => hentet([SCENARIE]),
    useVaerker: () => hentet([{ id: "v1", navn: "Andeby", kode: "andeby", revision: 1, kopieret_fra_id: null }]),
    useVaerkParametre: () => hentet(PARAMETRE),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet([]),
    useKoerselStatus: (k: unknown[] | undefined) => k ?? [],
    useKoerselStatusAf: () => new Map(),
    useNoegletal: () => hentet([]),
    useMotor: () => hentet(null),
}));
vi.mock("@/lib/data/opdatering", () => ({ opdaterAlt: vi.fn() }));
afterEach(cleanup);

const fokus = () => document.activeElement;
function vis(aendringer: Partial<ScenarieAendring>[]) {
    data.aendringer = aendringer;
    render(<ScenarieSide sti={["s1"]} gåTil={() => {}} bruger="a@example.org" />);
}

describe("Fjern på en ændringsrække flytter ikke fokus til sidehovedet", () => {
    it("første rettelse (ændret false -> true): fokus på Tilføj ændring, ikke Gem ændringer", () => {
        vis([{ id: "a1", scenarie_id: "s1", type: "set", sti: STI, vaerdi_json: "1", raekkefoelge: 1 }]);
        const fjern = screen.getByRole("button", { name: "Fjern" });
        fjern.focus();
        act(() => { fireEvent.click(fjern); });
        expect(screen.queryByRole("button", { name: "Fjern" })).toBeNull();
        expect(fokus()).not.toBe(screen.getByRole("button", { name: "Gem ændringer" }));   // før: Gem ændringer
        expect(fokus()).toBe(screen.getByRole("button", { name: "Tilføj ændring" }));
    });
    it("tilbage til start (ændret true -> false): fokus på Tilføj ændring, ikke Oversigten", () => {
        vis([]);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Tilføj ændring" })); });
        const fjern = screen.getByRole("button", { name: "Fjern" });
        fjern.focus();
        act(() => { fireEvent.click(fjern); });
        expect(fokus()).not.toBe(screen.getByRole("button", { name: "Oversigten" }));       // før: Oversigten
        expect(fokus()).toBe(screen.getByRole("button", { name: "Tilføj ændring" }));
    });
    it("Fortryd flytter stadig fokus (Gem er slået fra uden ændringer -> Oversigten)", () => {
        vis([]);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Tilføj ændring" })); });
        const fortryd = screen.getByRole("button", { name: "Fortryd" });
        fortryd.focus();
        act(() => { fireEvent.click(fortryd); });
        expect(fokus()).toBe(screen.getByRole("button", { name: "Oversigten" }));
    });
});
