// Runde 17, del H, P2.2 (Codex, fjerde gennemgang; leads afgørelse H2): *Regnet før* viste et historisk svar på et andet
// datagrundlag. Mens værkets tidsserier blev hentet, regnede siden dem som en tom liste: forventningen blev "syntetisk
// varmelast", og et gammelt par med syntetisk varmelast matchede — med *Se svaret* aktiv. Da tidsserierne kom (værket har
// nu en aktiv målt varmelast), forsvandt svaret. Nu vises intet svar, før tidsserierne er kendt, og intet ved en læsefejl.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { andebyKoersel, frosneSider, PARAMETRE, PINS_NU } from "./regnet.testdata";

const TANK = frosneSider("tankens_vaerdi");
const REF = andebyKoersel({ id: "kref", scenarie_id: "sref", objektiv_dkk: 3_441_004.22, best_bound: 3_441_004.22 });
const SCEN = andebyKoersel({ id: "kscen", scenarie_id: "sscen", objektiv_dkk: 3_464_520.18, best_bound: 3_464_520.18 });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
const data = vi.hoisted(() => ({ serier: { data: [] as unknown[] | undefined, fejl: undefined as Error | undefined } }));
const hentet = <T,>(d: T) => ({ data: d, fejl: undefined, indlæser: false, genindlæs: () => {} });

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => ({ ...data.serier, indlæser: data.serier.data === undefined && !data.serier.fejl, genindlæs: () => {} }),
    useKoersler: (f: { vaerkId?: string }) => hentet(f.vaerkId ? [REF, SCEN] as Koersel[] : []),
    useKoerselInput: (id: string | undefined) => hentet(id === "kref" ? TANK.reference : undefined),
    useMotor: () => hentet(PINS_NU),
    // Parrelationen (del H, P2.3): scenariet er oprettet med referencen som reference.
    useScenarier: () => hentet([{ id: "sref", vaerk_id: "v1", navn: "Hvad er tanken værd? · reference" }, { id: "sscen", vaerk_id: "v1", navn: "Hvad er tanken værd? · scenarie", reference_scenarie_id: "sref" }]),
}));
vi.mock("@/lib/data/frossen-profil", async (original) => ({
    ...(await original<typeof import("@/lib/data/frossen-profil")>()),
    useKortFrossenProfil: (ids: readonly string[] | undefined) =>
        hentet(ids ? new Map<string, InputRække[]>(ids.map((id) => [id, id === "kref" ? TANK.reference : id === "kscen" ? TANK.scenarie : []])) : undefined),
}));
beforeEach(() => { nulstilParbestillinger(); data.serier = { data: [], fejl: undefined }; });
afterEach(cleanup);

const side = () => render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
const svar = () => document.querySelector(".fs-svar-foer");
const seSvaret = () => [...document.querySelectorAll(".fs-forslag a")].find((a) => a.textContent === "Se svaret");

describe("Regnet før venter på værkets tidsserier", () => {
    it("kontrol: med kendte tidsserier (ingen) står svaret", () => {
        side();
        expect(svar()).not.toBeNull();
        expect(seSvaret()).toBeDefined();
    });
    it("mens tidsserierne hentes: intet svar og intet link", () => {
        data.serier = { data: undefined, fejl: undefined };
        side();
        expect(svar()).toBeNull();                                // før: svaret stod, regnet på en tom liste
        expect(seSvaret()).toBeUndefined();
    });
    it("kan tidsserierne ikke læses: intet svar", () => {
        data.serier = { data: undefined, fejl: new Error("HTTP 503") };
        side();
        expect(svar()).toBeNull();                                // før: svaret stod
        expect(seSvaret()).toBeUndefined();
    });
});
