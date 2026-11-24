// Runde 16, punkt 4d (UX-gennemgangen 18. november 2026, afsnit 3.3): der var intet "spring til indhold". En
// tastaturbruger måtte gennem hele toppen (områderne, Opdatér, tema) på hver side, før indholdet kom.
// Appen bruger hash-ruter, så linket kan ikke være et almindeligt #anker (det ville blive læst som en adresse, der
// ikke findes): det flytter fokus til <main> og lader adressen være.
// Skrevet FØR rettelsen og kørt mod den gamle kode: linket fandtes ikke.
import { Suspense, lazy, type ComponentType } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const afstemMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data/skriv", () => ({ afstem: afstemMock }));
vi.mock("@/lib/data/opdatering", () => ({ opdaterAlt: vi.fn() }));
vi.mock("@/sider/omraader", () => {
    const stub = (id: string, navn: string) => ({
        id, navn, beskrivelse: navn,
        Komponent: lazy(async () => ({ default: (() => <p data-omraade={id}>{navn}</p>) as ComponentType<Record<string, unknown>> })),
    });
    return { OMRAADER: [stub("konfiguration", "Konfiguration"), stub("analyser", "Analyser")], STANDARD_OMRAADE: "konfiguration" };
});

const bruger = { session: { isAuthenticated: true, user: { email: "bruger@example.com" } }, isAuthenticated: true, isLoading: false, error: null };
async function visApp(hash: string) {
    window.location.hash = hash;
    const { AuthContext } = await import("@/hooks/auth.context");
    const { default: App } = await import("./App");
    const r = render(<AuthContext.Provider value={bruger as never}><Suspense fallback={null}><App /></Suspense></AuthContext.Provider>);
    await act(async () => { await Promise.resolve(); });
    return r;
}

describe("spring til indhold", () => {
    beforeEach(() => { afstemMock.mockReset(); afstemMock.mockResolvedValue(undefined); });
    afterEach(() => { window.location.hash = ""; vi.resetModules(); });

    it("er det første fokusstop på siden — før områderne i toppen", { timeout: 20_000 }, async () => {
        const { container } = await visApp("#/analyser");
        const første = container.querySelector<HTMLElement>("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])");
        expect(første?.textContent).toBe("Spring til indhold");
        expect(første?.tagName).toBe("A");
    });
    it("flytter fokus til indholdet og ændrer ikke adressen", async () => {
        const { container } = await visApp("#/analyser");
        const link = [...container.querySelectorAll("a")].find((a) => a.textContent === "Spring til indhold")!;
        const main = container.querySelector("main")!;
        expect(main.getAttribute("tabindex")).toBe("-1");                              // kan få fokus fra kode, men er ikke selv et fokusstop
        fireEvent.click(link);
        expect(document.activeElement).toBe(main);
        expect(window.location.hash).toBe("#/analyser");
        expect(container.querySelector("[data-fejl='ukendt-rute']")).toBeNull();
    });
});
