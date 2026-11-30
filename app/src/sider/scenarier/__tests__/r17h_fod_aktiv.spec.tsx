// Runde 17, del H, P3.6 (Codex, fjerde gennemgang; leads afgørelse H8): en reference i køen blev omtalt som allerede regnet.
// Med en genbrugelig reference i kø eller under kørsel sagde *Kørsler* "(i gang)", mens foden sagde "Referencen er regnet
// før". Nu skelner foden: en færdig reference er regnet før; en aktiv er bestilt og regnes allerede.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import Scenarier from "../index";
import { parTekster } from "../par";
import { nulstilParbestillinger } from "../parbestilling";
import { andebyKoersel, frosneSider, PARAMETRE, PINS_NU } from "./regnet.testdata";

const hentet = <T,>(d: T) => ({ data: d, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
const data = vi.hoisted(() => ({ ref: undefined as unknown }));
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useScenarier: () => hentet([]),
    useKoersler: (f: { vaerkId?: string }) => hentet(f.vaerkId ? [data.ref] : []),
    useKoerselInput: (id: string | undefined) => hentet(id === "kref" ? frosneSider("tankens_vaerdi").reference : undefined),
    useMotor: () => hentet(PINS_NU),
}));
vi.mock("@/lib/data/frossen-profil", async (original) => ({ ...(await original<typeof import("@/lib/data/frossen-profil")>()), useKortFrossenProfil: () => hentet(new Map()) }));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const fod = (status: Koersel["status"]) => {
    data.ref = andebyKoersel({ id: "kref", scenarie_id: "sref", status });
    render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
    return document.querySelector(".fs-forslag")!.textContent ?? "";
};

describe("foden siger, om den genbrugte reference er færdig eller stadig regnes", () => {
    it("teksterne", () => {
        expect(parTekster(true).fod).toMatch(/regnet før/);
        expect(parTekster(true, true).fod).not.toMatch(/regnet før/);
        expect(parTekster(true, true).fod).toMatch(/bestilt og regnes/);
    });
    it("reference i kø: ikke 'regnet før'", () => {
        const t = fod("koe");
        expect(t).toMatch(/genbruges fra .*\(i kø\)/);
        expect(t).not.toMatch(/regnet før/);                                          // før: "Referencen er regnet før"
        expect(t).toMatch(/Referencen er bestilt og regnes allerede/);
    });
    it("reference under kørsel: ikke 'regnet før'", () => {
        const t = fod("koerer");
        expect(t).toMatch(/\(i gang\)/);
        expect(t).not.toMatch(/regnet før/);
    });
    it("kontrol: færdig reference er regnet før", () => {
        expect(fod("faerdig")).toMatch(/Referencen er regnet før og genbruges/);
    });
});
