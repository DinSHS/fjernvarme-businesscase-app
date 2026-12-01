// Runde 17, del C, trin 5: skallen. Ejerens valg er retning 1's opbygning: en SKINNE med arbejdsgangen (værk → scenarie
// → analyse) og opslagene for sig, en KONTEKSTLINJE, der siger, hvor man er, og en ukendt adresse som sin egen tilstand.
// Før: fem ligestillede faner i en topbjælke (Dokumentation først), som på telefon rullede vandret, så det aktive punkt
// kunne ligge uden for skærmen (I3, S20); en ukendt adresse viste Konfiguration under en advarsel (I15).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Suspense, lazy, type ComponentType } from "react";
import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const afstemMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/data/skriv", () => ({ afstem: afstemMock }));
vi.mock("@/lib/data/opdatering", () => ({ opdaterAlt: vi.fn() }));
const kvitterMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/kvittering", async (original) => ({ ...(await original<typeof import("@/lib/kvittering")>()), kvitter: kvitterMock }));
// Områderne i appens egen rækkefølge (omraader.ts): Dokumentation, Information, Konfiguration, Analyser, Scenarier.
// Hvert område tegner en rigtig Side, så kontekstlinjen har en titel at vise.
vi.mock("@/sider/omraader", () => {
    const stub = (id: string, navn: string, titel: string, under?: string) => ({
        id, navn, beskrivelse: `Om ${navn}`,
        Komponent: lazy(async () => {
            const { Side } = await import("@/components/layout");
            return { default: (() => <Side omraade={under ? `${navn} · ${under}` : navn} titel={titel}><p data-omraade={id}>{navn}</p></Side>) as ComponentType<Record<string, unknown>> };
        }),
    });
    return {
        OMRAADER: [stub("dokumentation", "Dokumentation", "Vejledninger og dokumentation"), stub("information", "Information", "Metoden bag tallene"),
            stub("konfiguration", "Konfiguration", "Andeby — fiktivt referenceværk"), stub("analyser", "Analyser", "Hvad er tanken værd? · scenarie mod reference", "Sammenligning"),
            stub("scenarier", "Scenarier", "Nyt scenarie fra et spørgsmål")],
        STANDARD_OMRAADE: "konfiguration",
    };
});

// Modulerne nulstilles IKKE mellem testene: områdernes dovne komponenter (stubbene ovenfor) hentes én gang, og en nulstilling
// ville give skallen et nyt sidekontekst-lager, som de allerede hentede sider ikke melder til.
const bruger = { session: { isAuthenticated: true, user: { email: "bruger@example.com" } }, isAuthenticated: true, isLoading: false, error: null };
async function visApp(hash: string) {
    window.location.hash = hash;
    const { AuthContext } = await import("@/hooks/auth.context");
    const { default: App } = await import("./App");
    const r = render(<AuthContext.Provider value={bruger as never}><Suspense fallback={null}><App /></Suspense></AuthContext.Provider>);
    await act(async () => { await Promise.resolve(); });
    await act(async () => { await Promise.resolve(); });
    return r;
}
const tekster = (el: HTMLElement) => [...el.querySelectorAll("a")].map((a) => a.textContent?.replace(/\s+/g, " ").trim());

describe("skinnen: arbejdsgangen først, opslagene for sig", () => {
    beforeEach(() => { afstemMock.mockReset(); afstemMock.mockResolvedValue(undefined); });
    afterEach(() => { window.location.hash = ""; });

    it("har arbejdsgangens tre trin i rækkefølge — værk, scenarie, analyse — med trinnummer", { timeout: 20_000 }, async () => {
        await visApp("#/scenarier");
        const gang = screen.getByRole("navigation", { name: "Arbejdsgang" });
        // Rækkefølgen er arbejdets, ikke områdelistens (hvor Analyser står før Scenarier).
        expect(tekster(gang)).toEqual(["1 Konfiguration", "2 Scenarier", "3 Analyser"]);
        expect(gang.querySelector("ol")).not.toBeNull();
        // Tallet er pynt for øjet: linkets navn er områdets.
        expect(within(gang).getByRole("link", { name: "Scenarier" })).toHaveAttribute("aria-current", "page");
        expect(within(gang).getByRole("link", { name: "Konfiguration" })).not.toHaveAttribute("aria-current");
        expect(within(gang).getByRole("link", { name: "Analyser" })).toHaveAttribute("href", "#/analyser");
    });

    it("har opslagene (Information, Dokumentation) i deres egen navigation", async () => {
        await visApp("#/information");
        const opslag = screen.getByRole("navigation", { name: "Opslag" });
        expect(tekster(opslag)).toEqual(["Information", "Dokumentation"]);
        expect(within(opslag).getByRole("link", { name: "Information" })).toHaveAttribute("aria-current", "page");
        // Den gamle samlede navigation findes ikke længere.
        expect(screen.queryByRole("navigation", { name: "Områder" })).toBeNull();
    });

    it("har Hent data igen og tema i skinnen, og 'Spring til indhold' er stadig første fokusstop", async () => {
        const { container } = await visApp("#/analyser");
        const skinne = container.querySelector<HTMLElement>(".fjv-skinne")!;
        expect(within(skinne).getByRole("button", { name: "Hent data igen" })).toBeInTheDocument();
        expect(within(skinne).getByRole("button", { name: /Tema:/ })).toBeInTheDocument();
        const første = container.querySelector<HTMLElement>("a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])");
        expect(første?.textContent).toBe("Spring til indhold");
    });
});

