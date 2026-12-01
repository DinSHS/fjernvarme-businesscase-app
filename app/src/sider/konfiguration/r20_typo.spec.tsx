// Runde 20, typografi og tæthed (designplanen, afsnit 3.4 punkt 1-6).
//
//   Typeskala    kortets titel 15/22, et trin under sidens budskab (16) og over brødteksten; appnavnet, guidens grupper og
//                nøgletallene har egne størrelser; forsidens H2 i et kort er ikke større end kortets titel.
//   Rå nøgler    cellen viser "Varmepumpe", "høj" og "kr./MWh"; casens rå værdi står i foldet ved stien.
//   El-fanen     tidsintervallet hedder "kl. 06-21"; folden er en rækkegruppe i samme tabel (kolonnerne springer ikke).
//   Værker       kode og navn i én celle (navnet kun, når det siger mere end koden); på telefon én linje pr. værk.
//   Enheder      på telefon ét kort pr. enhed (stablet) i stedet for otte kolonner, der rullede.
//   Vægte        tre tokens (--v-brod/--v-etiket/--v-titel); de ubrugte --font-weight-* er væk.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Parameterændring } from "@/lib/data/skriv";
import { Tabel } from "@/components/layout";
import { ElTarif } from "./Afsnit";
import { Enheder } from "./Enheder";
import { FeltListe } from "./FeltListe";
import { grupper, type Blad } from "./gruppering";
import { egetNavn, vaerkLinje } from "./oversigt-logik";
import type { RedigeringsTilstand } from "./useRedigering";
import { validerVaerk } from "./validering";
import { visEnhed, visFeltDansk } from "./vis";
import { baandNavn } from "./tarif";

afterEach(cleanup);
class RO { observe() {} unobserve() {} disconnect() {} }
vi.stubGlobal("ResizeObserver", RO);

