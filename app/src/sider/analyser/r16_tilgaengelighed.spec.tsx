// Runde 16, punkt 4 (UX-gennemgangen 18. november 2026, afsnit 2 og 3.3): tilgængelighed i Analyser.
//  (a) ⓘ-linkene i tabeloverskrifterne var 11,5 × 16 px; WCAG 2.5.8 kræver et klikmål på mindst 24 × 24 px.
//  (b) `aria-label` stod på et element uden rolle (grafernes forklaring, to gange på sammenligningssiden) — attributten
//      er ikke tilladt dér, og en skærmlæser læser den ikke.
//  (c) Rækkerne i kørselslisten kunne kun åbnes med musen (onClick på <tr>, intet link og intet fokus).
// Spring-til-indhold-linket (d) er skallens og står i src/App.spring.spec.tsx.
// Skrevet FØR rettelsen og kørt mod den gamle kode: alle fejlede.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { DataTilstand } from "@/components/layout";
import type { Side } from "./anbefaling";
import { profil, samlNoegletal, type Koersel, type Noegletal, type Scenarie } from "./beregn";
import { Forklaring } from "./grafer";
import { KoerselTabel } from "./liste-tabel";
import { grupper, listeRaekker, type ListeGrundlag } from "./sammensaetning";

// Stilarket læses fra disken: en `?raw`-import af en .css-fil er tom under vitest (CSS behandles ikke i testmiljøet).
const css = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "analyser.css"), "utf8");

