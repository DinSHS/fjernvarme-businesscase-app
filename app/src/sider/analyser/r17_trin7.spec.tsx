// Runde 17, del D, trin 7: Analyser (designgennemgangens fund 1 og 10; E8, E9, E10).
//
//   Svarkortet     Svaret var ikke det største på sammenligningssiden: størst stod scenariets niveau (24 px), differensen
//                  stod i 12,5 px, og anbefalingen kom først ved y ≈ 1190. Nu står Δ, tolerancen og anbefalingen øverst i ét
//                  kort — med de SAMME regler som Δ-kortet (intet svar, når parret ikke kan sammenlignes).
//   Sektioner      Siden var 14 ens kort uden sektioner eller ankre. Nu har den navngivne sektioner og en "På siden"-linje
//                  med adresser, der kan deles (#/analyser/sammenlign/<a>/<b>/<sektion>).
//   Kørselslisten  147 kørsler gav 18.619 px: alle rækker blev tegnet. Nu vises de første 50 (hele grupper), resten med
//                  "Vis flere" (E8). Et filter følger ikke længere sin længste valgmulighed (E9).
//   E10            Mangler en kørsel sit frosne input, viste "Hvad blev ændret" 238 rækker med "undefined". Nu én tilstand.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { maanedstabel, profil, samlNoegletal, type Koersel, type Noegletal as NT, type Scenarie } from "./beregn";
import type { Pakke } from "./data";
import { begraens, begraensGrupper } from "./liste-visning";
import { DeltaObjektiv, InputForskel, Svarkort } from "./sammenlign";
import { PaaSiden, Sektion } from "./sektioner";

