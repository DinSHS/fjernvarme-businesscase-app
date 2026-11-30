// Runde 18, spor logik (frontend-review fund 4): sammenligningens Intervaldispatch må ikke sige "største forskel er …",
// når scenariets vindue ikke er hentet endnu eller fejlede — så var tallet referencens fulde energi med modsat fortegn.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Hentet } from "@/lib/data/hooks";
import type { Pakke } from "./data";
import DispatchKort from "./dispatch-kort";

type T = { tid: Date; varmelast_mw: number; spotpris: number | null; vaerdier_json: string };
const timer = (mw: number): T[] => [0, 1, 2].map((h) => ({ tid: new Date(Date.UTC(2026, 0, 5, h)), varmelast_mw: mw, spotpris: 500, vaerdier_json: JSON.stringify({ p_halmkedel_mw: mw }) }));
const svar: Record<string, Hentet<T[]>> = {};
vi.mock("@/lib/data/hooks", () => ({
    useTimer: (k: { id: string } | undefined) => (k ? svar[k.id] : { data: undefined, fejl: undefined, indlæser: false, genindlæs: () => {} }),
}));

const pakke = (id: string) => ({
    k: { id, manifest_json: null },
    profil: { periode_start: "2026-01-05", periode_slut: "2026-01-06" },
    samlet: { enheder: [{ navn: "halmkedel", produktion_mwh: 30 }], lagre: [], balance: null },
}) as unknown as Pakke;
const hentet = (data: T[] | undefined, fejl?: Error): Hentet<T[]> => ({ data, fejl, indlæser: !data && !fejl, genindlæs: () => {} });

afterEach(() => cleanup());

describe("Intervaldispatch i sammenligningen (r18 fund 4)", () => {
    it("scenariets vindue er ikke hentet endnu: ingen 'største forskel'", () => {
        svar.a = hentet(timer(10)); svar.b = hentet(undefined);
        render(<DispatchKort a={pakke("a")} b={pakke("b")} pladser={new Map()} />);
        expect(screen.queryByText(/største forskel/)).toBeNull();
        expect(screen.queryByText(/samme dispatch/)).toBeNull();
    });
    it("scenariets vindue fejlede: ingen 'største forskel' ved siden af fejlen", () => {
        svar.a = hentet(timer(10)); svar.b = hentet(undefined, new Error("netværket svarede ikke"));
        render(<DispatchKort a={pakke("a")} b={pakke("b")} pladser={new Map()} />);
        expect(screen.queryByText(/største forskel/)).toBeNull();
    });
    it("kontrol: begge vinduer hentet giver forskellen", () => {
        svar.a = hentet(timer(10)); svar.b = hentet(timer(12));
        render(<DispatchKort a={pakke("a")} b={pakke("b")} pladser={new Map()} />);
        expect(screen.getByText(/største forskel er halmkedel med \+6 MWh i scenariet/)).toBeTruthy();
    });
});
