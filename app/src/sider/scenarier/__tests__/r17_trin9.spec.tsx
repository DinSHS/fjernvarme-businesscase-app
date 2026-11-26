// Runde 17, del D, trin 9: Nyt scenarie (designgennemgangens fund 7; E2, E3).
//
//   Trinlinjen     Bestillingsforløbet havde ingen fremdrift: trin 1–4 var almindelige korttitler. Nu viser en linje øverst,
//                  hvor man er (Værk › Spørgsmål › Opsætning › Bekræft), regnet af det, der er valgt.
//   Spørgsmålene   stod som 16 ens knapper i et gitter med gruppen som småt. Nu er de en liste, grupperet under gruppens navn.
//   Opsætningen    (E3) tre kontroller i 190 px brede spalter: valget var skåret af, og hjælpen var seks linjer à 30 tegn.
//                  Nu står etiketten til venstre og kontrollen med sin hjælp til højre, i fuld bredde.
//   Ordrepanelet   (E2) "Bekræft og kør" stod i et smalt kort under folden. Nu er det en spalte for sig, der bliver stående
//                  ved rul, og efter bestillingen viser det forløbet for de to kørsler.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";
import { Forloeb } from "../forloeb";
import { nytTrin } from "../forloeb-logik";
import { nulstilParbestillinger } from "../parbestilling";
import { KNAPPER } from "../viden.data";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const side = (sti: string[]) => <Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />;
const trin = () => [...within(screen.getByRole("navigation", { name: "Forløb" })).getAllByRole("listitem")].map((l) => [l.textContent?.replace(/^\d+/, "").trim(), l.getAttribute("data-tilstand"), l.getAttribute("aria-current")]);

describe("trinlinjen viser, hvor i bestillingen man er", () => {
    it("den rene funktion: første trin, der ikke er klaret, er det aktuelle", () => {
        expect(nytTrin({ vaerk: false, spoergsmaal: false, opsaetning: false, bestilt: false })).toBe(0);
        expect(nytTrin({ vaerk: true, spoergsmaal: false, opsaetning: false, bestilt: false })).toBe(1);
        expect(nytTrin({ vaerk: true, spoergsmaal: true, opsaetning: false, bestilt: false })).toBe(2);
        expect(nytTrin({ vaerk: true, spoergsmaal: true, opsaetning: true, bestilt: false })).toBe(3);
        expect(nytTrin({ vaerk: true, spoergsmaal: true, opsaetning: true, bestilt: true })).toBe(4);
    });
    it("uden et valgt spørgsmål står man ved Spørgsmål; værket er klaret", () => {
        render(side(["nyt"]));
        expect(trin()).toEqual([["Værk", "klaret", null], ["Spørgsmål", "nu", "step"], ["Opsætning", "senere", null], ["Bekræft", "senere", null]]);
    });
    it("med et spørgsmål og en gyldig opsætning står man ved Bekræft", () => {
        render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect(trin()).toEqual([["Værk", "klaret", null], ["Spørgsmål", "klaret", null], ["Opsætning", "klaret", null], ["Bekræft", "nu", "step"]]);
    });
});

