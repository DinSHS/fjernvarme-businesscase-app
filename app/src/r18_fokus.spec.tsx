// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): fokus tabtes til <body>, når den knap, man
// trykkede på, forsvandt — Redigér/Gem/Fortryd i Konfiguration (RedigerKnapper.tsx), Arkivér/Annullér/Fortryd på
// scenariesiden (ScenarieSide.tsx) og ved ruteskift, hvor document.title heller ikke fulgte med (App.tsx). En
// tastaturbruger stod så "ingen steder", og en skærmlæser sagde intet om, hvor man var landet.
// Skrevet FØR rettelsen: fokus endte på <body>, og titlen var "Fjernvarme Businesscase" på alle sider.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Suspense, lazy, useState, type ComponentType } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Blad } from "@/sider/konfiguration/gruppering";
import { RedigerKnapper } from "@/sider/konfiguration/RedigerKnapper";
import { useRedigering } from "@/sider/konfiguration/useRedigering";
import { useFokusVedSkift } from "@/lib/fokus";

vi.setConfig({ testTimeout: 20_000 });
const afstemMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data/skriv", async (original) => ({ ...(await original<typeof import("@/lib/data/skriv")>()), afstem: afstemMock }));
vi.mock("@/lib/data/opdatering", () => ({ opdaterAlt: vi.fn() }));
vi.mock("@/sider/omraader", () => {
    const stub = (id: string, navn: string, titel: string) => ({
        id, navn, beskrivelse: navn,
        Komponent: lazy(async () => {
            const { Side } = await import("@/components/layout");
            return { default: (() => <Side omraade={navn} titel={titel}><a href={`#/${id === "analyser" ? "konfiguration" : "analyser"}`}>videre</a></Side>) as ComponentType<Record<string, unknown>> };
        }),
    });
    return { OMRAADER: [stub("konfiguration", "Konfiguration", "Andeby"), stub("analyser", "Analyser", "Hvad er tanken værd?")], STANDARD_OMRAADE: "konfiguration" };
});

afterEach(() => { cleanup(); window.location.hash = ""; });
const fokus = () => document.activeElement;

const blade: Blad[] = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [vaerdi_json]]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));
function Redigering() {
    const rt = useRedigering({ id: "v1", revision: 1 }, blade, "a@example.org");
    return <RedigerKnapper rt={rt} />;
}

describe("Redigér / Fortryd i Konfiguration", () => {
    it("Redigér: fokus flytter til Fortryd (Gem er slået fra uden ændringer); Fortryd: tilbage til Redigér", () => {
        render(<Redigering />);
        const red = screen.getByRole("button", { name: "Redigér" });
        red.focus();
        act(() => { fireEvent.click(red); });
        expect(fokus()).toBe(screen.getByRole("button", { name: "Fortryd" }));          // før: <body>
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Fortryd" })); });
        expect(fokus()).toBe(screen.getByRole("button", { name: "Redigér" }));          // før: <body>
    });
});

describe("useFokusVedSkift (scenariesidens arkivtrin)", () => {
    function Arkiv() {
        const [trin, setTrin] = useState(false);
        useFokusVedSkift(trin, () => document.querySelector<HTMLElement>(trin ? "[data-x=bekraeft]" : "[data-x=arkiver]"));
        return trin
            ? <><button data-x="bekraeft" onClick={() => setTrin(false)}>Bekræft</button><button onClick={() => setTrin(false)}>Annullér</button></>
            : <button data-x="arkiver" onClick={() => setTrin(true)}>Arkivér</button>;
    }
    it("Arkivér -> Bekræft; Annullér -> Arkivér", () => {
        render(<Arkiv />);
        screen.getByText("Arkivér").focus();
        act(() => { fireEvent.click(screen.getByText("Arkivér")); });
        expect(fokus()).toBe(screen.getByText("Bekræft"));
        screen.getByText("Annullér").focus();
        act(() => { fireEvent.click(screen.getByText("Annullér")); });
        expect(fokus()).toBe(screen.getByText("Arkivér"));
    });
    it("stjæler ikke fokus fra et element, der stadig findes", () => {
        function Andet() {
            const [n, setN] = useState(0);
            useFokusVedSkift(n, () => document.querySelector<HTMLElement>("[data-x=mål]"));
            return <><button onClick={() => setN(n + 1)}>Tæl</button><button data-x="mål">Mål</button></>;
        }
        render(<Andet />);
        screen.getByText("Tæl").focus();
        act(() => { fireEvent.click(screen.getByText("Tæl")); });
        expect(fokus()).toBe(screen.getByText("Tæl"));
    });
    it("ScenarieSide bruger den til Arkivér/Annullér/Fortryd", () => {
        const kilde = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "sider/scenarier/ScenarieSide.tsx"), "utf8");
        expect(kilde).toMatch(/useFokusVedSkift\(/);
    });
});

describe("ruteskift", () => {
    beforeEach(() => { afstemMock.mockReset(); afstemMock.mockResolvedValue(undefined); });
    const bruger = { session: { isAuthenticated: true, user: { email: "b@example.com" } }, isAuthenticated: true, isLoading: false, error: null };
    async function vent() { for (let i = 0; i < 3; i++) await act(async () => { await Promise.resolve(); }); }

    it("fokus lander på indholdet, når linket forsvinder, og titlen siger, hvor man er", async () => {
        window.location.hash = "#/konfiguration";
        const { AuthContext } = await import("@/hooks/auth.context");
        const { default: App } = await import("./App");
        render(<AuthContext.Provider value={bruger as never}><Suspense fallback={null}><App /></Suspense></AuthContext.Provider>);
        await vent();
        expect(document.title).toBe("Andeby – Konfiguration – Fjernvarme Businesscase");   // før: "Fjernvarme Businesscase"
        const link = await screen.findByText("videre");
        link.focus();
        await act(async () => {
            window.location.hash = "#/analyser";
            window.dispatchEvent(new HashChangeEvent("hashchange"));
        });
        await vent();
        await screen.findByText("Hvad er tanken værd?", { selector: "h1" });
        expect(fokus()).toBe(document.querySelector("main"));                             // før: <body>
        expect(document.title).toBe("Hvad er tanken værd? – Analyser – Fjernvarme Businesscase");
    });
});