afterEach(cleanup);

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): NT => ({ id: `r17t7-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as NT);
const M = "939228a000000000000000000000000000000000", D = "106b9fce9a2e3610090b1a542559024056449b88";

/** En færdig kørsel af Andeby 5.–16. januar 2026 som sammenligningssidens pakke (som i r17_a8.spec.tsx). */
function pakke(id: string, objektiv: number, egne: InputRække[] = [], gab = 0, slut = "2026-01-16"): Pakke {
    const input = [ind("vaerk", "storage.tank.enabled", "true"), ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", `"${slut}"`),
        ind("scenarie", "_koersel.med_balancering", "false"), ...egne];
    const k = {
        id, scenarie_id: `s-${id}`, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date(Date.UTC(2026, 10, 24, 11, n++)),
        model_commit: M, data_commit: D, oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal",
        objektiv_dkk: objektiv, best_bound: objektiv - gab, input_hash: id.padEnd(64, "0"),
    } as Koersel;
    return {
        k, vaerkNavn: "Andeby", vaerkKode: "andeby", scenarie: { id: k.scenarie_id, navn: id, med_balancering: false } as Scenarie,
        samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), maaneder: maanedstabel([]), input,
        profil: profil(k, "Andeby", null, input), objekter: { enheder: [], lagre: [] }, tidsserienavne: new Map(),
    };
}
const UDEN_TANK = [ind("aendring", "storage.tank.enabled", "false")];
const maerker = (c: Element) => [...c.querySelectorAll(".fjv-maerke")].map((x) => [x.textContent, x.getAttribute("data-tone")]);
const FRARAADES = { maerke: "Frarådes", tone: "advarsel" as const, saetning: "Tanken sparer ca. 24.000 kr. i perioden — behold den." };

describe("svarkortet: Δ, tolerance og anbefaling øverst", () => {
    it("scenariet er dyrere: tallet i dårlig-farven, neutralt tolerancemærke, den relative ændring og anbefalingen", () => {
        // Tallene fra demoen: reference 3.441.004,22 kr., uden tanke 3.464.520,18 kr. (+23.516 kr.).
        render(<Svarkort a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK)} anbefaling={FRARAADES} />);
        const kort = screen.getByRole("region", { name: "Svaret" });
        const tal = kort.querySelector(".fjv-a-svar-tal")!;
        expect(tal.textContent).toBe("+23,5");
        expect(tal.querySelector("[data-impact='bad']")).not.toBeNull();
        expect(kort.textContent).toContain("t.kr.");
        expect(kort.textContent).toContain("Δ driftsomkostning");
        expect(maerker(kort)).toEqual([["Større end tolerancen", "neutral"], ["+0,68 %", "neutral"], ["Frarådes", "advarsel"]]);
        expect(kort.textContent).toContain("Tanken sparer ca. 24.000 kr. i perioden — behold den.");
    });

    it("en forskel inden for tolerancen står uden virkningsfarve og med forbeholdet", () => {
        render(<Svarkort a={pakke("ref", 3_441_004.22, [], 100)} b={pakke("scen", 3_441_054.22, UDEN_TANK, 100)} />);
        const kort = screen.getByRole("region", { name: "Svaret" });
        expect(kort.querySelector(".fjv-a-svar-tal [data-impact]")).toBeNull();
        expect(maerker(kort)[0]).toEqual(["Inden for solverens tolerance", "advarsel"]);
    });

    it("kan parret ikke sammenlignes, er der intet svar (Δ-kortet og sammenligneligheden siger hvorfor)", () => {
        const { container } = render(<Svarkort a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK, 0, "2026-01-12")} anbefaling={FRARAADES} />);
        expect(container.textContent).toBe("");
    });

    it("uden anbefaling (værkets parametre er ikke hentet endnu) står Δ alene", () => {
        render(<Svarkort a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK)} />);
        expect(maerker(screen.getByRole("region", { name: "Svaret" })).map((m) => m[0])).toEqual(["Større end tolerancen", "+0,68 %"]);
    });
});

describe("Δ-kortet under svarkortet gentager ikke tallet", () => {
    it("udenTal: kun fakta (præcist beløb, tolerance, sandt Δ, relativt)", () => {
        const { container } = render(<DeltaObjektiv udenTal a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK)} />);
        expect(container.querySelector(".fjv-a-helt")).toBeNull();
        expect(maerker(container)).toEqual([]);
        expect(container.textContent).toContain("Præcist");
        expect(container.textContent).toContain("+23.516 kr.");
    });
    it("uden udenTal er kortet som før (det bruges alene på andre sider)", () => {
        const { container } = render(<DeltaObjektiv a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK)} />);
        expect(container.querySelector(".fjv-a-helt")).not.toBeNull();
        expect(maerker(container)).toEqual([["Større end tolerancen", "neutral"]]);
    });
});

describe("E10: en kørsel uden frosset input er én tilstand, ikke en tabel med 'undefined'", () => {
    it("mangler scenariets input, står det som en sætning", () => {
        const a = pakke("ref", 3_441_004.22), b = { ...pakke("scen", 3_464_520.18, UDEN_TANK), input: [] };
        const { container } = render(<InputForskel a={a} b={b} />);
        expect(container.querySelector("table")).toBeNull();                 // før: en række pr. værdi i referencen
        expect(container.textContent).not.toMatch(/undefined/);
        expect(container.textContent).toMatch(/Scenariet har intet frosset input/);
    });
    it("med input på begge sider vises forskellene som før", () => {
        const { container } = render(<InputForskel a={pakke("ref", 3_441_004.22)} b={pakke("scen", 3_464_520.18, UDEN_TANK)} />);
        expect(container.querySelector("table")).not.toBeNull();
        expect(container.textContent).toContain("storage.tank.enabled");
    });
});

describe("sektioner med ankre", () => {
    const SEKTIONER = [{ id: "svar", navn: "Svar" }, { id: "forklaring", navn: "Forklaring" }, { id: "grundlag", navn: "Grundlag" }];
    it("'På siden' er en navigation med en adresse pr. sektion, der kan deles", () => {
        render(<PaaSiden sektioner={SEKTIONER} href={(id) => `#/analyser/sammenlign/a/b/${id}`} aktiv="forklaring" />);
        const nav = screen.getByRole("navigation", { name: "På siden" });
        expect([...nav.querySelectorAll("a")].map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
            ["Svar", "#/analyser/sammenlign/a/b/svar"], ["Forklaring", "#/analyser/sammenlign/a/b/forklaring"], ["Grundlag", "#/analyser/sammenlign/a/b/grundlag"]]);
        expect(screen.getByRole("link", { name: "Forklaring" })).toHaveAttribute("aria-current", "location");
    });
    it("en sektion er et navngivet område, som ankeret kan rulle til (under kontekstlinjen)", () => {
        render(<Sektion id="grundlag" navn="Grundlag"><p>kort</p></Sektion>);
        const omraade = screen.getByRole("region", { name: "Grundlag" });
        expect(omraade.id).toBe("sektion-grundlag");
        expect(omraade).toHaveAttribute("data-maal", "true");                // scroll-margin-top (layout.css)
        expect(screen.getByRole("heading", { name: "Grundlag" })).toBeInTheDocument();
    });
});