describe("trinlinjens punkter er genveje til deres kort", () => {
    // På telefon ligger "Bekræft" under værket, 16 spørgsmål og opsætningen (målt: y = 3.532 px af 3.788).
    it("et trin med et kort på siden er en knap, der ruller til kortet; et trin uden er kun tekst", () => {
        const { unmount } = render(side(["nyt", "andeby"]));
        const linje = () => within(screen.getByRole("navigation", { name: "Forløb" }));
        expect(linje().getAllByRole("button").map((b) => b.textContent?.replace(/^\d+/, ""))).toEqual(["Værk", "Spørgsmål"]);
        unmount();
        render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect(linje().getAllByRole("button").map((b) => b.textContent?.replace(/^\d+/, ""))).toEqual(["Værk", "Spørgsmål", "Opsætning", "Bekræft"]);
        const maal = document.getElementById("nyt-trin-4")!;
        expect(maal.querySelector("h2")?.textContent).toMatch(/^4 · Bekræft og kør/);
        expect(maal).toHaveAttribute("data-maal", "true");                    // lander under kontekstlinjen (scroll-margin)
        const rul = vi.fn();
        maal.scrollIntoView = rul;
        linje().getByRole("button", { name: /Bekræft/ }).click();
        expect(rul).toHaveBeenCalledWith({ block: "start" });
    });
    // Del E (Codex P3.1): genvejen rullede, men fokus blev på trinlinjens knap. Målt ved 390 px: næste Tab gik til
    // værkstabellen, rullede op til scrollY = 278 og efterlod ordrepanelet 2.867 px under vinduets top.
    it("genvejen flytter også fokus til kortet, så næste Tab fortsætter dér", () => {
        render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        const maal = document.getElementById("nyt-trin-4")!;
        maal.scrollIntoView = vi.fn();
        const fokus = vi.spyOn(maal, "focus");
        within(screen.getByRole("navigation", { name: "Forløb" })).getByRole("button", { name: /Bekræft/ }).click();
        expect(maal).toHaveAttribute("tabindex", "-1");                       // kan få fokus, men er ikke selv et tabstop
        expect(fokus).toHaveBeenCalledWith({ preventScroll: true });          // rulningen er scrollIntoView's (under kontekstlinjen)
        expect(document.activeElement).toBe(maal);                            // før: trinlinjens knap
        expect(within(maal).getByRole("button", { name: /Bekræft og kør/ })).toBeInTheDocument();   // det, næste Tab når
        for (const i of [1, 2, 3]) expect(document.getElementById(`nyt-trin-${i}`)).toHaveAttribute("tabindex", "-1");
    });
});

describe("spørgsmålene er grupperet", () => {
    it("hver gruppe er et navngivet sæt knapper, i knappernes rækkefølge", () => {
        render(side(["nyt", "andeby"]));
        const grupper = [...new Set(KNAPPER.map((k) => k.gruppe))];
        const sæt = screen.getAllByRole("group").filter((g) => g.classList.contains("fs-valg-gruppe"));
        expect(sæt.map((g) => g.getAttribute("aria-label"))).toEqual(grupper);
        // Hvert spørgsmål står én gang, under sin egen gruppe.
        for (const g of sæt) {
            const forventet = KNAPPER.filter((k) => k.gruppe === g.getAttribute("aria-label")).map((k) => k.spoergsmaal);
            expect(within(g).getAllByRole("button").map((b) => b.querySelector("strong")?.textContent)).toEqual(forventet);
        }
        expect(screen.getAllByRole("button").filter((b) => b.closest(".fs-valg")).length).toBe(KNAPPER.length);
    });
    it("det valgte spørgsmål er trykket ned (som før)", () => {
        render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect(screen.getAllByRole("button", { pressed: true }).map((b) => b.querySelector("strong")?.textContent)).toEqual(["Hvad er tanken værd?"]);
    });
});

describe("tre spalter: valg, opsætning og et ordrepanel, der følger med", () => {
    it("opsætningen og ordrepanelet er hver sin spalte; ordrepanelet er et klæbende kort", () => {
        const { container } = render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        const ramme = container.querySelector(".fs-nyt")!;
        expect([...ramme.children].map((c) => c.className)).toEqual(["fs-nyt-valg", "fs-nyt-opsaetning", "fs-nyt-ordre"]);
        expect(ramme.querySelector(".fs-nyt-valg")!.querySelectorAll("h2")).toHaveLength(1);                // 2 · Spørgsmål (værket står over, del G)
        expect(ramme.querySelector(".fs-nyt-opsaetning h2")?.textContent).toMatch(/^3 · Reference og scenarie/);
        const ordre = ramme.querySelector(".fs-nyt-ordre [data-layout='kort']")!;
        expect(ordre.querySelector("h2")?.textContent).toMatch(/^4 · Bekræft og kør/);
        expect(ordre).toHaveAttribute("data-klaeb", "true");                                                // før: et 4/12-kort under folden
        expect(within(ordre as HTMLElement).getByRole("button", { name: "Bekræft og kør begge" })).toBeEnabled();
    });
    it("uden et spørgsmål er der kun valgspalten", () => {
        const { container } = render(side(["nyt", "andeby"]));
        expect([...container.querySelector(".fs-nyt")!.children].map((c) => c.className)).toEqual(["fs-nyt-valg"]);
    });
    it("rammen siger, om opsætningen er der: uden spørgsmål er fasen 'valg', med spørgsmål 'opsaetning'", () => {
        const { container } = render(side(["nyt", "andeby"]));
        expect(container.querySelector(".fs-nyt")).toHaveAttribute("data-fase", "valg");
        cleanup();
        const med = render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect(med.container.querySelector(".fs-nyt")).toHaveAttribute("data-fase", "opsaetning");
    });
});

