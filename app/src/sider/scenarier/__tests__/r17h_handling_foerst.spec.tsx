// Runde 17, del H, P3.5 (Codex, fjerde gennemgang; leads afgørelse H7): hovedhandlingen lå mere end en skærmhøjde under
// spørgsmålet på en smal telefon. Ved 320 × 568 lå *Se svaret* 753 px under tankspørgsmålet og *Bekræft og kør begge* 623 px
// under indtægtsmetoden (målt igen med R8 i layout.mjs, som nu måler ved 320 px med telefonens højde og et spørgsmål i en
// fold). Nu står handlingen lige efter sætningen (og svaret, hvis spørgsmålet er regnet før) — før Som i dag/Ændret og
// detaljelisten. Placeringen i pixel måles af R8; her står rækkefølgen i dokumentet.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { andebyKoersel, frosneSider, PARAMETRE, PINS_NU } from "./regnet.testdata";

const TANK = frosneSider("tankens_vaerdi");
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
const data = vi.hoisted(() => ({ kørsler: [] as unknown[] }));
const hentet = <T,>(d: T) => ({ data: d, fejl: undefined, indlæser: false, genindlæs: () => {} });
const profil = (id: string): InputRække[] => (id === "kref" ? TANK.reference : id === "kscen" ? TANK.scenarie : []);
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useScenarier: () => hentet([{ id: "sref", vaerk_id: "v1", navn: "ref" }, { id: "sscen", vaerk_id: "v1", navn: "scen", reference_scenarie_id: "sref" }]),
    useKoersler: (f: { vaerkId?: string }) => hentet(f.vaerkId ? data.kørsler : []),
    useKoerselInput: (id: string | undefined) => hentet(id ? profil(id) : undefined),
    useMotor: () => hentet(PINS_NU),
}));
vi.mock("@/lib/data/frossen-profil", async (original) => ({
    ...(await original<typeof import("@/lib/data/frossen-profil")>()),
    useKortFrossenProfil: (ids: readonly string[] | undefined) => hentet(ids ? new Map(ids.map((id) => [id, profil(id)])) : undefined),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const før = (a: Element | null, b: Element | null) => !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const hovedknap = () => document.querySelector(".fs-forslag .fjv-knap:not([data-variant])");

describe("hovedhandlingen står før Som i dag/Ændret og detaljelisten", () => {
    it("ikke regnet før: Regn begge står lige efter sætningen", () => {
        data.kørsler = [];
        render(<Scenarier sti={["nyt", "andeby", "indtaegtsmetode", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        const knap = hovedknap();
        expect(knap?.textContent).toMatch(/Regn (begge|scenariet)/);
        expect(før(document.querySelector(".fs-forslag .fjv-kort-budskab"), knap)).toBe(true);
        expect(før(knap, document.querySelector(".fs-forslag .fs-to"))).toBe(true);            // før: boksene stod først
        expect(før(knap, document.querySelector(".fs-forslag .fs-dl"))).toBe(true);            // før: detaljelisten stod først
    });
    it("regnet før: Se svaret står lige efter svaret", () => {
        data.kørsler = [andebyKoersel({ id: "kref", scenarie_id: "sref", objektiv_dkk: 194_000, best_bound: 194_000 }), andebyKoersel({ id: "kscen", scenarie_id: "sscen", objektiv_dkk: 200_000, best_bound: 200_000 })] as Koersel[];
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        const knap = hovedknap();
        expect(knap?.textContent).toBe("Se svaret");
        expect(før(document.querySelector(".fs-svar-foer"), knap)).toBe(true);
        expect(før(knap, document.querySelector(".fs-forslag .fs-to"))).toBe(true);
        expect(før(knap, document.querySelector(".fs-forslag .fs-dl"))).toBe(true);
    });
});
