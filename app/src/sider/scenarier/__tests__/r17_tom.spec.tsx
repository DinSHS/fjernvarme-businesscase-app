// Runde 17, S1: en tom installation viste et indlæsningsskelet for evigt under "Nyt scenarie". Uden værk hentes der
// aldrig parametre (hooks.ts: nøgle null = hent ikke), så kort 2's skelet (aria-busy) forsvandt aldrig — målt: det stod
// der efter 12 s. Kort 1 bad brugeren "Vælg et værk." over boksen "Ingen værker.". Samme fejl ramte et link med en
// værkskode, der ikke findes.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
const ANDEBY = { id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null };
/** Datalagets svar, sat pr. test: `undefined` = værkerne hentes stadig. */
const svar = vi.hoisted(() => ({ vaerker: undefined as unknown[] | undefined, parametreHentet: true }));

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(svar.vaerker),
    useVaerkParametre: (id: string | undefined) => hentet(id && svar.parametreHentet ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
afterEach(() => { cleanup(); svar.vaerker = undefined; svar.parametreHentet = true; });

const side = (sti: string[]) => render(<Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />);
const skeletter = () => document.querySelectorAll('.fjv-skelet, [aria-busy="true"]').length;

describe("Nyt scenarie uden værker", () => {
    it("viser én tom-tilstand med en vej videre — intet skelet og intet spørgsmålskort", () => {
        svar.vaerker = [];
        side(["nyt"]);
        expect(skeletter()).toBe(0);                                                    // før: 1, for evigt
        expect(screen.getByText(/Der er ingen værker endnu/)).toBeInTheDocument();
        // Vejen videre er et rigtigt link til Konfiguration (hvor et værksark uploades, eller et værk oprettes).
        expect(screen.getByRole("link", { name: /Konfiguration/ })).toHaveAttribute("href", "#/konfiguration");
        expect(screen.queryByText(/^2 · Spørgsmål/)).toBeNull();
        expect(screen.queryByText("Vælg et værk.")).toBeNull();                         // før: bedt om at vælge i en tom liste
    });
});

describe("Nyt scenarie med et link til et værk, der ikke findes", () => {
    it("siger, at koden ikke findes, og beder om et valg — uden skelet", () => {
        svar.vaerker = [ANDEBY];
        side(["nyt", "findes_ikke", "tankens_vaerdi"]);
        expect(skeletter()).toBe(0);                                                    // før: 1, for evigt
        expect(screen.getByText(/Der er intet værk med koden "findes_ikke"/)).toBeInTheDocument();
        expect(screen.getByText("Vælg et værk først.")).toBeInTheDocument();
        // Værkerne står stadig til valg (del G, trin 3: i værklinjens select, før i kort 1).
        expect(screen.getByRole("option", { name: "Andeby" })).toBeInTheDocument();
    });
});

describe("indlæsning er stadig indlæsning", () => {
    it("viser skelettet, mens værkerne hentes", () => {
        svar.vaerker = undefined;
        side(["nyt"]);
        expect(skeletter()).toBeGreaterThan(0);
        expect(screen.queryByText(/Der er ingen værker endnu/)).toBeNull();
    });
    it("viser skelettet i stedet for spørgsmålene, mens det valgte værks parametre hentes", () => {
        svar.vaerker = [ANDEBY];
        svar.parametreHentet = false;
        side(["nyt", "andeby"]);
        expect(screen.queryByRole("radiogroup")).toBeNull();                        // del G: listen står uden kort 2
        expect(skeletter()).toBe(1);
        expect(screen.queryByText("Vælg et værk først.")).toBeNull();
    });
});