describe("kørselslisten: de første rækker, resten med 'Vis flere' (E8)", () => {
    const rk = (n_: number) => Array.from({ length: n_ }, (_, i) => ({ id: i }));
    it("den kronologiske liste skæres ved antallet", () => {
        expect(begraens(rk(147), 50)).toEqual({ viste: rk(50), skjulte: 97 });
        expect(begraens(rk(12), 50)).toEqual({ viste: rk(12), skjulte: 0 });
    });
    it("den grupperede liste viser HELE grupper: et par deles ikke midt over", () => {
        const grupper = [{ noegle: "a", raekker: rk(30) }, { noegle: "b", raekker: rk(30) }, { noegle: "c", raekker: rk(30) }];
        const r = begraensGrupper(grupper, 50);
        expect(r.viste.map((g) => g.noegle)).toEqual(["a", "b"]);            // 60 rækker: den gruppe, der krydser grænsen, vises hel
        expect(r.skjulte).toBe(30);
        // Altid mindst én gruppe, også når den første er større end grænsen.
        expect(begraensGrupper([{ noegle: "x", raekker: rk(80) }, { noegle: "y", raekker: rk(5) }], 50).viste.map((g) => g.noegle)).toEqual(["x"]);
        expect(begraensGrupper(grupper, 200)).toEqual({ viste: grupper, skjulte: 0 });
    });
});

describe("analysernes form (analyser.css)", () => {
    const css = readFileSync(resolve(__dirname, "analyser.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const regel = (vaelger: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");
    it("nøgletallene er en stribe: ingen ramme om hvert tal, en streg imellem", () => {
        expect(regel(".fjv-ibcs-kpi-raekke > div")).not.toMatch(/border:\s*1px solid/);
        expect(regel(".fjv-ibcs-kpi-raekke > div")).not.toMatch(/border-radius/);
        expect(regel(".fjv-ibcs-kpi-raekke > div + div")).toMatch(/border-left:\s*1px solid var\(--dash-hairline\)/);
    });
    it("et filter følger ikke sin længste valgmulighed (E9), og Rolle-kolonnen brydes ikke over syv linjer (E8)", () => {
        expect(regel(".fjv-a-filtre select")).toMatch(/max-width:\s*min\(28ch, 100%\)/);
        // 26 tegn: 16 gav stadig fem linjer mod værst tænkelige data (målt i trin 11: rækker på 110 px). Fra del E er de 26
        // loftet i en bred ramme; i en smal følger bredden rammen (r17e_tabeller.spec.ts).
        expect(regel('.fjv-a-kl td[data-kolonne="rolle"]')).toMatch(/min-width:\s*clamp\([^;]*26ch\)/);
    });
    it("svarkortets tal er sidens største", () => {
        expect(regel(".fjv-a-svar-tal")).toMatch(/font-size:\s*32px/);
    });
});

describe("ruten bærer sektionen videre til sammenligningssiden", () => {
    // Prøven henter hele analyseområdet på ny (resetModules): under fuld suite tog det over 5 s i Fabric-udgaven (målt).
    it("#/analyser/sammenlign/<a>/<b>/<sektion>", { timeout: 30_000 }, async () => {
        vi.resetModules();
        vi.doMock("./liste", () => ({ default: () => <p>LISTE</p> }));
        vi.doMock("./sammenlign", () => ({ default: ({ a, b, sektion }: { a: string; b: string; sektion?: string }) => <p>SAMMENLIGN {a} {b} {sektion ?? "–"}</p> }));
        const { default: Analyser } = await import("./index");
        render(<Analyser sti={["sammenlign", "A1", "B2", "grundlag"]} gåTil={() => {}} bruger="a@example.org" />);
        expect(screen.getByText("SAMMENLIGN a1 b2 grundlag")).toBeInTheDocument();
        cleanup();
        render(<Analyser sti={["sammenlign", "A1", "B2"]} gåTil={() => {}} bruger="a@example.org" />);
        expect(screen.getByText("SAMMENLIGN a1 b2 –")).toBeInTheDocument();
        vi.doUnmock("./liste"); vi.doUnmock("./sammenlign");
    });
});