describe("forløbet efter bestilling", () => {
    it("viser kørslens trin og status: i kø, regner, færdig", () => {
        const vis = (status: string | undefined) => { cleanup(); render(<Forloeb navn="Reference" status={status} />); return [...screen.getAllByRole("listitem")].map((l) => [l.textContent, l.getAttribute("data-tilstand")]); };
        expect(vis("koe")).toEqual([["I kø", "nu"], ["Regner", "senere"], ["Færdig", "senere"]]);
        expect(vis("koerer")).toEqual([["I kø", "klaret"], ["Regner", "nu"], ["Færdig", "senere"]]);
        expect(vis("indlaeser")).toEqual([["I kø", "klaret"], ["Regner", "nu"], ["Færdig", "senere"]]);
        expect(vis("faerdig")).toEqual([["I kø", "klaret"], ["Regner", "klaret"], ["Færdig", "klaret"]]);
        // Status kendes ikke endnu (listen er ikke hentet igen): bestilt, i kø.
        expect(vis(undefined)).toEqual([["I kø", "nu"], ["Regner", "senere"], ["Færdig", "senere"]]);
    });
    it("en fejlet eller annulleret kørsel siger det med ord (ikke kun med en farve)", () => {
        render(<Forloeb navn="Scenarie" status="fejl" />);
        expect(screen.getByRole("group", { name: "Scenarie: Fejl" })).toBeInTheDocument();
        expect(screen.getByText("Fejl")).toHaveAttribute("data-tone", "fejl");
    });
});

describe("opsætningens form (scenarier.css)", () => {
    const css = readFileSync(resolve(__dirname, "../scenarier.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const blok = (medie: RegExp) => [...css.matchAll(new RegExp(medie.source + "\\s*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}", "g"))].map((m) => m[1]).join(" ");
    const regel = (kilde: string, vaelger: string) => [...kilde.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");
    it("E3: etiketten til venstre, kontrollen og hjælpen til højre, når spalten er bred nok (container, ikke vindue)", () => {
        expect(regel(css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, ""), ".fs-felter")).not.toMatch(/minmax\(min\(100%, 190px\)/);
        expect(regel(css, ".fs-felter")).toMatch(/container-type:\s*inline-size/);
        const bred = blok(/@container \(min-width: 30rem\)/);
        expect(regel(bred, ".fs-felt")).toMatch(/grid-template-columns:\s*minmax\(0, 12rem\) minmax\(0, 1fr\)/);
    });
    it("E2: tre spalter fra 1280 px; derunder to, og på telefon én", () => {
        expect(regel(blok(/@media \(min-width: 1280px\)/), ".fs-nyt")).toMatch(/grid-template-columns:[^;]*minmax\(0, 1fr\)[^;]*18rem/);
        expect(regel(blok(/@media \(min-width: 1280px\)/), ".fs-nyt-ordre")).toMatch(/position:\s*sticky/);
        expect(regel(blok(/@media \(min-width: 1400px\)/), ".fs-nyt")).toMatch(/grid-template-columns:[^;]*minmax\(0, 1fr\)[^;]*20rem/);
        expect(regel(blok(/@media \(min-width: 900px\)/), ".fs-nyt")).toMatch(/grid-template-columns:\s*minmax\(0, 19rem\) minmax\(0, 1fr\)/);
        expect(regel(css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, ""), ".fs-nyt")).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
    });
    it("før et spørgsmål er valgt, bruger valgene hele bredden: værket til venstre, spørgsmålsgrupperne i spalter (set i billedet: én smal søjle og tom plads)", () => {
        const b = blok(/@media \(min-width: 900px\)/);
        expect(regel(b, '.fs-nyt[data-fase="valg"]')).toMatch(/grid-template-columns:\s*minmax\(0, 1fr\)/);
        expect(regel(b, '.fs-nyt[data-fase="valg"] .fs-nyt-valg')).toMatch(/grid-template-columns:\s*minmax\(0, 19rem\) minmax\(0, 1fr\)/);
        expect(regel(b, '.fs-nyt[data-fase="valg"] .fs-valg')).toMatch(/grid-template-columns:\s*repeat\(auto-fill, minmax\(min\(100%, 16rem\), 1fr\)\)/);
    });
});
