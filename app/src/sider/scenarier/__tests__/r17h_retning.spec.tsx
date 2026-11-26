// Runde 17, del H, P2.3 (Codex, fjerde gennemgang; leads afgørelse H3): *Se svaret* kunne vende fortegnet i Analyser.
//
// *Regnet før* valgte den nyeste kørsel med referencens frosne input og den nyeste med scenariets — uden at spørge,
// hvordan Analyser vil se de to. Analysers rollevalg (anbefaling.ts › ordnPar) lader PARRELATIONEN gå forud
// (Scenarie.reference_scenarie_id, data.ts › parRelation). Peger den valgte "reference"-kørsels scenarie på
// "scenarie"-kørslens som sin reference, bytter Analyser rollerne: forslaget sagde "mere", sammenligningen "billigere".
// Valget (H3): svaret vises kun for det OPRINDELIGE par — scenariets scenarie er oprettet med referencens scenarie som
// reference (parRelation = "ab"). Så vælger Analysers første regel samme retning som forslaget. Prøven kører de valgte
// kørsler gennem ordnPar med deres eget frosne input og kræver samme fortegn på begge sider.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import type { Scenarie } from "../../../../rayfin/data/Scenarie";
import { ordnPar, type Side } from "../../analyser/anbefaling";
import { difference } from "../../analyser/beregn";
import { parRelation } from "../../analyser/data";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { andebyKoersel, frosneSider, PARAMETRE, PINS_NU } from "./regnet.testdata";

const TANK = frosneSider("tankens_vaerdi");
const VAERKSRAEKKER: InputRække[] = PARAMETRE.map((p) => ({ kilde: "vaerk", sti: p.sti, vaerdi_json: p.vaerdi_json }));
const RA = andebyKoersel({ id: "kra", scenarie_id: "sa", objektiv_dkk: 3_441_004.22, best_bound: 3_441_004.22 });
const SB = andebyKoersel({ id: "ksb", scenarie_id: "sb", objektiv_dkk: 3_464_520.18, best_bound: 3_464_520.18 });
const scen = (id: string, ref: string | null) => ({ id, vaerk_id: "v1", navn: `Scenarie ${id}`, arkiveret: false, reference_scenarie_id: ref, oprettet: new Date() }) as unknown as Scenarie;
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
const data = vi.hoisted(() => ({ scenarier: [] as unknown[] }));
const hentet = <T,>(d: T) => ({ data: d, fejl: undefined, indlæser: false, genindlæs: () => {} });
const profil = (id: string): InputRække[] => (id === "kra" ? TANK.reference : id === "ksb" ? TANK.scenarie : []);

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useScenarier: () => hentet(data.scenarier),
    useKoersler: (f: { vaerkId?: string }) => hentet(f.vaerkId ? [RA, SB] as Koersel[] : []),
    useKoerselInput: (id: string | undefined) => hentet(id ? profil(id) : undefined),
    useMotor: () => hentet(PINS_NU),
}));
vi.mock("@/lib/data/frossen-profil", async (original) => ({
    ...(await original<typeof import("@/lib/data/frossen-profil")>()),
    useKortFrossenProfil: (ids: readonly string[] | undefined) => hentet(ids ? new Map(ids.map((id) => [id, profil(id)])) : undefined),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const side = () => render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
const link = () => [...document.querySelectorAll<HTMLAnchorElement>(".fs-forslag a")].find((a) => a.textContent === "Se svaret");
const svarTekst = () => document.querySelector(".fs-svar-foer")?.textContent ?? "";

/** Analysers rollevalg for de to kørsler i linkets rækkefølge, med deres fulde frosne input. */
function analyser(aId: string, bId: string) {
    const k = (id: string) => (id === "kra" ? RA : SB);
    const s = (id: string): Side => ({ k: k(id), navn: id, vaerkNavn: "Andeby", input: [...VAERKSRAEKKER, ...profil(id)] } as unknown as Side);
    const sc = (id: string) => data.scenarier.find((x) => (x as Scenarie).id === k(id).scenarie_id) as Scenarie;
    const p = ordnPar(s(aId), s(bId), parRelation(sc(aId), sc(bId)));
    return difference(p.ref.k, p.scen.k)!;
}

describe("Se svaret og beløbet har samme retning som Analyser", () => {
    it("det oprindelige par (scenariet er oprettet med referencen): link og tekst følger Analysers rollevalg", () => {
        data.scenarier = [scen("sa", null), scen("sb", "sa")];
        side();
        const [, a, b] = /sammenlign\/([^/]+)\/([^/]+)$/.exec(link()!.getAttribute("href")!)!;
        const d = analyser(a, b);
        expect(d.retning).toBe("dyrere");
        expect(svarTekst()).toMatch(/Tanken sparer/);           // samme retning som Analyser: uden tank dyrere = tanken sparer (H9)
    });
    it("rollerne omvendt (referencens scenarie er oprettet med scenariets som reference): intet svar", () => {
        data.scenarier = [scen("sa", "sb"), scen("sb", null)];
        // Analyser ville bytte: Δ i linkets rækkefølge er "billigere", mens forslaget sagde "mere".
        expect(analyser("kra", "ksb").retning).toBe("billigere");
        side();
        expect(link()).toBeUndefined();                          // før: link til kra/ksb og "23.516 kr. mere"
        expect(svarTekst()).toBe("");
    });
    it("ingen relation mellem de to kørsler (to forskellige par): intet svar", () => {
        data.scenarier = [scen("sa", null), scen("sb", "andet")];
        side();
        expect(link()).toBeUndefined();
    });
});