// Runde 19 (designplanen 3.5.5): "Hent data igen" kvitterer, når afstemningen lykkedes. En fejl bliver i den faste linje
// under skinnen; kvitteringer er kun til succes (lib/kvittering.ts).
describe("Hent data igen kvitterer kun ved succes", () => {
    beforeEach(() => { afstemMock.mockReset(); kvitterMock.mockReset(); });
    afterEach(() => { window.location.hash = ""; });
    const tryk = async (skinne: HTMLElement) => {
        await act(async () => { within(skinne).getByRole("button", { name: "Hent data igen" }).click(); });
        await act(async () => { await Promise.resolve(); });
    };

    it("vellykket afstemning: én kvittering", async () => {
        afstemMock.mockResolvedValue(undefined);
        const { container } = await visApp("#/analyser");
        await tryk(container.querySelector<HTMLElement>(".fjv-skinne")!);
        expect(afstemMock).toHaveBeenCalledTimes(2);                                    // ved åbning og ved trykket
        expect(kvitterMock).toHaveBeenCalledTimes(1);
        expect(kvitterMock.mock.calls[0][0]).toMatchObject({ titel: "Kørsler afstemt" });
    });

    it("afstemningen kaster: ingen kvittering", async () => {
        afstemMock.mockRejectedValue(new Error("forbindelsen døde"));
        const { container } = await visApp("#/analyser");
        await tryk(container.querySelector<HTMLElement>(".fjv-skinne")!);
        expect(afstemMock).toHaveBeenCalledTimes(2);
        expect(kvitterMock).not.toHaveBeenCalled();
    });
});

