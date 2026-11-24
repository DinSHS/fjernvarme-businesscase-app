// Runde 17, review (Codex P2): "Tilbage og Frem kan gøre en igangværende bestilling til en ny bestilling."
//
// Ruten er sidens nøgle (E5), så browserens Tilbage og Frem monterer "Nyt scenarie" på ny. Bestillingens spærring,
// klientnøgle og delvise resultat lå i komponenten (useState/useRef) og forsvandt med den: mens første bestilling var
// undervejs, stod knappen "Bekræft og kør begge" igen klar, og et tryk sendte en NY nøgle — ekstra scenarier og
// kørsler, eller køgrænsen ramt halvvejs.
//
// Genskabt her gennem områdets egen indgang (index.tsx) med den rigtige `bestilKoersel` mod et lager, der som databasen
// har en unik klientnøgle pr. bestilling. Kun adressen skifter mellem tegningerne.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KildeFejl } from "@/lib/data/kilde";
import { sætSkriveKilde, type SkriveKilde } from "@/lib/data/skriv";
import { nulstilKvitteringer } from "@/lib/kvittering";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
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

type Svar = Record<string, unknown>;
const ok = (kørsel: string): Svar => ({ ok: true, koersel_id: kørsel, status: "koe", ny: true, arbejder: { startet: true, grund: "" } });
const TEKNISK: Svar = { ok: false, afvist: "Teknisk fejl i startBestilling: forbindelsen døde", teknisk: true };

/** Databasen i det små. `svar(nr, kørsel)` bestemmer, hvad klienten får for kald nr. `nr` — et løfte holder kaldet undervejs. */
function lager(svar: (nr: number, kørsel: string) => Svar | Promise<Svar>) {
    const bestillinger: { id: string; scenarie_id: string; klient_noegle: string; bestilt_af: string }[] = [];
    const scenarier: string[] = [];
    const kørsler = new Map<string, string>();
    let kald = 0;
    const ingen = async () => ({});
    const andet = { create: ingen, update: ingen, delete: ingen };
    const kilde = {
        data: new Proxy({
            Scenarie: { create: async () => { scenarier.push(`s${scenarier.length + 1}`); return { id: scenarier.at(-1) }; }, update: ingen, delete: ingen },
            Bestilling: {
                create: async (r: { scenarie_id: string; klient_noegle: string; bestilt_af: string }) => {
                    if (bestillinger.some((b) => b.klient_noegle === r.klient_noegle)) throw new KildeFejl("unik", "Findes allerede (samme nøgle).", 409);
                    const b = { id: `b${bestillinger.length + 1}`, scenarie_id: r.scenarie_id, klient_noegle: r.klient_noegle, bestilt_af: r.bestilt_af };
                    bestillinger.push(b);
                    return b;
                },
                update: ingen, delete: ingen,
                select: () => {
                    let filter: { klient_noegle?: { eq: string } } = {};
                    const q = {
                        where(f: typeof filter) { filter = f; return q; }, orderBy() { return q; }, first() { return q; }, after() { return q; },
                        async executePaginated() { return { items: bestillinger.filter((b) => b.klient_noegle === filter.klient_noegle?.eq), hasNextPage: false }; },
                    };
                    return q;
                },
            },
        } as Record<string, unknown>, { get: (t, n: string) => t[n] ?? andet }),
        functions: {
            startBestilling: {
                invoke: async (i: { bestillingId: string }) => {
                    kald += 1;
                    if (!kørsler.has(i.bestillingId)) kørsler.set(i.bestillingId, `k${kørsler.size + 1}`);
                    return await svar(kald, kørsler.get(i.bestillingId)!);
                },
            },
        },
    } as unknown as SkriveKilde;
    sætSkriveKilde(() => kilde);
    return { bestillinger, scenarier, kørsler, kald: () => kald };
}

const SOMMER = ["nyt", "andeby", "tankens_vaerdi", "sommer"], VINTER = ["nyt", "andeby", "tankens_vaerdi", "vinter"];
const side = (sti: string[]) => <Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />;
const ro = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
/** Bestillingsknappen i kortet "4 · Bekræft og kør", hvad den end hedder lige nu. */
const bestilKnap = () => screen.getAllByRole("button").find((k) => /Bekræft og kør|Prøv igen|Opretter|Bestiller|Arbejder|Kontrollerer/.test(k.textContent ?? ""))!;

beforeEach(() => { nulstilParbestillinger(); nulstilKvitteringer(); });
afterEach(() => { cleanup(); sætSkriveKilde(null); });