afterEach(cleanup);

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
const scenarier = new Map<string, Scenarie>();
function side(id: string, navn: string, objektiv: number, uden = false, refId?: string, periode: [string, string] = ["2026-01-05", "2026-01-06"]): Side {
    const input = [ind("vaerk", "storage.tank.enabled", "true"), ind("scenarie", "_koersel.start", JSON.stringify(periode[0])), ind("scenarie", "_koersel.slut", JSON.stringify(periode[1])),
        ind("scenarie", "_koersel.med_balancering", "false"), ...(uden ? [ind("aendring", "storage.tank.enabled", "false")] : [])];
    const k = {
        id, scenarie_id: `s-${id}`, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", kilde: "app", bestilt: new Date("2026-11-24T09:00:00Z"), bestilt_af: "a@example.org",
        model_commit: "939228aa048563c8498382a79d207c8b03fbda57", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    scenarier.set(`s-${id}`, { id: `s-${id}`, navn, vaerk_id: "v", arkiveret: false, med_balancering: false, reference_scenarie_id: refId ?? null } as Scenarie);
    return { k, navn, vaerkNavn: "Andeby", input, profil: profil(k, "Andeby", null, input),
        samlet: samlNoegletal([{ id: `n-${id}`, koersel_id: id, gruppe: "objektiv", noegle: "objektiv_dkk", vaerdi: objektiv } as Noegletal]) };
}
const SIDER = [side("ref", "Tank · reference", 866_567.72), side("scen", "Tank · uden tank", 867_219.55, true, "s-ref")];
const grundlag: ListeGrundlag = { sider: SIDER, scenarier, koder: new Map([["v", "andeby"]]), bekraeft: new Map() };
function tabel(onAabn = vi.fn()) {
    const rk = listeRaekker(grundlag);
    const r = render(<KoerselTabel grupper={grupper(rk)} raekker={[]} flere={false} sortering={null} onSorter={() => {}} valgte={[]} onVaelg={() => {}} onAabn={onAabn} levende={new Map()} />);
    return { ...r, onAabn };
}

/** Deklarationerne i den første regel, hvis selektor er præcis `selektor` (i områdets stilark, eller i `kilde`). */
function regel(selektor: string, kilde = css): Record<string, string> {
    const m = new RegExp(`(?:^|\\})\\s*${selektor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m").exec(kilde);
    if (!m) return {};
    return Object.fromEntries(m[1].split(";").map((d) => d.split(":").map((x) => x.trim())).filter((d) => d.length === 2));
}
const px = (v: string | undefined) => (v && /^\d+(\.\d+)?px$/.test(v) ? Number.parseFloat(v) : 0);

// Runde 17 (del C, trin 4): forklaringen stod kun som `title` på et link til ordlisten — den kunne ikke læses på touch
// eller med tastaturet (designgennemgangens E14). ⓘ er nu en knap med en popover (components/layout/Hjaelp.tsx); linket
// til ordlisten står inde i forklaringen. Klikmålet på 24 × 24 px er popoverknappens (.fjv-hjaelp i layout.css).
describe("(a) ⓘ i tabeloverskrifterne: en forklaring, der kan læses uden mus, i et klikmål på mindst 24 × 24 px (WCAG 2.5.8)", () => {
    it("overskriften har en forklaringsknap — og forklaringen står ikke længere kun i en title", () => {
        const { container } = tabel();
        const knapper = [...container.querySelectorAll<HTMLElement>("thead button.fjv-hjaelp")];
        expect(knapper.length).toBeGreaterThan(5);
        expect(knapper.every((k) => /^Forklaring: /.test(k.getAttribute("aria-label") ?? ""))).toBe(true);
        expect(container.querySelectorAll("thead .fjv-a-kl-info").length).toBe(0);      // før: <a class="fjv-a-kl-info" title="…">ⓘ</a>
    });
    it("tastatur: Enter på ⓘ viser forklaringen med link til ordlisten; Escape lukker og giver fokus tilbage", async () => {
        const bruger = userEvent.setup();
        tabel();
        const knap = screen.getByRole("button", { name: "Forklaring: Rolle" });
        knap.focus();
        await bruger.keyboard("{Enter}");
        const dialog = await screen.findByRole("dialog", { name: "Forklaring: Rolle" });
        expect(dialog).toHaveTextContent(/Reference eller scenarie i et par/);
        expect(within(dialog).getByRole("link", { name: /ordlisten/i })).toHaveAttribute("href", expect.stringContaining("#/information/ordliste"));
        await bruger.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(knap).toHaveFocus();
    });
    it("knappen har en mindste bredde og højde på 24 px og en boks, de gælder for", () => {
        const layout = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../../styles/layout.css"), "utf8");
        const r = regel(".fjv-hjaelp", layout);
        expect(px(r["min-width"]), "min-width").toBeGreaterThanOrEqual(24);
        expect(px(r["min-height"]), "min-height").toBeGreaterThanOrEqual(24);
        expect(r.display).toMatch(/^inline-(flex|block)$/);                            // min-* virker ikke på et inline-element
    });
});

describe("(b) aria-label står kun, hvor attributten er tilladt", () => {
    const uden_rolle = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>("div[aria-label], span[aria-label], p[aria-label]")].filter((e) => !e.getAttribute("role")).map((e) => e.outerHTML.slice(0, 80));
    it("grafernes forklaring har en rolle, der kan bære navnet", () => {
        const { container } = render(<Forklaring serier={[{ navn: "Reference", plads: 0 }, { navn: "Scenarie", plads: 1 }]} />);
        expect(container.querySelector("[aria-label='Forklaring']")).not.toBeNull();
        expect(uden_rolle(container)).toEqual([]);                                     // før: <div class="fjv-a-forklaring" aria-label="Forklaring">
    });
    it("skelettet 'Henter data' har en rolle", () => {
        const { container } = render(<DataTilstand h={{ data: undefined, fejl: undefined, indlæser: true, genindlæs: () => {} }}>{() => null}</DataTilstand>);
        expect(container.querySelector("[aria-label='Henter data']")).not.toBeNull();
        expect(uden_rolle(container)).toEqual([]);
    });
    it("kørselslisten har ingen aria-label på et element uden rolle", () => {
        expect(uden_rolle(tabel().container)).toEqual([]);
    });
});

// Codex-review af runde 16 (P3): linkets tekst var kun scenariets navn. Parflowet giver alle par af samme spørgsmål
// samme navne, så det samme Andeby-spørgsmål kørt 5.–7. januar og 8.–10. juni 2026 gav to links med samme navn i
// skærmlæserens linkliste. Værk og periode stod ved siden af linket, ikke i dets navn. Fejlede før rettelsen.
describe("(c) kørselslinkene kan skelnes i en linkliste: navnet bærer værk og periode", () => {
    const VINTER: [string, string] = ["2026-01-05", "2026-01-07"], SOMMER: [string, string] = ["2026-06-08", "2026-06-10"];
    const to = [side("vinter", "Tank · reference", 1_148_826.78, false, undefined, VINTER), side("sommer", "Tank · reference", 212_000, false, undefined, SOMMER)];
    const vis = () => {
        const rk = listeRaekker({ sider: to, scenarier, koder: new Map([["v", "andeby"]]), bekraeft: new Map() });
        const r = render(<KoerselTabel grupper={grupper(rk)} raekker={[]} flere={false} sortering={null} onSorter={() => {}} valgte={[]} onVaelg={() => {}} onAabn={() => {}} levende={new Map()} />);
        return { ...r, datoer: Object.fromEntries(rk.map((x) => [x.k.id, x.periode.datoer])) as Record<string, string> };
    };
    it("to kørsler med samme scenarienavn har hvert sit tilgængelige navn — i tabellen", () => {
        const { container, datoer } = vis();
        const tabel = container.querySelector<HTMLElement>("table")!;
        const navne = within(tabel).getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("#/analyser/")).map((a) => [a.getAttribute("href"), a.getAttribute("aria-label")]);
        expect(new Set(navne.map(([, n]) => n)).size).toBe(2);                         // før: begge uden aria-label, samme tekst
        for (const id of ["vinter", "sommer"]) {
            const navn = navne.find(([h]) => h === `#/analyser/${id}`)![1]!;
            expect(navn.startsWith("Tank · reference")).toBe(true);                    // den synlige tekst står først (WCAG 2.5.3)
            expect(navn).toContain("Andeby");
            expect(navn).toContain(datoer[id]);
        }
        expect(datoer.vinter).not.toBe(datoer.sommer);
        // Skærmlæserens opslag: linket findes på sit fulde navn.
        expect(within(tabel).getByRole("link", { name: `Tank · reference (Andeby, ${datoer.sommer})` }).getAttribute("href")).toBe("#/analyser/sommer");
    });
    it("… og i kortene på smal skærm", () => {
        const { container, datoer } = vis();
        const kort = [...container.querySelectorAll<HTMLAnchorElement>("a.fjv-a-kl-kort-navn")];
        expect(kort).toHaveLength(2);
        expect(kort.map((a) => a.getAttribute("aria-label")).sort()).toEqual([`Tank · reference (Andeby, ${datoer.vinter})`, `Tank · reference (Andeby, ${datoer.sommer})`].sort());
    });
});

describe("(c) en række i kørselslisten kan åbnes med tastaturet", () => {
    it("navnet er et link til kørslen — et fokusstop, som Enter åbner", () => {
        const { container } = tabel();
        const links = [...container.querySelectorAll<HTMLAnchorElement>("tbody tr[data-valgbar] td[data-kolonne='spoergsmaal'] a")];
        expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual(expect.arrayContaining([
            ["Tank · reference", "#/analyser/ref"], ["Tank · uden tank", "#/analyser/scen"],
        ]));                                                                           // før: [] — navnet var en <span>
        expect(links.every((a) => a.tabIndex === 0)).toBe(true);
    });
    it("et klik på linket åbner én gang (linkets egen adresse), ikke også rækkens klik", () => {
        const { container, onAabn } = tabel();
        const a = container.querySelector<HTMLAnchorElement>("tbody td[data-kolonne='spoergsmaal'] a")!;
        fireEvent.click(a);
        expect(onAabn).not.toHaveBeenCalled();
        // Rækkens klik virker som før for musen.
        fireEvent.click(container.querySelector("tbody tr[data-valgbar] td[data-kolonne='objektiv']")!);
        expect(onAabn).toHaveBeenCalledTimes(1);
    });
});
