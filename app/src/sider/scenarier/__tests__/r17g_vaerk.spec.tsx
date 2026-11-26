// Runde 17, del G, trin 3 (UX-gennemgangens fund 4): værket er sidens kontekst, ikke et valg i en tabel.
//
// Før: en værkstabel i øverste venstre hjørne, også efter valget; uden værk i adressen blev det første valgt stille, og
// navn og kode stod ens i 6 af 7 rækker. Nu står værket i titlen ("Hvad vil du vide om Andeby?") og som en linje med
// et `select` (etiket "Værk"), når der er mere end ét at vælge imellem. Uden værk i adressen: sidst brugte værk, ellers det
// første.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { SIDSTE_VAERK_NOEGLE } from "../sidste-vaerk";
import { PARAMETRE } from "./regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const ANDEBY = { id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null };
const BETA = { id: "v2", kode: "beta", navn: "Beta", revision: 3, kopieret_fra_id: "v1" };
const vaerker = { liste: [ANDEBY] as (typeof ANDEBY | typeof BETA)[] };

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(vaerker.liste),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => { nulstilParbestillinger(); localStorage.clear(); });
afterEach(cleanup);

const side = (sti: string[]) => render(<Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />);
const titel = () => screen.getByRole("heading", { level: 1 }).textContent;

describe("værket er sidens kontekst", () => {
    it("titlen spørger om værket, og der er ingen værkstabel", () => {
        vaerker.liste = [ANDEBY];
        side(["nyt", "andeby"]);
        expect(titel()).toBe("Hvad vil du vide om Andeby?");                  // før: "Nyt scenarie fra et spørgsmål"
        expect(screen.queryByRole("table")).toBeNull();                       // før: værkstabellen
    });
    it("med ét værk er der intet at skifte: værket står som tekst", () => {
        vaerker.liste = [ANDEBY];
        side(["nyt"]);
        expect(screen.queryByRole("combobox", { name: "Værk" })).toBeNull();
        expect(screen.getByText("Værk", { selector: ".fs-vaerk *" }).closest(".fs-vaerk")).toHaveTextContent("VærkAndeby");
    });
    it("med flere værker er der et select med etiket; et skift skifter titlen", () => {
        vaerker.liste = [ANDEBY, BETA];
        side(["nyt", "andeby"]);
        const valg = screen.getByRole("combobox", { name: "Værk" });
        expect([...(valg as HTMLSelectElement).options].map((o) => o.textContent)).toEqual(["Andeby", "Beta"]);
        fireEvent.change(valg, { target: { value: "beta" } });
        expect(titel()).toBe("Hvad vil du vide om Beta?");
    });
    it("uden værk i adressen: sidst brugte værk, ellers det første", () => {
        vaerker.liste = [ANDEBY, BETA];
        side(["nyt"]);
        expect(titel()).toBe("Hvad vil du vide om Andeby?");
        fireEvent.change(screen.getByRole("combobox", { name: "Værk" }), { target: { value: "beta" } });
        cleanup();
        side(["nyt"]);
        expect(titel()).toBe("Hvad vil du vide om Beta?");                    // før: det første (Andeby)
        expect(localStorage.getItem(SIDSTE_VAERK_NOEGLE)).toBe("beta");
    });
    it("et husket værk, der ikke findes længere, falder tilbage til det første", () => {
        vaerker.liste = [ANDEBY];
        localStorage.setItem(SIDSTE_VAERK_NOEGLE, "slettet");
        side(["nyt"]);
        expect(titel()).toBe("Hvad vil du vide om Andeby?");
    });
});
