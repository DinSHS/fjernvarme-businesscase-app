// Runde 17, del H, P2.1 (Codex, fjerde gennemgang; leads afgørelse H1): Tilbage genoptog bestillingen på det forkerte værk.
//
// Genskabt: #/scenarier/nyt uden værkskode, Andeby som sidst brugte værk. Tankspørgsmålet bekræftes, og det første
// oprettelsessvar holdes tilbage. Så åbnes et andet værk (det bliver sidst brugte), og browserens Tilbage monterer siden
// på ny. Formularen havde gemt den UOPLØSTE værkskode (undefined), så siden slog værket op igen og fandt det andet værk:
// knappen stod klar, og et tryk sendte en ny bestilling på det andet værk, mens Andebys stadig ventede.
// Nu gemmer bestillingen det opløste værk (id og kode). Findes koden med et andet id ved genmonteringen, sender knappen
// ikke bestillingen.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sætSkriveKilde } from "@/lib/data/skriv";
import { nulstilKvitteringer } from "@/lib/kvittering";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { SIDSTE_VAERK_NOEGLE } from "../sidste-vaerk";
import { lager, ok, type Svar } from "./parlager.testdata";
import { PARAMETRE } from "./regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const ANDEBY = { id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null };
const BETA = { id: "v2", kode: "beta", navn: "Beta", revision: 1, kopieret_fra_id: null };
const data = vi.hoisted(() => ({ vaerker: [] as unknown[] }));

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(data.vaerker),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));

const side = (sti: string[]) => <Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />;
const ro = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const titel = () => screen.getByRole("heading", { level: 1 }).textContent;
const bestilKnap = () => screen.getAllByRole("button").find((k) => /Regn (begge|scenariet)|Prøv igen|Opretter|Bestiller|Arbejder|Kontrollerer/.test(k.textContent ?? ""))!;

// Målt 2026-11-30: 1 s alene, over 5 s under hele suiten i rest-udgaven (dovent hentede dele) — samme grænse som de andre sideprøver.
vi.setConfig({ testTimeout: 20_000 });
beforeEach(() => { nulstilParbestillinger(); nulstilKvitteringer(); localStorage.clear(); data.vaerker = [ANDEBY, BETA]; localStorage.setItem(SIDSTE_VAERK_NOEGLE, "andeby"); });
afterEach(() => { cleanup(); sætSkriveKilde(null); });

describe("Tilbage genoptager bestillingen på bestillingens værk", () => {
    it("rute uden værkskode: efter et besøg på et andet værk står Andeby igen, og knappen er spærret", async () => {
        const l = lager((nr, k) => (nr === 1 ? new Promise<Svar>(() => {}) : ok(k)));
        const { rerender } = render(side(["nyt"]));
        fireEvent.click(screen.getByRole("radio", { name: /^Hvad er tanken værd\?/ }));
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.kald()).toBe(1);

        rerender(side(["nyt", "beta"]));                         // et andet værk: det bliver sidst brugte
        expect(titel()).toBe("Hvad vil du vide om Beta?");
        rerender(side(["nyt"]));                                 // Tilbage
        expect(titel()).toBe("Hvad vil du vide om Andeby?");     // før: Beta
        expect(bestilKnap()).toBeDisabled();                      // før: "Bekræft og kør begge", klar
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier).toHaveLength(1);                      // før: et scenarie mere, på Beta
        expect(l.kald()).toBe(1);
    });
    it("findes bestillingens værkskode nu med et andet id, sender knappen ikke", async () => {
        const l = lager((nr, k) => (nr === 1 ? new Promise<Svar>(() => {}) : ok(k)));
        const { rerender } = render(side(["nyt"]));
        fireEvent.click(screen.getByRole("radio", { name: /^Hvad er tanken værd\?/ }));
        fireEvent.click(bestilKnap());
        await ro();
        rerender(side(["nyt", "beta"]));
        data.vaerker = [{ ...ANDEBY, id: "v9" }, BETA];             // koden peger nu på et andet værk
        rerender(side(["nyt"]));
        expect(bestilKnap()).toBeDisabled();
        expect(screen.getByText(/bestillingen fra denne side gjaldt et andet værk/i)).toBeInTheDocument();
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier).toHaveLength(1);
    });
});
