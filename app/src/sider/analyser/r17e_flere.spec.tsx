// Runde 17, del E (Codex' anden gennemgang, P2.4): "»Vis flere« kan kræve flere klik for at vise én side mere."
//
// Den grupperede liste viser HELE grupper, så en familie på 101 kørsler vises hel, selv om grænsen er 50. Knappen hævede
// grænsen fra 50 til 100 — stadig under de 101, der allerede stod der: »Viser 101 af 107 kørsler« og »Vis 6 flere« var
// uændrede efter første klik (målt i Chrome); først andet klik viste resten. Et klik skal lægge et trin til det, der
// FAKTISK vises. Den tidligere prøve regnede kun på afskæringen og trykkede aldrig på listens knap.
//
// Her er det listens egen knap og tilstand; rækkerne og tabellen er stedfortrædere.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nulstilVistAntal } from "@/lib/vist-antal";
import Liste from "./liste";

type Raekke = { id: string; k: { id: string; vaerk_id: string }; side: { vaerkNavn: string }; rolle: { type: string }; oprindelse: { type: string } };
const raekker = (n: number, præfiks: string): Raekke[] => Array.from({ length: n }, (_, i) => ({ id: `${præfiks}${i}`, k: { id: `${præfiks}${i}`, vaerk_id: "v" }, side: { vaerkNavn: "Andeby" }, rolle: { type: "scenarie" }, oprindelse: { type: "app" } }));
const prøve = vi.hoisted(() => ({ grupper: [] as { noegle: string; type: string; raekker: unknown[] }[] }));

vi.mock("./anbefaling-data", () => ({ useAnbefalingsData: () => ({ data: { sider: [] }, fejl: undefined, indlæser: false, genindlæs: () => {} }) }));
vi.mock("./forklaring", () => ({ SammensaetningForklaring: () => null }));
vi.mock("./liste-tabel", () => ({
    KoerselTabel: ({ grupper, raekker: rk }: { grupper: { raekker: unknown[] }[] | null; raekker: unknown[] }) =>
        <div>
            <p data-testid="tegnet">{grupper ? grupper.reduce((a, g) => a + g.raekker.length, 0) : rk.length}</p>
            {(grupper ? grupper.flatMap((g) => g.raekker) : rk).map((r) => { const id = (r as { id: string }).id; return <a key={id} href={`#/analyser/${id}`}>{id}</a>; })}
        </div>,
}));
vi.mock("./sammensaetning", async (original) => ({
    ...(await original<typeof import("./sammensaetning")>()),
    listeRaekker: () => prøve.grupper.flatMap((g) => g.raekker),
    filtrer: (r: unknown[]) => r,
    grupper: () => prøve.grupper,
    sorterGrupper: (g: unknown[]) => g,
    sorter: (r: unknown[]) => r,
    eksempel: () => null,
    titelOpslag: () => new Map(),
}));

afterEach(() => { cleanup(); nulstilVistAntal(); });
const tegnet = () => Number(screen.getByTestId("tegnet").textContent);

describe("kørselslisten: ét klik på »Vis flere« viser flere", () => {
    it("en familie på 101 og seks i næste gruppe: første klik viser alle 107", () => {
        prøve.grupper = [{ noegle: "a", type: "par", raekker: raekker(101, "a") }, { noegle: "b", type: "par", raekker: raekker(6, "b") }];
        render(<Liste gåTil={() => {}} />);
        expect(tegnet()).toBe(101);                                  // hele familien, selv om trinnet er 50
        expect(screen.getByRole("status")).toHaveTextContent("Viser 101 af 107 kørsler.");
        fireEvent.click(screen.getByRole("button", { name: "Vis 6 flere" }));
        expect(tegnet()).toBe(107);                                  // før: stadig 101 og samme knap
        expect(screen.queryByRole("button", { name: /Vis \d+ flere/ })).toBeNull();
    });

    it("hvert klik lægger mindst én gruppe til, også når grupperne er større end trinnet", () => {
        prøve.grupper = ["a", "b", "c"].map((n) => ({ noegle: n, type: "par", raekker: raekker(120, n) }));
        render(<Liste gåTil={() => {}} />);
        expect(tegnet()).toBe(120);
        fireEvent.click(screen.getByRole("button", { name: "Vis 50 flere" }));
        expect(tegnet()).toBe(240);                                  // før: 120 (grænsen 100 lå under det viste)
        fireEvent.click(screen.getByRole("button", { name: "Vis 50 flere" }));
        expect(tegnet()).toBe(360);
    });

    // P3.2 gælder samme linje i kørselslisten: knappen forsvinder, når alt er vist, og fokus må ikke ende på BODY.
    it("fokus går til den første nye kørsels link, og antallet huskes, når listen åbnes igen", () => {
        prøve.grupper = [{ noegle: "a", type: "par", raekker: raekker(101, "a") }, { noegle: "b", type: "par", raekker: raekker(6, "b") }];
        const { unmount } = render(<Liste gåTil={() => {}} />);
        const knap = screen.getByRole("button", { name: "Vis 6 flere" });
        knap.focus();
        fireEvent.click(knap);
        expect(document.activeElement).toBe(screen.getByRole("link", { name: "b0" }));   // før: BODY
        unmount();
        render(<Liste gåTil={() => {}} />);
        expect(tegnet()).toBe(107);                                  // før: 101 igen
    });

    it("den kronologiske liste lægger præcis et trin til", () => {
        prøve.grupper = [{ noegle: "a", type: "par", raekker: raekker(130, "a") }];
        render(<Liste gåTil={() => {}} kronologisk />);
        expect(tegnet()).toBe(50);
        fireEvent.click(screen.getByRole("button", { name: "Vis 50 flere" }));
        expect(tegnet()).toBe(100);
    });
});
