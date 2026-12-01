// Runde 17, del D, trin 8: Konfiguration (designgennemgangens fund 3; K1, K2; break-ui E7).
//
//   Feltlisten   vendte hierarkiet om: værdien stod 600–1050 px fra sin etiket, og fire af fem linjer pr. felt var sti,
//                forklaring og kilde i lille skrift. Nu står værdien VED etiketten (tabellen strækkes ikke til kortets
//                bredde), og sti, forklaring, kommentar og kilde ligger bag et fold pr. felt (ⓘ). I redigering er foldet
//                åbent: dér er forklaringen det, man skriver efter. Fejl og advarsler er aldrig foldet væk.
//   Telefon      tabellen havde tre kolonner i 358 px, og måleenheden blev skåret af ("4,462" uden MW). Under 640 px er
//                hvert felt en blok: navnet, og under det værdien med sin enhed.
//   Inspektøren  den valgte enheds felter står VED SIDEN AF enhedstabellen (før under den, med COP-kortet strakt 1.700 px).
//   E7           et værk med en kode på 60 tegn gjorde værkslisten bredere end kortet; kode og navn må nu ombryde.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Parameterændring } from "@/lib/data/skriv";
import { Enheder } from "./Enheder";
import { FeltListe } from "./FeltListe";
import { grupper, type Blad } from "./gruppering";
import type { RedigeringsTilstand } from "./useRedigering";
import { validerVaerk } from "./validering";

afterEach(cleanup);
// COP-kurven måler sin bredde med ResizeObserver, som jsdom ikke har.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

