// Runde 17, del D, trin 11 (break-ui mod værst tænkelige data): scenarielisten tegnede alle rækker. Med 164 scenarier
// var den 10.788 px ved 1440 px — og efter trin 6, hvor hver række på telefon er et kort, 47.684 px ved 320 px (målt).
// Listen viser nu de første 50; resten kommer med "Vis flere", som i kørselslisten (E8).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Scenarie } from "../../../../rayfin/data/Scenarie";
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
afterEach(cleanup);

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
    it("en kort liste har ingen 'Vis flere'", () => {
        antal.n = 12;
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        expect(raekker()).toBe(12);
        expect(screen.queryByRole("button", { name: /Vis \d+ flere/ })).toBeNull();
    });
});
