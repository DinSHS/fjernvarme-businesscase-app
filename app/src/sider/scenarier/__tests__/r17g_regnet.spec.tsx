// Runde 17, del G, trin 7 (UX-gennemgangens fund 8; leads afgørelse G4): *Regnet før*.
//
//   Før   Appen vidste, at spørgsmålet var besvaret (den genbrugte referencen), men sagde det ikke: den bestilte et nyt,
//         identisk scenarie. Efter to gennemløb stod der tre ens rækker i oversigten.
//   Nu    Findes et FÆRDIGT par med præcis det frosne input, siden vil fryse, på begge sider (samme pins, og Analysers dom
//         siger "direkte sammenlignelig"), viser forslaget modellens differens — kørslernes output, ikke genberegnet — og
//         *Se svaret* er hovedknappen. *Regn igen* bliver sekundær. Alt andet: intet svar.
// Browserens forventede frysning er bundet til begge udgavers backend af de fælles vektorer (r17g_regnet_vektorer.spec.ts).
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import Scenarier from "../index";
import { frosset } from "../logik";
import { nulstilParbestillinger } from "../parbestilling";
import { regnetFør } from "../regnet-foer";
import { andebyKoersel, frosneSider, PARAMETRE, PINS_NU } from "./regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
const TANK = frosneSider("tankens_vaerdi");
const REF = andebyKoersel({ id: "kref", scenarie_id: "sref", objektiv_dkk: 3_441_004.22, best_bound: 3_441_004.22 });
const SCEN = andebyKoersel({ id: "kscen", scenarie_id: "sscen", objektiv_dkk: 3_464_520.18, best_bound: 3_464_520.18 });
const data = { kørsler: [] as Koersel[], profil: new Map<string, InputRække[]>() };

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: (f: { vaerkId?: string }) => hentet(f.vaerkId ? data.kørsler : []),
    useKoerselInput: (id: string | undefined) => hentet(id ? data.profil.get(id) : undefined),
    useMotor: () => hentet(PINS_NU),
    // Parrelationen (del H, P2.3): scenariet er oprettet med referencen som reference.
    useScenarier: () => hentet([{ id: "sref", vaerk_id: "v1", navn: "Hvad er tanken værd? · reference" }, { id: "sscen", vaerk_id: "v1", navn: "Hvad er tanken værd? · scenarie", reference_scenarie_id: "sref" }]),
}));
vi.mock("@/lib/data/frossen-profil", async (original) => ({
    ...(await original<typeof import("@/lib/data/frossen-profil")>()),
    useKortFrossenProfil: (ids: readonly string[] | undefined) => hentet(ids ? new Map(ids.map((id) => [id, data.profil.get(id) ?? []])) : undefined),
}));
beforeEach(() => { nulstilParbestillinger(); data.kørsler = [REF, SCEN]; data.profil = new Map([["kref", TANK.reference], ["kscen", TANK.scenarie]]); });
afterEach(cleanup);

const side = () => render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
const forslag = () => document.querySelector<HTMLElement>(".fs-forslag")!;

describe("et færdigt, direkte sammenligneligt par med samme frosne input: svaret står i forslaget", () => {
    it("modellens differens og Se svaret som hovedknap; Regn igen er sekundær", () => {
        side();
        const svar = forslag().querySelector<HTMLElement>(".fs-svar-foer")!;
        expect(svar).toHaveTextContent(/regnet .*24\.11\.2026/);                         // før: intet svar
        expect(svar).toHaveTextContent("Tanken sparer 23.516 kr. i perioden");            // 3.464.520,18 − 3.441.004,22 (del H, H9: i spørgsmålets retning)
        const se = within(forslag()).getByRole("link", { name: "Se svaret" });
        expect(se).toHaveAttribute("href", "#/analyser/sammenlign/kref/kscen");
        expect(se).not.toHaveAttribute("data-variant");                                  // primær
        expect(within(forslag()).getByRole("button", { name: "Regn igen" })).toHaveAttribute("data-variant", "sekundaer");
    });
});

describe("intet svar, når parret ikke er præcis det, siden ville bestille", () => {
    const ingen = () => {
        side();
        expect(within(forslag()).queryByRole("link", { name: "Se svaret" })).toBeNull();
        expect(forslag().textContent).not.toMatch(/Ændret koster/);
    };
    it("scenariet har en anden periode frosset", () => {
        data.profil.set("kscen", frosneSider("tankens_vaerdi", "sommer").scenarie);
        ingen();
    });
    it("scenariet er ikke færdigt", () => {
        data.kørsler = [REF, { ...SCEN, status: "koerer" }];
        ingen();
    });
    it("scenariet er regnet med en anden modelversion end den, en ny kørsel får", () => {
        data.profil.set("kscen", TANK.scenarie.map((r) => (r.sti === "_koersel.model_commit" ? { ...r, vaerdi_json: '"eef950a"' } : r)));
        ingen();
    });
    it("referencen mangler (kun scenariet er regnet)", () => {
        data.kørsler = [SCEN];
        ingen();
    });
    it("referencen er regnet med balancemarked", () => {
        data.profil.set("kref", frosneSider("tankens_vaerdi", "vinter", true).reference);
        ingen();
    });
});

describe("den rene regel", () => {
    const SCENARIER = [{ id: "sref", vaerk_id: "v1", navn: "ref" }, { id: "sscen", vaerk_id: "v1", navn: "scen", reference_scenarie_id: "sref" }];
    const ref = frosset(TANK.reference), scen = frosset(TANK.scenarie);
    const profiler = new Map<string, InputRække[]>([["kref", TANK.reference], ["kscen", TANK.scenarie]]);
    const pins = { model: PINS_NU.model_commit, data: PINS_NU.data_commit };
    it("uden pins, profiler eller forventning: intet svar", () => {
        expect(regnetFør({ kandidater: [REF, SCEN], profiler: undefined, forventetRef: ref, forventetScen: scen, pins, scenarier: SCENARIER })).toBeUndefined();
        expect(regnetFør({ kandidater: [REF, SCEN], profiler, forventetRef: ref, forventetScen: scen, pins: undefined, scenarier: SCENARIER })).toBeUndefined();
        expect(regnetFør({ kandidater: [REF, SCEN], profiler, forventetRef: undefined, forventetScen: scen, pins, scenarier: SCENARIER })).toBeUndefined();
    });
    it("samme kørsel på begge sider (intet ændret) er intet par", () => {
        expect(regnetFør({ kandidater: [REF], profiler, forventetRef: ref, forventetScen: ref, pins, scenarier: SCENARIER })).toBeUndefined();
    });
    it("Analysers dom afgør: kan sammenligneligheden ikke afgøres (opløsning ukendt), er der intet svar", () => {
        expect(regnetFør({ kandidater: [REF, { ...SCEN, oploesning: undefined } as Koersel], profiler, forventetRef: ref, forventetScen: scen, pins, scenarier: SCENARIER })).toBeUndefined();
    });
    it("det nyeste færdige par vælges, og tallet er kørslernes egen differens", () => {
        const nyRef = { ...REF, id: "kref2", bestilt: new Date(Date.UTC(2026, 10, 25)), objektiv_dkk: 3_441_000, best_bound: 3_441_000 };
        const p = new Map([...profiler, ["kref2", TANK.reference]]);
        const r = regnetFør({ kandidater: [REF, SCEN, nyRef], profiler: p, forventetRef: ref, forventetScen: scen, pins, scenarier: SCENARIER })!;
        expect(r.ref.id).toBe("kref2");
        expect(r.diff.delta).toBeCloseTo(3_464_520.18 - 3_441_000, 6);
    });
});
