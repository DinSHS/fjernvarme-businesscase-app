// Runde 19 (designplanen punkt 17): en Kørsler-side uden en eneste kørsel viser kun vejen videre. Anbefalinger, Sammenlign
// og værktøjsrækken kommer med den første kørsel. Giver et filter 0 kørsler, bliver alt stående, så filteret kan slås fra.
// Er der kun skjulte røgtests, siger sidens budskab det; kortet tilføjer ikke "0 grupper …".
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Liste from "./liste";

type Raekke = { id: string; k: { id: string; vaerk_id: string }; side: { vaerkNavn: string }; rolle: { type: string }; oprindelse: { type: string } };
const raekke = (id: string, rolle: string, oprindelse = "app"): Raekke => ({ id, k: { id, vaerk_id: "v" }, side: { vaerkNavn: "Andeby" }, rolle: { type: rolle }, oprindelse: { type: oprindelse } });
const prøve = vi.hoisted(() => ({ raekker: [] as unknown[] }));

vi.mock("./anbefaling-data", () => ({ useAnbefalingsData: () => ({ data: { sider: [] }, fejl: undefined, indlæser: false, genindlæs: () => {} }) }));
vi.mock("./forklaring", () => ({ SammensaetningForklaring: () => null }));
vi.mock("./liste-tabel", () => ({ KoerselTabel: () => null }));
vi.mock("./sammensaetning", async (original) => ({
    ...(await original<typeof import("./sammensaetning")>()),
    listeRaekker: () => prøve.raekker,
    // Et markedsfilter giver 0 kørsler; uden filter står alle.
    filtrer: (r: unknown[], f: { markeder: string }) => (f.markeder ? [] : r),
    grupper: (r: unknown[]) => (r.length ? [{ noegle: "a", type: "par", raekker: r }] : []),
    sorterGrupper: (g: unknown[]) => g,
    eksempel: () => null,
    titelOpslag: () => new Map(),
}));
vi.mock("@/lib/data/frossen-profil", () => ({ useKortFrossenProfil: () => ({ data: new Map() }) }));

afterEach(() => { cleanup(); prøve.raekker = []; });
const sidensBudskab = (c: HTMLElement) => c.querySelector(".fjv-side-budskab")?.textContent;
const kortetsBudskab = (c: HTMLElement) => c.querySelector("article.fjv-kort .fjv-kort-budskab");

describe("Kørsler uden en eneste kørsel", () => {
    it("viser kun Stil et spørgsmål: ingen Anbefalinger, ingen Sammenlign og ingen værktøjsrække", () => {
        prøve.raekker = [];
        const { container } = render(<Liste gåTil={() => {}} />);
        expect(screen.getByRole("link", { name: "Stil et spørgsmål" })).toHaveAttribute("href", "#/scenarier/nyt");
        expect(screen.queryByRole("button", { name: "Anbefalinger" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Sammenlign/ })).toBeNull();
        expect(container.querySelector(".fjv-a-filtre")).toBeNull();
        expect(container.textContent).toContain("Ingen kørsler endnu.");
    });

    it("et filter, der giver 0 kørsler, lader alt stå, så filteret kan slås fra igen", () => {
        prøve.raekker = [raekke("r", "reference"), raekke("s", "scenarie")];
        const { container } = render(<Liste gåTil={() => {}} />);
        fireEvent.change(screen.getByRole("combobox", { name: /Markeder/ }), { target: { value: "spot" } });
        expect(screen.getByRole("button", { name: "Anbefalinger" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /^Sammenlign/ })).toBeInTheDocument();
        expect(container.querySelector(".fjv-a-filtre")).not.toBeNull();
        expect(screen.queryByRole("link", { name: "Stil et spørgsmål" })).toBeNull();
        expect(container.textContent).toContain("Ingen kørsler passer til filtrene.");
    });
});

describe("kun skjulte røgtests", () => {
    it("sidens budskab nævner røgtestene, ikke filtrene, og kortet siger ikke '0 grupper'", () => {
        prøve.raekker = [raekke("t1", "enkelt", "roegtest"), raekke("t2", "enkelt", "roegtest")];
        const { container } = render(<Liste gåTil={() => {}} />);
        expect(sidensBudskab(container)).toBe("Ingen kørsler at vise: 2 røgtests er skjult.");   // før: "… passer til filtrene."
        expect(container.textContent).not.toContain("passer til filtrene");
        expect(kortetsBudskab(container)).toBeNull();                                           // før: "0 grupper med reference …"
        expect(container.textContent).toContain("Der er kun 2 røgtests, og de er skjult.");
    });
});
