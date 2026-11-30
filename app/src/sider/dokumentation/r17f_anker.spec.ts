// Runde 17, del F (Codex' tredje gennemgang, P3.4): et ankerklik vinder kun, indtil brugeren selv ruller.
//
// Målt i Chrome ved 1440 × 900 på #/dokumentation/arkitektur: klik »Én kørsel ad gangen«, rul de sidste 32 px ned.
// Markeringen blev på »Én kørsel ad gangen« (overskriften ved y = 28), selv om »Hvorfor sådan?« stod ved 289 og sidste
// afsnit, »Hvor kører det?«, ved 598. Uden anker i adressen markerede samme rulleposition »Hvor kører det?«.
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useAktivtAfsnit } from "./hjaelp";

// Overskrifternes plads i dokumentet; ankeret rullede til y = 2.000 (»Én kørsel ad gangen« ved 60 px), 32 px før bunden.
const DOK = { start: 0, en: 2060, hvorfor: 2321, hvor: 2630 };
const ANKER_Y = 2000, VINDUE = 900, HOEJDE = ANKER_Y + VINDUE + 32;
let y = ANKER_Y;
const ramme = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
const rul = async (ny: number) => { y = ny; await act(async () => { window.dispatchEvent(new Event("scroll")); }); await ramme(); };

beforeEach(() => {
    y = ANKER_Y;
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => y });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: VINDUE });
    Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, get: () => HOEJDE });
    for (const [id, top] of Object.entries(DOK)) {
        const h = document.createElement("h2");
        h.id = `x-${id}`;
        h.getBoundingClientRect = () => ({ top: top - y }) as DOMRect;
        document.body.append(h);
    }
});
afterEach(() => { cleanup(); document.body.innerHTML = ""; });

describe("ankeret vinder kun, indtil brugeren selv ruller", () => {
    it("lige efter ankerklikket er ankerets afsnit markeret, selv nær bunden", async () => {
        const { result } = renderHook(() => useAktivtAfsnit(Object.keys(DOK), true, "x-", "en"));
        await ramme();
        expect(result.current).toBe("en");
    });
    it("ruller brugeren de sidste 32 px, gælder rullepositionen: sidste afsnit", async () => {
        const { result } = renderHook(() => useAktivtAfsnit(Object.keys(DOK), true, "x-", "en"));
        await ramme();
        await rul(ANKER_Y + 32);
        expect(result.current).toBe("hvor");                         // før: "en" — ankeret vandt stadig
    });
    it("uden anker giver samme rulleposition sidste afsnit (som Chrome)", async () => {
        y = ANKER_Y + 32;
        const { result } = renderHook(() => useAktivtAfsnit(Object.keys(DOK), true, "x-"));
        await ramme();
        expect(result.current).toBe("hvor");
    });
});
