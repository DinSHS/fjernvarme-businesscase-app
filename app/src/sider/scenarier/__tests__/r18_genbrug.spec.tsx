// Runde 18, spor logik (frontend-review, øvrige): genbrugssøgningen hang, når én kandidats input ikke kunne læses.
// `fejl` blev aldrig læst, så kandidaten talte som "henter stadig": teksten "Leder efter en referencekørsel …" blev
// stående, og Bekræft-knappen forblev deaktiveret. En kandidat, der ikke kan læses, kan ikke genbruges — søgningen
// går videre til de næste.
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

type Svar = { data?: { kilde: string; sti: string; vaerdi_json: string }[]; fejl?: Error; indlæser: boolean; genindlæs: () => void };
const svar: Record<string, Svar> = {};
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useKoerselInput: (id: string | undefined) => (id ? svar[id] : { data: undefined, fejl: undefined, indlæser: false, genindlæs: () => {} }),
}));
import { useGenbrugeligReference } from "../NytScenarie";

const PINS = { model: "939228a", data: "106b9fc" };
const input = [{ kilde: "scenarie", sti: "_koersel.start", vaerdi_json: "\"2026-01-05\"" }];
const forventet = new Map([["_koersel.start", "\"2026-01-05\""]]);
const kørsel = (id: string) => ({ id, model_commit: PINS.model, data_commit: PINS.data }) as never;

describe("genbrugssøgningen ved en læsefejl (r18)", () => {
    it("den eneste kandidat kan ikke læses: søgningen slutter uden genbrug", () => {
        svar.k1 = { data: undefined, fejl: new Error("netværket svarede ikke"), indlæser: false, genindlæs: () => {} };
        const { result } = renderHook(() => useGenbrugeligReference([kørsel("k1")], forventet, PINS, false));
        expect(result.current).toEqual({ søger: false });
    });
    it("en ulæselig kandidat springes over, og den næste genbruges", () => {
        svar.k1 = { data: undefined, fejl: new Error("netværket svarede ikke"), indlæser: false, genindlæs: () => {} };
        svar.k2 = { data: input, fejl: undefined, indlæser: false, genindlæs: () => {} };
        const { result } = renderHook(() => useGenbrugeligReference([kørsel("k1"), kørsel("k2")], forventet, PINS, false));
        expect(result.current.søger).toBe(false);
        expect((result.current.fundet as unknown as { id: string })?.id).toBe("k2");
    });
    it("kontrol: en kandidat, der stadig hentes, holder søgningen åben", () => {
        svar.k3 = { data: undefined, fejl: undefined, indlæser: true, genindlæs: () => {} };
        const { result } = renderHook(() => useGenbrugeligReference([kørsel("k3")], forventet, PINS, false));
        expect(result.current.søger).toBe(true);
    });
});
