// Runde 17, del E (Codex' anden gennemgang, P2.3): "Ét fejlet opslag efter bestilling kan låse forløbet på »I kø«."
//
// Forløbet i ordrepanelet fik sine rækker fra værkets kørselsliste (`useKoersler`) og kunne kun holde dem friske, der
// allerede var læst. Svarede listen 503 eller tomt lige efter bestillingen, fandtes de to bestilte id'er ikke i den:
// der kom 0 statusopslag, begge forløb stod på »I kø« efter 61 sekunder, og linket til sammenligningen kom aldrig
// (målt i Chrome; »Opdatér« hjalp straks). Forløbet skal selv spørge efter de bestilte id'er.
//
// Testhullet: r17_tilbage og r17_trin9 bestod med en tom liste til statushooket. Her er listen tom HELE vejen — prøverne
// fejler, hvis forløbet ikke selv slår de bestilte id'er op.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POLL_MS } from "@/lib/data/koersel-status";
import { sætLæseKilde, type LæseKilde } from "@/lib/data/laes";
import { sætSkriveKilde } from "@/lib/data/skriv";
import { nulstilKvitteringer } from "@/lib/kvittering";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { lager, ok } from "./parlager.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),          // første opslag efter bestillingen gav intet (503 eller tom liste)
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));

/** Læsekilden: `status(nr)` svarer på statusopslag nr. `nr` efter de bestilte id'er (et filter med `or`); kast = HTTP 503. */
function laesekilde(status: (nr: number) => string) {
    const opslag: string[][] = [];
    const kilde = {
        data: new Proxy({}, {
            get: (_t, entitet: string) => ({
                select: () => {
                    let filter: { or?: { id: { eq: string } }[] } = {};
                    const q = {
                        where(f: typeof filter) { filter = f; return q; }, orderBy() { return q; }, first() { return q; }, after() { return q; },
                        async executePaginated() {
                            if (entitet !== "Koersel" || !filter.or) return { items: [], hasNextPage: false };
                            const ids = filter.or.map((x) => x.id.eq);
                            opslag.push(ids);
                            const s = status(opslag.length);
                            return { items: ids.map((id) => ({ id, status: s })), hasNextPage: false };
                        },
                    };
                    return q;
                },
            }),
        }),
    } as unknown as LæseKilde;
    sætLæseKilde(() => kilde);
    return opslag;
}

const side = () => <Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />;
const ro = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };
const bestilKnap = () => screen.getAllByRole("button").find((k) => /Bekræft og kør/.test(k.textContent ?? ""))!;
const forloeb = () => screen.getAllByRole("group").filter((g) => g.classList.contains("fs-forloeb")).map((g) => g.getAttribute("aria-label"));
const frem = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); await ro(); };

beforeEach(() => { vi.useFakeTimers(); nulstilParbestillinger(); nulstilKvitteringer(); });
afterEach(() => { cleanup(); vi.useRealTimers(); sætSkriveKilde(null); sætLæseKilde(null); });

describe("forløbet efter bestilling spørger selv efter de bestilte kørsler", () => {
    it("med en tom kørselsliste slås de to bestilte id'er op, og forløbet følger dem til »Færdig« og linket", async () => {
        lager((_nr, k) => ok(k));
        const opslag = laesekilde((nr) => (nr === 1 ? "koerer" : "faerdig"));
        render(side());
        fireEvent.click(bestilKnap());
        await ro();
        expect(opslag[0]).toEqual(["k1", "k2"]);                     // før: 0 statusopslag
        expect(forloeb()).toEqual(["Reference: Regner", "Scenarie: Regner"]);
        expect(screen.queryByRole("link", { name: "Se sammenligningen" })).toBeNull();

        await frem(POLL_MS);
        expect(forloeb()).toEqual(["Reference: Færdig", "Scenarie: Færdig"]);   // før: »I kø« for begge, varigt
        expect(screen.getByRole("link", { name: "Se sammenligningen" })).toHaveAttribute("href", "#/analyser/sammenlign/k1/k2");

        const antal = opslag.length;
        await frem(3 * POLL_MS);
        expect(opslag.length).toBe(antal);                           // begge er færdige: der spørges ikke mere
    });

    it("et fejlet første opslag (HTTP 503) ender ikke som varigt »I kø«: næste opslag retter det", async () => {
        lager((_nr, k) => ok(k));
        const opslag = laesekilde((nr) => { if (nr === 1) throw new Error("HTTP 503"); return "faerdig"; });
        render(side());
        fireEvent.click(bestilKnap());
        await ro();
        expect(opslag.length).toBe(1);
        expect(forloeb()).toEqual(["Reference: I kø", "Scenarie: I kø"]);   // bestillingens eget svar: i kø

        await frem(POLL_MS);
        expect(opslag.length).toBe(2);
        expect(forloeb()).toEqual(["Reference: Færdig", "Scenarie: Færdig"]);
        expect(screen.getByRole("link", { name: "Se sammenligningen" })).toBeInTheDocument();
    });
});
