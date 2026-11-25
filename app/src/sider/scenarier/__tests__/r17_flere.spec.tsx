// Runde 17, del D, trin 11 (break-ui mod værst tænkelige data): scenarielisten tegnede alle rækker. Med 164 scenarier
// var den 10.788 px ved 1440 px — og efter trin 6, hvor hver række på telefon er et kort, 47.684 px ved 320 px (målt).
// Listen viser nu de første 50; resten kommer med "Vis flere", som i kørselslisten (E8).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Scenarie } from "../../../../rayfin/data/Scenarie";
import { nulstilVistAntal } from "@/lib/vist-antal";
import Oversigt from "../Oversigt";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const scenarier = (n: number) => Array.from({ length: n }, (_, i) => ({
    id: `s${i}`, vaerk_id: "v1", navn: `Scenarie ${i + 1}`, arkiveret: false, oprettet: new Date(Date.UTC(2026, 9, 1, 0, n - i)), oprettet_af: "a@example.org",
}) as Scenarie);
const antal = vi.hoisted(() => ({ n: 120 }));

vi.mock("@/lib/data/hooks", () => ({
    useScenarier: () => hentet(scenarier(antal.n)),
    useVaerker: () => hentet([{ id: "v1", navn: "Andeby" }]),
    useKoersler: () => hentet([]),
    useKoerselStatus: (k: unknown[] | undefined) => k ?? [],
}));
vi.mock("@/lib/data/frossen-profil", () => ({ useKortFrossenProfil: () => hentet(new Map()) }));
afterEach(() => { cleanup(); nulstilVistAntal(); });

const raekker = () => document.querySelectorAll("tbody tr").length;

describe("scenarielisten viser de første 50 og resten med 'Vis flere'", () => {
    it("120 scenarier: 50 rækker, antallet står der, og knapperne henter flere", () => {
        antal.n = 120;
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        expect(raekker()).toBe(50);                                              // før: 120
        expect(screen.getByText(/Viser 50 af 120 scenarier/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Vis 50 flere" }));
        expect(raekker()).toBe(100);
        expect(screen.getByRole("button", { name: "Vis 20 flere" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Vis alle" }));
        expect(raekker()).toBe(120);
        expect(screen.queryByText(/Viser \d+ af/)).toBeNull();
    });
    // Del E (Codex P3.2), målt ved 390 px med 51 scenarier: efter »Vis 1 flere« forsvandt knappen, fokus landede på BODY,
    // og næste Tab gik til foden — forbi den nye række. Og efter Tilbage fra række 51 viste listen igen 50.
    it("efter 'Vis flere' står fokus på den første nye række — også når knappen forsvinder", () => {
        antal.n = 51;
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        const knap = screen.getByRole("button", { name: "Vis 1 flere" });
        knap.focus();
        fireEvent.click(knap);
        expect(raekker()).toBe(51);
        expect(document.activeElement).toBe(document.querySelectorAll("tbody tr")[50]);   // før: BODY
    });
    it("antallet huskes, når listen forlades og åbnes igen (Tilbage fra et scenarie)", () => {
        antal.n = 120;
        const { unmount } = render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        fireEvent.click(screen.getByRole("button", { name: "Vis 50 flere" }));
        expect(raekker()).toBe(100);
        unmount();                                                               // brugeren åbner række 51 …
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);    // … og går Tilbage
        expect(raekker()).toBe(100);                                             // før: 50 — rækken, man kom fra, var skjult
    });
    // Del F (Codex P3.3), målt ved 390 px med 164 scenarier: efter Tilbage fra række 51 stod de 100 rækker der, men fokus
    // var BODY, og række 51 lå 9.490 px under vinduets top (scrollY faldt fra 13.058 til 3.960 px).
    it("efter Tilbage fra en række har den række fokus og rulles frem", () => {
        antal.n = 120;
        const rullet: Element[] = [];
        const original = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (this: Element) { rullet.push(this); };
        try {
            const gåTil = vi.fn();
            const { unmount } = render(<Oversigt sti={[]} gåTil={gåTil} bruger="a@example.org" />);
            fireEvent.click(screen.getByRole("button", { name: "Vis 50 flere" }));
            fireEvent.keyDown(document.querySelectorAll("tbody tr")[50], { key: "Enter" });     // åbn række 51
            expect(gåTil).toHaveBeenCalledWith("scenarier/s50");
            unmount();
            rullet.length = 0;
            const tilbage = render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);   // Tilbage
            const raekke = document.querySelector('tbody tr[data-noegle="s50"]');
            expect(raekke).not.toBeNull();
            expect(document.activeElement).toBe(raekke);                                       // før: BODY
            expect(rullet).toEqual([raekke]);                                                  // før: ingen rulning
            tilbage.unmount();
            render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);             // næste besøg: ingen genfinding
            expect(document.querySelector("tbody tr:focus")).toBeNull();
        } finally {
            Element.prototype.scrollIntoView = original;
        }
    });
    it("en kort liste har ingen 'Vis flere'", () => {
        antal.n = 12;
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        expect(raekker()).toBe(12);
        expect(screen.queryByRole("button", { name: /Vis \d+ flere/ })).toBeNull();
    });
});