const andeby =new Map(Object.entries(MODELSPEJL.cases.andeby.blade).map(([s, [v]]) => [s, v]));
const blade: Blad[] = [...andeby].map(([sti, vaerdi_json]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));
const g = grupper(blade);
const vp = g.efterId("enheder").objekter.find((o) => o.navn === "vp_luft_vand")!;
const RED = (aktiv: boolean) => ({ aktiv, udkast: new Map(), sæt: () => {} });
function rt(aktiv = false) {
    const send = vi.fn<(æ: readonly Parameterændring[]) => Promise<boolean>>(async () => true);
    return { nu: andeby, grundFund: validerVaerk(andeby), fund: [], red: RED(aktiv), sender: false, svar: undefined, send, inputFejl: [], blokerende: [] } as unknown as RedigeringsTilstand;
}
const css = readFileSync(resolve(__dirname, "konfiguration.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const blok = (medie: RegExp) => [...css.matchAll(new RegExp(medie.source + "\\s*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}", "g"))].map((m) => m[1]).join(" ");
const regel = (kilde: string, vaelger: string) => [...kilde.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === vaelger).map((m) => m[2]).join(" ");

describe("feltlisten: værdien ved etiketten, forklaring og kilde bag et fold", () => {
    const maks = vp.blade.find((b) => b.rel === "p_max_heat")!;
    it("et felt er én række: navn, værdi, enhed — uden sti, forklaring og kilde", () => {
        render(<FeltListe blade={[maks]} visAlle={false} red={RED(false)} />);
        const raekke = document.querySelector(`tr[data-sti="${maks.sti}"]`)!;
        expect(raekke.querySelectorAll("td")).toHaveLength(3);
        expect(raekke.querySelector(".kf-feltnavn")?.textContent).toBe("Maks. varmeeffekt");
        expect(raekke.querySelector(".kf-vaerdi")?.textContent).toBe("4,462");
        expect(raekke.querySelectorAll("td")[2].textContent).toBe(maks.post!.enhed);
        // Før stod sti, forklaring og kilde som fire linjer under navnet i hver række.
        expect(document.querySelector(".kf-sti")).toBeNull();
        expect(document.querySelector(".kf-forklaring")).toBeNull();
        expect(document.querySelector("table")).toHaveClass("kf-felter");
    });
    it("ⓘ ved navnet åbner feltets forklaring, sti og kilde i en række under feltet — og lukker den igen", () => {
        render(<FeltListe blade={[maks]} visAlle={false} red={RED(false)} />);
        const knap = screen.getByRole("button", { name: "Forklaring og kilde: Maks. varmeeffekt" });
        expect(knap).toHaveAttribute("aria-expanded", "false");
        fireEvent.click(knap);
        expect(knap).toHaveAttribute("aria-expanded", "true");
        const mere = document.getElementById(knap.getAttribute("aria-controls")!)!;
        expect(mere.tagName).toBe("TR");
        expect(mere.querySelector(".kf-sti")?.textContent).toBe(maks.sti);
        expect(mere.querySelector(".kf-forklaring")?.textContent).toBe(maks.post!.forklaring);
        expect(mere.querySelector("td")).toHaveAttribute("colspan", "3");          // i fuld bredde: flytter ikke værdikolonnen
        fireEvent.click(knap);
        expect(document.querySelector(".kf-forklaring")).toBeNull();
    });
    it("i redigering er forklaringen åben: det er den, man skriver efter", () => {
        render(<FeltListe blade={[maks]} visAlle={false} red={RED(true)} />);
        expect(screen.getByRole("button", { name: "Forklaring og kilde: Maks. varmeeffekt" })).toHaveAttribute("aria-expanded", "true");
        expect(document.querySelector(".kf-forklaring")?.textContent).toBe(maks.post!.forklaring);
    });
    // Del E (Codex P3.4): foldens tilstand var "slået om i forhold til udgangspunktet", og udgangspunktet skifter med
    // Redigér. Målt i Chrome: aria-expanded false -> true (ⓘ) -> false (Redigér) — forklaringen forsvandt, netop som den
    // skulle bruges. Prøven ovenfor monterede listen direkte i redigering uden et brugervalg.
    it("en forklaring, brugeren har åbnet, bliver stående, når der trykkes Redigér — og en lukket bliver lukket", () => {
        const anden = vp.blade.find((x) => x.sti !== maks.sti)!;
        const knapper = () => screen.getAllByRole("button", { name: /^Forklaring og kilde: / });
        const { rerender } = render(<FeltListe blade={[maks, anden]} visAlle={false} red={RED(false)} />);
        fireEvent.click(knapper()[0]);                                       // åbnet ved læsning
        rerender(<FeltListe blade={[maks, anden]} visAlle={false} red={RED(true)} />);   // Redigér
        expect(knapper()[0]).toHaveAttribute("aria-expanded", "true");      // før: false
        expect(knapper()[1]).toHaveAttribute("aria-expanded", "true");      // urørt: åben i redigering, som før
        fireEvent.click(knapper()[1]);                                       // lukket i redigering
        rerender(<FeltListe blade={[maks, anden]} visAlle={false} red={RED(false)} />);  // Gem eller Fortryd
        expect(knapper()[1]).toHaveAttribute("aria-expanded", "false");
        expect(knapper()[0]).toHaveAttribute("aria-expanded", "true");      // brugerens valg følger med tilbage
    });
    it("en fejl ved feltet er aldrig foldet væk", () => {
        render(<FeltListe blade={[maks]} visAlle={false} red={RED(false)} fund={[{ sti: maks.sti, alvor: "fejl", besked: "Maks. skal være større end min." }]} />);
        expect(document.querySelector(`tr[data-sti="${maks.sti}"] .kf-felt-fejl`)?.textContent).toBe("Fejl: Maks. skal være større end min.");
    });
    it("tabellen strækkes ikke til kortets bredde (værdien stod 600–1050 px fra etiketten)", () => {
        expect(regel(css.replace(/@media[^{]+\{(?:[^{}]|\{[^{}]*\})*\}/g, ""), ".kf-felter")).toMatch(/width:\s*auto/);
        // Runde 19: værdien i 600 og navnet i 400 (før 650 og 650); værdien er stadig rækkens tydeligste. Runde 20: 600 er
        // etikettens token (layout.css › --v-etiket).
        expect(regel(css, ".kf-felter .kf-vaerdi")).toMatch(/font-weight:\s*var\(--v-etiket\)/);
    });
    it("telefon: hvert felt er en blok med værdien og enheden under navnet; rollerne står udtrykkeligt", () => {
        const smal = blok(/@media \(max-width: 639px\)/);
        expect(regel(smal, ".kf-felter tr")).toMatch(/display:\s*grid/);
        expect(regel(smal, ".kf-felter tr > td:first-child")).toMatch(/grid-column:\s*1 \/ -1/);
        render(<FeltListe blade={[maks]} visAlle={false} red={RED(false)} />);
        expect(screen.getByRole("table")).toHaveAttribute("role", "table");
        expect(document.querySelector(`tr[data-sti="${maks.sti}"]`)).toHaveAttribute("role", "row");
        expect(screen.getAllByRole("cell")).toHaveLength(3);
    });
});

describe("enhedsfanen: inspektøren står ved siden af enhedstabellen", () => {
    const vis = () => render(<Enheder g={g} rt={rt()} visAlle={false} kode="andeby" valgt="vp_luft_vand" blade={blade} scenarieAendringer={[]} scenarier={[]} gåTil={() => {}} />);
    it("ét gitter 8-4 med egen højde: tabellen i den brede spalte, enhedens felter og COP-kurven i den smalle", () => {
        const { container } = vis();
        const gitre = container.querySelectorAll(".fjv-gitter");
        expect(gitre).toHaveLength(1);                                             // før: to gitre under hinanden
        expect(gitre[0]).toHaveClass("fjv-gitter-8-4");
        expect(gitre[0]).toHaveAttribute("data-hoejde", "egen");
        const [tabelspalte, inspektoer] = [...gitre[0].children];
        expect(tabelspalte.querySelector("h2")?.textContent).toMatch(/^Enheder/);
        expect(inspektoer).toHaveClass("kf-inspektoer");
        expect([...inspektoer.querySelectorAll("h2")].map((h) => h.textContent)).toEqual([expect.stringMatching(/^vp_luft_vand/), expect.stringMatching(/^COP-kurve/)]);
    });
    it("enhedstabellen har de otte kolonner, der kan stå ved siden af inspektøren (start og min. op/ned står i enhedens felter)", () => {
        vis();
        const hoveder = [...document.querySelectorAll(".kf-spalte:first-child thead th")].map((h) => h.textContent);
        expect(hoveder).toEqual(["Enhed", "Type", "Til", "Min–maks MW", "Virkn. / COP", "Brændsel", "Var. D&V kr./MWh", "Balance"]);
        // De to felter er ikke væk: de står hos enheden.
        const felter = [...document.querySelectorAll(".kf-inspektoer .kf-feltnavn")].map((x) => x.textContent);
        expect(felter).toContain("Startomkostning");
    });
});

describe("E7: en lang kode eller et langt navn skærer ikke værkslistens handling af", () => {
    it("kode og navn må ombryde hvor som helst — men ikke smallere end 18 tegn — og på telefon er hvert værk én linje", () => {
        expect(regel(css, ".kf-bryd")).toMatch(/overflow-wrap:\s*anywhere/);
        // Uden mindstebredden gør "anywhere" kolonnen så smal, den kan blive ("billund_sporA" stod over fem linjer).
        expect(regel(css, ".kf-bryd")).toMatch(/min-width:\s*min\(18ch, 60vw\)/);
        const kilde = readFileSync(resolve(__dirname, "Oversigt.tsx"), "utf8");
        // K15: på telefon kunne kun kode og navn ses, og navnet var klippet. Runde 17: ét kort pr. værk (Tabel stablet).
        // Runde 20: én linje pr. værk (Tabel linje, r20_typo.spec.tsx viser linjen); kode og navn i én celle, der brydes.
        expect(kilde).toMatch(/<Tabel rækker=\{rækker\}/);
        expect(kilde).toMatch(/linje=\{\(v\) => \{/);
        expect(kilde).toMatch(/navn: "Værk", vis: \(v\) => \{[\s\S]*?<span className="kf-bryd"><span className="fjv-mono">\{v\.kode\}<\/span>/);
    });
});
