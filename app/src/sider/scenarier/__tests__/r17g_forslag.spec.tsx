// Runde 17, del G, trin 5 (UX-gennemgangens fund 1, 2 og 3; leads afgørelse G3): forslaget står lige efter det valgte
// spørgsmål.
//
//   Før   (0c36cad) Telefon: efter et valg skete der intet synligt; »Bekræft og kør« lå 2.581 px længere nede under de
//         resterende spørgsmål. 1440 px: spørgsmålene gik fra spalter til én, og det valgte flyttede fra y = 367 til 1.247.
//         En trinlinje med fire trin for én beslutning.
//   Nu    Forslaget (med hovedknappen) er det næste i dokumentet efter det valgte spørgsmål — telefonens rækkefølge. Fra
//         1100 px lægger gitteret det i højre spalte, klæbende, uden at flytte spørgsmålene. Trinlinjen og data-fase er væk.
//         Et klik flytter fokus til forslagets overskrift; piletasterne lader fokus blive i listen.
// Placeringen i Chrome måles af R8 i skaermbilleder/layout.mjs; her står DOM'en, fokus og reglerne i stilarket.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { PARAMETRE } from "./regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const side = (sti: string[]) => render(<Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />);
const radio = (navn: RegExp) => screen.getByRole("radio", { name: navn });
const forslag = () => document.querySelector<HTMLElement>(".fs-forslag");
/** Forslaget i elementet lige efter spørgsmålet (pladsen, som gitteret lægger i højre spalte fra 1100 px). */
const efter = (r: HTMLElement) => (r.nextElementSibling?.classList.contains("fs-forslag-plads") ? r.nextElementSibling.firstElementChild : r.nextElementSibling);

describe("forslaget står lige efter det valgte spørgsmål", () => {
    it("det næste element efter det valgte spørgsmål er forslaget, og hovedknappen står i det", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const f = efter(radio(/^Hvad er tanken værd\?/)) as HTMLElement;
        expect(f).toBe(forslag());                                                    // før: ingen .fs-forslag
        expect(f).toHaveAttribute("data-layout", "kort");
        expect(within(f).getByRole("heading", { level: 2 })).toHaveTextContent("Hvad er tanken værd?");
        expect(within(f).getByRole("button", { name: "Regn begge (2 kørsler)" })).toBeEnabled();
    });
    it("uden et valgt spørgsmål er der intet forslag", () => {
        side(["nyt", "andeby"]);
        expect(forslag()).toBeNull();
        expect(screen.queryByRole("button", { name: /Regn (begge|scenariet)/ })).toBeNull();
    });
    it("et andet valg flytter forslaget hen under det nye spørgsmål", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        fireEvent.click(radio(/^Hvad er balancemarkedet værd/));
        expect(efter(radio(/^Hvad er balancemarkedet værd/))).toBe(forslag());
        expect(efter(radio(/^Hvad er tanken værd\?/))).toBeNull();
    });
});

describe("fokus", () => {
    it("et klik flytter fokus til forslagets overskrift", () => {
        side(["nyt", "andeby"]);
        fireEvent.click(radio(/^Hvad er tanken værd\?/));
        const h = within(forslag()!).getByRole("heading", { level: 2 });
        expect(document.activeElement).toBe(h);                                       // før: fokus blev på knappen
        expect(h).toHaveAttribute("tabindex", "-1");
    });
    it("piletasterne lader fokus blive i listen (valget skifter, forslaget følger med)", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const tank = radio(/^Hvad er tanken værd\?/);
        tank.focus();
        fireEvent.keyDown(tank, { key: "ArrowDown" });
        const bal = radio(/^Hvad er balancemarkedet værd/);
        expect(document.activeElement).toBe(bal);
        expect(efter(bal)).toBe(forslag());
        expect(screen.getByText(/^Valgt: Hvad er balancemarkedet værd.*Forslaget står ved spørgsmålet/)).toHaveAttribute("aria-live", "polite");
    });
});

describe("trinlinjen og spalterne fra 0c36cad er væk (G3)", () => {
    it("ingen trinlinje, ingen data-fase, ingen trinmål", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        expect(screen.queryByRole("navigation", { name: "Forløb" })).toBeNull();
        expect(document.querySelector("[data-fase]")).toBeNull();
        expect(document.querySelector('[id^="nyt-trin-"]')).toBeNull();
    });
    const css = readFileSync(resolve(__dirname, "../scenarier.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    it("stilarket: ingen data-fase- eller trinlinjeregler", () => {
        expect(css).not.toMatch(/data-fase/);
        expect(css).not.toMatch(/\.fs-trin/);
        expect(css).not.toMatch(/\.fs-nyt-(valg|opsaetning|ordre)/);
    });
    it("stilarket: fra 1100 px står forslaget i højre spalte og klæber; det bidrager ikke til rækkernes højde", () => {
        const blok = [...css.matchAll(/@media \(min-width: 1100px\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map((m) => m[1]).join(" ");
        const regel = (v: string) => [...blok.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === v).map((m) => m[2]).join(" ");
        expect(regel(".fs-spm")).toMatch(/grid-template-columns:\s*minmax\(0, 5fr\) minmax\(0, 6fr\)/);
        expect(regel(".fs-spm")).toMatch(/align-content:\s*start/);
        expect(regel(".fs-forslag-plads")).toMatch(/grid-column:\s*2/);
        // Uden størrelsesindeslutning ville et højt forslag strække spørgsmålenes rækker — og flytte dem ved et valg.
        expect(regel(".fs-forslag-plads")).toMatch(/contain:\s*size/);
        expect(regel(".fs-forslag")).toMatch(/position:\s*sticky/);
    });
});
