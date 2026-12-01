// Runde 17, del H, P2.4 (Codex, fjerde gennemgang; leads afgørelse H4): en tidsstoppet løsning uden kendt gab blev vist som
// et entydigt svar. Referencen stoppede ved tidsgrænsen uden best_bound og opnået gab (arbejderens HiGHS-log manglede);
// *Regnet før* sagde "6.000 kr. mindre", selv om referencens optimum kan ligge under scenariets, så fortegnet er uafklaret.
// Nu vises et beløb KUN, når Analysers dom er entydig: begge gab kendt (optimal eller med kendt gab), og fortegnet afgjort
// (forskellen ligger uden for solverens tolerance). Ellers: "Regnet før, men svaret er usikkert (…)", *Se sammenligningen*
// som sekundær handling, og *Regn igen* er hovedknappen.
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

const par = (ref: Partial<Koersel>, scen: Partial<Koersel>) => {
    data.kørsler = [andebyKoersel({ id: "kref", scenarie_id: "sref", ...ref }), andebyKoersel({ id: "kscen", scenarie_id: "sscen", ...scen })];
    render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
};
const svar = () => document.querySelector(".fs-svar-foer")?.textContent ?? "";
// Handlingsrækken; "Skift periode" i resuméet over den (runde 19) er ikke en af bestillingens handlinger.
const knapper = () => [...document.querySelectorAll(".fs-forslag .fs-raekke .fjv-knap")].map((k) => [k.textContent, k.getAttribute("data-variant") ?? "primaer"]);

describe("Regnet før viser kun et beløb, når Analysers dom er entydig", () => {
    it("kontrol: begge optimale med kendt gab og forskellen uden for tolerancen → beløbet og Se svaret", () => {
        par({ objektiv_dkk: 194_000, best_bound: 194_000 }, { objektiv_dkk: 200_000, best_bound: 200_000 });
        expect(svar()).toMatch(/6\.000 kr\./);
        expect(knapper()).toEqual([["Se svaret", "primaer"], ["Regn igen", "sekundaer"]]);
    });
    it("referencen stoppet ved tidsgrænsen uden kendt gab → usikkert, ingen beløb, Regn igen er hovedknappen", () => {
        par({ objektiv_dkk: 200_000, best_bound: undefined, opnaaet_gap: undefined, solve_status: "time_limit" }, { objektiv_dkk: 194_000, best_bound: 194_000 });
        expect(svar()).toMatch(/^Regnet før, men svaret er usikkert/);           // før: "6.000 kr. mindre"
        expect(svar()).toMatch(/stoppet ved tidsgrænsen/);
        expect(svar()).not.toMatch(/kr\./);
        expect(knapper()).toEqual([["Regn igen", "primaer"], ["Se sammenligningen", "sekundaer"]]);
    });
    it("forskellen inden for solverens tolerance → fortegnet er ikke afgjort: usikkert", () => {
        par({ objektiv_dkk: 200_000, best_bound: 199_000 }, { objektiv_dkk: 200_500, best_bound: 199_900 });
        expect(svar()).toMatch(/^Regnet før, men svaret er usikkert/);
        expect(svar()).toMatch(/tolerance/);
        expect(knapper()[0]).toEqual(["Regn igen", "primaer"]);
    });
    it("tidsstoppet MED kendt gab og fortegnet afgjort → beløbet vises", () => {
        par({ objektiv_dkk: 200_000, best_bound: 199_990, solve_status: "time_limit" }, { objektiv_dkk: 194_000, best_bound: 194_000 });
        expect(svar()).toMatch(/6\.000 kr\./);
    });
});