describe("en bestilling overlever Tilbage og Frem", () => {
    it("mens bestillingen er undervejs, er knappen stadig spærret efter Tilbage og Frem — og svaret lander på siden", async () => {
        let slip!: (s: Svar) => void;
        const l = lager((nr, k) => (nr === 1 ? new Promise<Svar>((r) => { slip = () => r(ok(k)); }) : ok(k)));
        const { rerender } = render(side(SOMMER));
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.kald()).toBe(1);                                   // referencens bestilling er undervejs

        rerender(side(VINTER));                                     // Tilbage
        rerender(side(SOMMER));                                     // Frem: siden monteres på ny
        expect(bestilKnap()).toBeDisabled();                         // før: klar igen, "Bekræft og kør begge"
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier.length).toBe(1);                          // før: et scenarie mere, med ny nøgle
        expect(l.bestillinger.length).toBe(1);

        await act(async () => { slip({}); });
        await ro();
        expect(l.scenarier).toEqual(["s1", "s2"]);
        const nøgler = l.bestillinger.map((b) => b.klient_noegle);
        expect(nøgler.map((n) => n.slice(-2))).toEqual(["-r", "-s"]);
        expect(nøgler[0].slice(0, -2)).toBe(nøgler[1].slice(0, -2)); // samme brugerhandling, samme nøgle
        expect(l.kørsler.size).toBe(2);
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();   // svaret ses på den genmonterede side
    });

    it("vintersiden er en anden bestilling: den er ikke spærret af sommerparret", async () => {
        lager((nr, k) => (nr === 1 ? new Promise<Svar>(() => {}) : ok(k)));
        const { rerender } = render(side(SOMMER));
        fireEvent.click(bestilKnap());
        await ro();
        rerender(side(VINTER));
        expect(bestilKnap()).toBeEnabled();
        expect(bestilKnap()).toHaveTextContent("Bekræft og kør begge");
    });

    it("et delvist par fortsætter efter Tilbage og Frem: 'Prøv igen' sender samme nøgle og opretter intet på ny", async () => {
        const l = lager((nr, k) => (nr === 2 ? TEKNISK : ok(k)));   // scenariets bestilling er uafklaret
        const { rerender } = render(side(SOMMER));
        fireEvent.click(bestilKnap());
        await ro();
        expect(screen.getByRole("alert")).toHaveTextContent(/Vi ved ikke, om scenariet blev bestilt/);
        const før = l.bestillinger.map((b) => b.klient_noegle);

        rerender(side(VINTER));
        rerender(side(SOMMER));
        expect(bestilKnap()).toHaveTextContent("Prøv igen");         // før: "Bekræft og kør begge" — forfra, med ny nøgle
        expect(screen.getByRole("alert")).toHaveTextContent(/Vi ved ikke, om scenariet blev bestilt/);
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier).toEqual(["s1", "s2"]);                   // før: s3 og s4
        expect(l.bestillinger.map((b) => b.klient_noegle)).toEqual(før);
        expect(l.kørsler.size).toBe(2);
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();
    });

    it("et nyt valg på siden er et nyt par: det gamle forsøg følger ikke med", async () => {
        const l = lager((nr, k) => (nr === 2 ? TEKNISK : ok(k)));
        render(side(SOMMER));
        fireEvent.click(bestilKnap());
        await ro();
        fireEvent.click(screen.getByRole("checkbox", { name: /Med balancering/ }));
        expect(bestilKnap()).not.toHaveTextContent("Prøv igen");
        expect(screen.queryByRole("alert")).toBeNull();
        expect(l.bestillinger.length).toBe(2);
    });

    // Trin 9: efter bestillingen viser ordrepanelet forløbet — ikke længere, hvad der VILLE blive bestilt. Set i browseren
    // 24. november 2026: panelet regnede "genbrug" om og skrev "Genbruger kørslen … (i gang)" om den kørsel, der lige var bestilt.
    it("efter bestillingen står forløbet for de to kørsler, ikke linjerne fra før bestillingen", async () => {
        lager((_nr, k) => ok(k));
        render(side(SOMMER));
        expect(screen.getByText(/Dine pladser i køen/)).toBeInTheDocument();
        fireEvent.click(bestilKnap());
        await ro();
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();
        expect(screen.getAllByRole("group").filter((g) => g.classList.contains("fs-forloeb")).map((g) => g.getAttribute("aria-label"))).toEqual(["Reference: I kø", "Scenarie: I kø"]);
        expect(screen.queryByText(/Dine pladser i køen/)).toBeNull();
        expect(screen.queryByText(/Ny kørsel, forventet|Genbruger kørslen/)).toBeNull();
        // Perioden står stadig i ordrepanelet.
        expect([...document.querySelectorAll("#nyt-trin-4 .fs-dl dt")].map((d) => d.textContent)).toEqual(["Periode"]);
    });

    it("et færdigt par vises én gang efter Frem; derefter er siden klar til et nyt par", async () => {
        let slip!: () => void;
        lager((nr, k) => (nr === 1 ? new Promise<Svar>((r) => { slip = () => r(ok(k)); }) : ok(k)));
        const { rerender } = render(side(SOMMER));
        fireEvent.click(bestilKnap());
        await ro();
        rerender(side(VINTER));
        await act(async () => { slip(); });                         // svaret kommer, mens brugeren står på vintersiden
        await ro();
        rerender(side(SOMMER));
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();
        rerender(side(VINTER));
        rerender(side(SOMMER));
        expect(bestilKnap()).toHaveTextContent("Bekræft og kør begge");
        expect(bestilKnap()).toBeEnabled();
    });
});