const SRC = resolve(__dirname, "../..");
const læs = (sti: string) => readFileSync(resolve(SRC, sti), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regel = (css: string, vaelger: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");
const layout = læs("styles/layout.css");
const px = (navn: string) => Number(new RegExp(`${navn}:\\s*([\\d.]+)px`).exec(layout)![1]);

const andeby = new Map(Object.entries(MODELSPEJL.cases.andeby.blade).map(([s, [v]]) => [s, v]));
const blade: Blad[] = [...andeby].map(([sti, vaerdi_json]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));
const g = grupper(blade);
const RED = (aktiv: boolean) => ({ aktiv, udkast: new Map(), sæt: () => {} });
function rt(aktiv = false) {
    const send = vi.fn<(æ: readonly Parameterændring[]) => Promise<boolean>>(async () => true);
    return { nu: andeby, grundFund: validerVaerk(andeby), fund: [], red: RED(aktiv), sender: false, svar: undefined, send, inputFejl: [], blokerende: [], ændringer: [], fortryd: () => {} } as unknown as RedigeringsTilstand;
}
const vp = g.efterId("enheder").objekter.find((o) => o.navn === "vp_luft_vand")!;
const blad = (sti: string) => [...vp.blade, ...g.efterId("el").blade, ...g.efterId("el").objekter.flatMap((o) => o.blade)].find((b) => b.sti === sti)!;

describe("typeskala", () => {
    it("kortets titel er 15/22: over brødteksten og et trin under sidens budskab", () => {
        expect(px("--t-kort-titel")).toBe(15);
        expect(px("--t-kort-titel-lh")).toBe(22);
        expect(px("--t-kort-titel")).toBeGreaterThan(px("--t-brod"));
        expect(px("--t-kort-titel")).toBeLessThan(px("--t-budskab"));
    });
    it("appnavnet, guidens grupper og nøgletallene følger ikke korttitlen", () => {
        // Appnavnet i 15 px gjorde navnet bredere end skinnen; grupperne og nøgletallene står inde i et kort med titel.
        expect(regel(layout, ".fjv-appnavn")).toMatch(/font-size:\s*14px/);
        const kf = læs("sider/konfiguration/konfiguration.css");
        expect(regel(kf, ".kf-gruppefelt legend")).toMatch(/font-size:\s*14px/);
        expect(regel(kf, ".kf-noegletal strong")).toMatch(/font-size:\s*14px/);
    });
    it("forsidens H2 i kortet står i underafsnittets størrelse; læsevisningens skala er uændret", () => {
        const info = læs("sider/information/information.css");
        expect(regel(info, '[data-md="i-kort"] .fjv-md-h[data-niveau="2"]')).toMatch(/font-size:\s*var\(--t-underafsnit\)/);
        expect(px("--t-underafsnit")).toBeLessThanOrEqual(px("--t-kort-titel"));
        expect(readFileSync(resolve(SRC, "sider/information/Forside.tsx"), "utf8")).toMatch(/<div data-md="i-kort"><MarkdownBlokke/);
        expect(regel(læs("sider/dokumentation/markdown/markdown.css"), '.fjv-md-h[data-niveau="2"]')).toMatch(/font-size:\s*var\(--t-afsnit\)/);
    });
});

describe("skriftvægte", () => {
    it("tre tokens i layout.css: 400, 600 og 700", () => {
        expect(regel(layout, ":root")).toMatch(/--v-brod:\s*400;[\s\S]*--v-etiket:\s*600;[\s\S]*--v-titel:\s*700;/);
    });
    it("side- og korttitler bruger titlens vægt; tabelhoved, knapper og mærker etikettens", () => {
        for (const v of [".fjv-side-titel", ".fjv-kort-titel"]) expect(regel(layout, v), v).toMatch(/font-weight:\s*var\(--v-titel\)/);
        for (const v of [".fjv-tabel th", ".fjv-maerke", ".fjv-knap"]) expect(regel(layout, v), v).toMatch(/font-weight:\s*var\(--v-etiket\)/);
    });
    it("de ubrugte --font-weight-* er slettet, og intet læser dem", () => {
        expect(læs("global.css")).not.toMatch(/--font-weight-/);
        expect(readFileSync(resolve(SRC, "styles/layout.css"), "utf8")).not.toMatch(/var\(--font-weight-/);
    });
});

describe("rå nøgler og enheder i visningen", () => {
    it("enhedstype og brændsel står kun med det danske navn; den rå værdi står i foldet ved stien", () => {
        expect(visFeltDansk(blad("units.vp_luft_vand.type"))).toBe("Varmepumpe");
        render(<FeltListe blade={[blad("units.vp_luft_vand.type")]} visAlle red={RED(false)} />);
        expect(document.querySelector(".kf-vaerdi")!.textContent).toBe("Varmepumpe");
        fireEvent.click(screen.getByRole("button", { name: /Forklaring og kilde/ }));
        expect(document.querySelector(".kf-sti")!.textContent).toBe("units.vp_luft_vand.type: heat_pump");
    });
    it("en værdi uden dansk navn viser kun stien i foldet", () => {
        render(<FeltListe blade={[blad("units.vp_luft_vand.var_om")]} visAlle red={RED(false)} />);
        fireEvent.click(screen.getByRole("button", { name: /Forklaring og kilde/ }));
        expect(document.querySelector(".kf-sti")!.textContent).toBe("units.vp_luft_vand.var_om");
    });
    it("DKK står som kr. i enhedskolonnen, ikke i kataloget", () => {
        expect(visEnhed("DKK/MWh varme")).toBe("kr./MWh varme");
        expect(visEnhed("DKK")).toBe("kr.");
        expect(visEnhed("MW el")).toBe("MW el");
        render(<FeltListe blade={[blad("units.vp_luft_vand.var_om")]} visAlle red={RED(false)} />);
        expect(screen.getAllByRole("cell")[2].textContent).toBe("kr./MWh varme");
    });
    it("tarifbånd og tarifprofilens enhed står på dansk i visningen; redigeringen bruger casens nøgle", () => {
        expect(baandNavn("hoej")).toBe("høj");
        expect(baandNavn("ukendt_baand")).toBe("ukendt_baand");
        expect(visFeltDansk(blad("electricity.tariff_consumption.net_tariff.seasons.vinter.weekday.21-24"))).toBe("høj");
        expect(visFeltDansk(blad("electricity.tariff_consumption.unit"))).toBe("kr./MWh");
        render(<ElTarif g={g} rt={rt(true)} visAlle />);
        const valg = [...document.querySelectorAll('tr[data-sti$="vinter.weekday.21-24"] option')].map((o) => (o as HTMLOptionElement).value);
        expect(valg).toContain("hoej");
    });
    it("Elafgift-kortet siger, hvad de to nøgler er", () => {
        render(<ElTarif g={g} rt={rt()} visAlle={false} />);
        expect(screen.getByText("Elafgift (electricity_tax) · kr./MWh")).toBeInTheDocument();
        expect(screen.getByText("Elafgift, dokumentation (elafgift_net) · kr./MWh")).toBeInTheDocument();
        // Ugeskemaets forklaring bruger båndets danske navn.
        expect(document.querySelector(".kf-forklaring-raekke")!.textContent).toMatch(/høj: /);
        expect(document.querySelector(".kf-forklaring-raekke")!.textContent).not.toMatch(/hoej/);
    });
});

describe("El-fanen: intervallerne i samme tabel", () => {
    it("et tidsinterval hedder kun sit interval; ⓘ har det fulde navn", () => {
        render(<ElTarif g={g} rt={rt(true)} visAlle={false} />);
        const rk = document.querySelector('tr[data-sti="electricity.tariff_consumption.net_tariff.seasons.vinter.weekday.06-21"]')!;
        expect(rk.querySelector(".kf-feltnavn")!.textContent).toBe("kl. 06-21");
        expect(rk.querySelector(".kf-mere-knap")!.getAttribute("aria-label")).toMatch(/^Forklaring og kilde: Bånd for tidsinterval \(hverdag\)/);
        expect(document.querySelector('tr[data-sti="electricity.tariff_consumption.net_tariff.bands.hoej"] .kf-feltnavn')!.textContent).toBe("Tarifbånd · høj");
    });
    it("feltkortet har én tabel med ét hoved; folden er en rækkegruppe, og brugerens valg holder", () => {
        render(<ElTarif g={g} rt={rt()} visAlle={false} />);
        const kort = document.querySelector(".kf-foldknap")!.closest(".fjv-kort")!;
        expect(kort.querySelectorAll("table")).toHaveLength(1);
        expect(kort.querySelectorAll("thead")).toHaveLength(1);
        expect(kort.querySelector("details.kf-feltfold")).toBeNull();
        const knap = screen.getByRole("button", { name: /^Tidsintervaller/ });
        fireEvent.click(knap);
        fireEvent.click(knap);
        expect(knap).toHaveAttribute("aria-expanded", "false");
        expect(knap).not.toHaveAttribute("aria-controls");
    });
    it("knappen og foldens overskrifter gør ikke tabellen bredere (contain), og rækken er en blok på telefon", () => {
        const kf = læs("sider/konfiguration/konfiguration.css");
        expect(regel(kf, ".kf-foldknap")).toMatch(/contain:\s*inline-size/);
        expect(regel(kf, ".kf-foldraekker .kf-gruppetekst")).toMatch(/contain:\s*inline-size/);
        // Telefon: også cellerne er blokke. En tabelcelle i en blokrække krymper til indholdet, og med contain blev knappen
        // og foldens overskrift 0 px brede (ét bogstav pr. linje ved 390 px).
        expect(kf).toMatch(/@media \(max-width: 639px\) \{\s*\.kf-felter tr\.kf-foldrad, \.kf-felter tr\.kf-foldrad > td, \.kf-felter \.kf-foldraekker tr\.kf-gruppe > td \{ display: block; \}\s*\}/);
        // Pilen er appens foldemarkør "›" med fast bredde, som .fs-fold.
        expect(regel(kf, ".kf-foldknap::before")).toMatch(/content: "\\203A".*width: 12px/);
        // Pilens drejning ligger bag reduceret bevægelse.
        expect(kf).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{ \.kf-foldknap::before \{ transition: transform 200ms/);
    });
});

describe("Værker", () => {
    it("navnet står kun, når det siger mere end koden", () => {
        expect(egetNavn({ navn: "Andeby", kode: "andeby" })).toBeNull();
        expect(egetNavn({ navn: " andeby ", kode: "andeby" })).toBeNull();
        expect(egetNavn({ navn: "Billund Varme, spor A", kode: "billund_sporA" })).toBe("Billund Varme, spor A");
    });
    it("telefonens linje: revision, enheder og lagre i ental og flertal", () => {
        expect(vaerkLinje(1, { enheder: 8, enhederTil: 6, lagre: 2 })).toBe("rev. 1 · 6/8 enheder · 2 lagre");
        expect(vaerkLinje(3, { enheder: 1, enhederTil: 1, lagre: 1 })).toBe("rev. 3 · 1/1 enheder · 1 lager");
        expect(vaerkLinje(2, undefined)).toBe("rev. 2");
    });
});

describe("Tabel linje: én linje pr. række på telefon", () => {
    const rækker = [{ k: "andeby" }, { k: "billund_sporA" }];
    const vis = (onVælg?: (r: { k: string }) => void) => render(<Tabel rækker={rækker} nøgle={(r) => r.k} valgt="andeby" onVælg={onVælg}
        kolonner={[{ navn: "Kode", vis: (r) => r.k }]} linje={(r) => <>linje {r.k}</>} />);
    const medBredde = (telefon: boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: telefon && q === "(max-width: 639px)", addEventListener: () => {}, removeEventListener: () => {} }));
    afterEach(() => { vi.unstubAllGlobals(); vi.stubGlobal("ResizeObserver", RO); });
    it("over 640 px (og uden matchMedia) står tabellen", () => {
        vis();
        expect(screen.getByRole("table")).toBeInTheDocument();
        expect(document.querySelector(".fjv-linjeliste")).toBeNull();
    });
    it("under 640 px en liste; en valgbar linje er en knap, og den valgte er markeret", () => {
        medBredde(true);
        const valgt = vi.fn();
        vis(valgt);
        expect(screen.queryByRole("table")).toBeNull();
        const knapper = screen.getAllByRole("button");
        expect(knapper.map((k) => k.textContent)).toEqual(["linje andeby", "linje billund_sporA"]);
        expect(knapper[0]).toHaveAttribute("aria-current", "true");
        fireEvent.click(knapper[1]);
        expect(valgt).toHaveBeenCalledWith(rækker[1]);
        const css = regel(layout, ".fjv-linje");
        expect(css).toMatch(/overflow-wrap:\s*anywhere/);
        expect(css).toMatch(/min-height:\s*var\(--l-kontrol-h\)/);
    });
    it("tillægget (værkernes 'Til eksport') står ved siden af knappen, ikke i den", () => {
        medBredde(true);
        render(<Tabel rækker={rækker} nøgle={(r) => r.k} onVælg={() => {}} kolonner={[{ navn: "Kode", vis: (r) => r.k }]}
            linje={(r) => <>linje {r.k}</>} linjeTillaeg={(r) => <a href={`#/${r.k}`}>Til eksport</a>} />);
        const links = screen.getAllByRole("link", { name: "Til eksport" });
        expect(links).toHaveLength(2);
        expect(links[0].closest("button")).toBeNull();
        expect(links[0].closest("li")!.querySelector("button.fjv-linje")!.textContent).toBe("linje andeby");
    });
});

describe("Enhedstabellen på telefon", () => {
    it("er stablet: ét kort pr. enhed med kolonnens navn foran hver værdi", () => {
        render(<Enheder g={g} rt={rt()} visAlle={false} kode="andeby" valgt="vp_luft_vand" blade={blade} scenarieAendringer={[]} scenarier={[]} gåTil={() => {}} />);
        const tabel = document.querySelector(".kf-spalte:first-child table")!;
        expect(tabel).toHaveAttribute("data-stablet", "true");
        expect(tabel.querySelector("td[data-kolonne='Type']")).not.toBeNull();
    });
});
