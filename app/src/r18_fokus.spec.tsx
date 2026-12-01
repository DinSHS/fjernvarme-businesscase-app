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
const gemMock = vi.hoisted(() => vi.fn(async () => ({ ok: true, status: "udfoert", svar: "1 ændring er udført.", revision: 2 })));
vi.mock("@/lib/data/skriv", async (original) => ({ ...(await original<typeof import("@/lib/data/skriv")>()), afstem: afstemMock, gemVaerksaendringer: gemMock }));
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

describe("Redigér / Kassér i Konfiguration", () => {
    it("Redigér: fokus flytter til Kassér (Gem er slået fra uden ændringer); Kassér: tilbage til Redigér", () => {
        render(<Redigering />);
        const red = screen.getByRole("button", { name: "Redigér" });
        red.focus();
        act(() => { fireEvent.click(red); });
        expect(fokus()).toBe(screen.getByRole("button", { name: "Kassér" }));           // før: <body>
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Kassér" })); });
        expect(fokus()).toBe(screen.getByRole("button", { name: "Redigér" }));          // før: <body>
    });

    // Runde 19: med ændringer i udkastet kasserer første tryk ikke; knappen spørger, til den mister fokus eller Escape.
    function MedUdkast() {
        const rt = useRedigering({ id: "v1", revision: 1 }, blade, "a@example.org");
        return <>
            <RedigerKnapper rt={rt} />
            <button type="button" onClick={() => rt.red.sæt("prices.co2_eua.value", { tekst: "700", json: "700.0", fejl: null })}>ret</button>
        </>;
    }
    it("Kassér med ændringer: første tryk spørger, Escape og blur trækker spørgsmålet tilbage, andet tryk kasserer", () => {
        render(<MedUdkast />);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Redigér" })); });
        act(() => { fireEvent.click(screen.getByRole("button", { name: "ret" })); });
        const kassér = screen.getByRole("button", { name: "Kassér" });
        act(() => { kassér.focus(); fireEvent.click(kassér); });
        expect(kassér).toHaveTextContent("Kassér 1 ændring?");
        expect(kassér).toHaveAttribute("data-variant", "fare");
        act(() => { fireEvent.keyDown(kassér, { key: "Escape" }); });
        expect(kassér).toHaveTextContent(/^Kassér$/);
        act(() => { fireEvent.click(kassér); });
        act(() => { fireEvent.blur(kassér); });
        expect(kassér).toHaveTextContent(/^Kassér$/);
        expect(screen.getByRole("button", { name: "Gem 1 ændring" })).toBeInTheDocument();   // udkastet står endnu
        act(() => { fireEvent.click(kassér); });
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Kassér 1 ændring?" })); });
        expect(fokus()).toBe(screen.getByRole("button", { name: "Redigér" }));
    });

    it("Kassér uden fokus (Safari), så Gem: næste redigering starter med Kassér, og spørgsmålet annonceres", async () => {
        render(<MedUdkast />);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Redigér" })); });
        act(() => { fireEvent.click(screen.getByRole("button", { name: "ret" })); });
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Kassér" })); });
        expect(screen.getByRole("status")).toHaveTextContent("Tryk igen for at kassere 1 ændring. Escape fortryder.");
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gem 1 ændring" })); });
        expect(gemMock).toHaveBeenCalledTimes(1);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Redigér" })); });
        act(() => { fireEvent.click(screen.getByRole("button", { name: "ret" })); });
        const kassér = screen.getByRole("button", { name: "Kassér" });
        expect(kassér).toHaveAttribute("data-variant", "sekundaer");
        expect(screen.getByRole("status")).toHaveTextContent(/^$/);
    });

    it("beforeunload-vagten står kun, mens udkastet har ændringer", () => {
        render(<MedUdkast />);
        const hændelse = () => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Redigér" })); });
        expect(hændelse()).toBe(false);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "ret" })); });
        expect(hændelse()).toBe(true);
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Kassér" })); });
        act(() => { fireEvent.click(screen.getByRole("button", { name: "Kassér 1 ændring?" })); });
        expect(hændelse()).toBe(false);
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