describe("kontekstlinjen: hvor er jeg", () => {
    beforeEach(() => { afstemMock.mockReset(); afstemMock.mockResolvedValue(undefined); });
    afterEach(() => { window.location.hash = ""; });

    it("viser området som link og sidens titel", async () => {
        await visApp("#/konfiguration/andeby");
        const linje = await screen.findByRole("navigation", { name: "Hvor er du" });
        expect(within(linje).getByRole("link", { name: "Konfiguration" })).toHaveAttribute("href", "#/konfiguration");
        expect(await within(linje).findByText("Andeby — fiktivt referenceværk")).toHaveAttribute("aria-current", "page");
    });

    it("viser også sidens underområde (Analyser › Sammenligning › titlen)", async () => {
        await visApp("#/analyser/sammenlign/a/b");
        const linje = await screen.findByRole("navigation", { name: "Hvor er du" });
        await within(linje).findByText("Hvad er tanken værd? · scenarie mod reference");
        expect([...linje.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["Analyser", "Sammenligning", "Hvad er tanken værd? · scenarie mod reference"]);
    });

    it("står uden for <main>, så 'Spring til indhold' også springer den over", async () => {
        const { container } = await visApp("#/scenarier");
        const linje = await screen.findByRole("navigation", { name: "Hvor er du" });
        expect(container.querySelector("main")!.contains(linje)).toBe(false);
    });
});

describe("en ukendt adresse er sin egen tilstand (I15)", () => {
    beforeEach(() => { afstemMock.mockReset(); afstemMock.mockResolvedValue(undefined); });
    afterEach(() => { window.location.hash = ""; });

    it("#/findes/ikke: siger, hvilken adresse der ikke findes, og giver vejene videre — uden at vise et område i stedet", async () => {
        const { container } = await visApp("#/findes/ikke");
        const tilstand = container.querySelector<HTMLElement>("[data-fejl='ukendt-rute']")!;
        expect(within(tilstand).getByRole("heading", { name: "Adressen findes ikke" })).toBeInTheDocument();
        expect(tilstand.textContent).toContain("#/findes/ikke");
        // Vejen videre: standardområdet som knap, og alle områder som links.
        expect(within(tilstand).getByRole("link", { name: "Til Konfiguration" })).toHaveAttribute("href", "#/konfiguration");
        expect(tekster(tilstand).filter((t) => t !== "Til Konfiguration")).toEqual(["Konfiguration", "Scenarier", "Analyser", "Information", "Dokumentation"]);
        // Før: Konfiguration blev tegnet under en advarsel, og fanen Konfiguration stod som aktiv.
        expect(container.querySelector("p[data-omraade]")).toBeNull();
        expect(container.querySelectorAll(".fjv-skinne [aria-current='page']").length).toBe(0);
        expect(screen.queryByRole("navigation", { name: "Hvor er du" })).toBeNull();
    });

    it("den tomme adresse er forsiden og ingen fejl", async () => {
        const { container } = await visApp("");
        expect(container.querySelector("[data-fejl='ukendt-rute']")).toBeNull();
        expect(container.querySelector("p[data-omraade='konfiguration']")).not.toBeNull();
        expect(within(screen.getByRole("navigation", { name: "Arbejdsgang" })).getByRole("link", { name: "Konfiguration" })).toHaveAttribute("aria-current", "page");
    });
});

describe("skallens form (layout.css)", () => {
    const css = readFileSync(resolve(__dirname, "styles/layout.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const blok = (medie: RegExp) => { const m = medie.exec(css); if (!m) return ""; let i = m.index + m[0].length, dybde = 1; const start = i; for (; i < css.length && dybde > 0; i++) dybde += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0; return css.slice(start, i - 1); };
    const regel = (kilde: string, vaelger: RegExp) => [...kilde.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => vaelger.test(m[1].trim())).map((m) => m[2]).join(" ");

    it("bred skærm: skinnen er en fast venstre spalte, der bliver stående ved rul", () => {
        const bred = blok(/@media \(min-width: 1180px\)\s*\{/);
        expect(regel(bred, /^\.fjv-app$/)).toMatch(/grid-template-columns:\s*var\(--l-skinne\) minmax\(0, 1fr\)/);
        expect(regel(bred, /^\.fjv-skinne$/)).toMatch(/position:\s*sticky/);
        expect(css).toMatch(/--l-skinne:\s*208px/);
    });
    it("under 1180 px folder skinnen til en top, så indholdet får hele bredden (Fabric-iframen)", () => {
        // Uden for mediereglen er skallen én spalte.
        expect(regel(css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, ""), /^\.fjv-app$/)).not.toMatch(/grid-template-columns:\s*var\(--l-skinne\)/);
    });
    it("telefon: punkterne ombrydes og skrumper aldrig under deres ord — intet ruller, intet skæres af (I1)", () => {
        // Runde 17, del I (leads afgørelse I1; AF17A-5, DG-D3): ved 320 px stod "Konfiguratio" og "InformationDokumentation",
        // fordi trinnene var tre lige store celler (minmax(0, 1fr)) med `white-space: nowrap`, og opslagene delte linje med
        // knapperne. jsdom har intet layout og ingen medieregler; layout.mjs R1 måler afskæringen i Chrome.
        const smal = blok(/@media \(max-width: 899px\)\s*\{/);
        for (const liste of [/^\.fjv-skinne-trin(, \.fjv-skinne-opslag)?$/, /^(\.fjv-skinne-trin, )?\.fjv-skinne-opslag$/]) {
            const r = regel(smal, liste);
            expect(r).not.toMatch(/minmax\(0/);
            expect(r).toMatch(/flex-wrap:\s*wrap/);
        }
        // Hvert punkt er mindst så bredt som sit ord (flex-shrink 0), og opslagene skrumper heller ikke for knapperne.
        expect(regel(smal, /^\.fjv-skinne-trin > li, \.fjv-skinne-opslag > li$/)).toMatch(/flex:\s*1 0 auto/);
        expect(regel(smal, /^\.fjv-skinne nav \+ nav$/)).toMatch(/flex:\s*1 0 auto/);
        expect(regel(smal, /\.fjv-skinne/)).not.toMatch(/overflow-x:\s*auto/);
    });
    it("sidefoden står nederst i vinduet, også når siden er kort (I26) — og en kort side ruller ikke", () => {
        // Målt efter trin 5 på #/findes/ikke: siden var 3 px (≥ 1180), 55 px (1024) og 159 px (390) højere end vinduet,
        // fordi indholdsspalten selv var 100vh og stod UNDER signaturlinjen og den foldede skinne. Sidefoden lå derfor
        // under vinduets kant på telefon. Nu er det skallen, der er 100vh: skinnen tager sin højde, indholdet resten,
        // og signaturlinjen ligger oven på første række i stedet for at have sin egen.
        const uden = css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, "");
        expect(regel(uden, /^\.fjv-app$/)).toMatch(/min-height:\s*100vh/);
        expect(regel(uden, /^\.fjv-app$/)).toMatch(/grid-template-rows:\s*auto 1fr/);
        expect(regel(css, /^\.fjv-hoved$/)).not.toMatch(/min-height:\s*100vh/);
        expect(regel(uden, /^\.fjv-app > \.grafisk-linje$/)).toMatch(/grid-area:\s*1 \/ 1 \/ 2 \/ -1/);
        expect(regel(blok(/@media \(min-width: 1180px\)\s*\{/), /^\.fjv-app$/)).toMatch(/grid-template-rows:\s*1fr/);
        expect(regel(css, /^\.fjv-indhold$/)).toMatch(/flex:\s*1 0 auto/);
    });
});
