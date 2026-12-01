// Runde 17, del G, trin 2 (UX-gennemgangens fund 9): ordrepanelet sagde to ting. Budskabet: "Referencen er allerede
// regnet; kun scenariet bestilles". Foden, fast: "Referencen bestilles først, så køen regner den først". Foden følger nu
// genbruget, som knappen og afgrænsningen gør (parTekster).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { parTekster } from "../par";
import { nulstilParbestillinger } from "../parbestilling";
import { andebyKoersel, frosneSider, PARAMETRE, PINS_NU } from "./regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
const REF = andebyKoersel({ id: "kref", scenarie_id: "sref" });
const kørsler = { liste: [] as (typeof REF)[] };

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: (f: { vaerkId?: string }) => hentet(f.vaerkId ? kørsler.liste : []),
    useKoerselInput: (id: string | undefined) => hentet(id === "kref" ? frosneSider("tankens_vaerdi").reference : undefined),
    useMotor: () => hentet(PINS_NU),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const side = () => render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);

describe("foden følger genbruget", () => {
    it("teksterne: genbrugt reference → ingen 'bestilles først'; to kørsler → referencen først", () => {
        expect(parTekster(true).fod).not.toMatch(/bestilles først/);
        expect(parTekster(true).fod).toMatch(/genbrug/);
        expect(parTekster(false).fod).toMatch(/Referencen bestilles først/);
    });
    it("siden med en genbrugelig reference siger kun, at scenariet bestilles", () => {
        kørsler.liste = [REF];
        side();
        expect(screen.getByRole("button", { name: "Regn scenariet (1 kørsel)" })).toBeEnabled();   // genbruget er fundet
        expect(document.body.textContent).not.toMatch(/Referencen bestilles først/);              // før: stod i foden
    });
    it("kontrol: uden en reference at genbruge står det, at referencen bestilles først", () => {
        kørsler.liste = [];
        side();
        expect(screen.getByRole("button", { name: "Regn begge (2 kørsler)" })).toBeEnabled();
        expect(document.body.textContent).toMatch(/Referencen bestilles først/);
    });
});
