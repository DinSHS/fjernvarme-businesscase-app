// Runde 17, del G, trin 4 (UX-gennemgangens fund 6, 7 og 11; leads afgørelser G1 og G2): spørgsmålene er en radiogruppe.
//
//   Før   16 trykknapper med forklaringen kun i `title` (ses ikke på touch); 6 ekspertspørgsmål om balancemarkedet først;
//         de utilgængelige lysegrå og `disabled` midt mellem de mulige (kan ikke nås med tastaturet), og én grund nævnte
//         et andet værk ved navn.
//   Nu    *Mest brugt* (tank, balancemarked, enhed) står åbent øverst; hver øvrig gruppe er en lukket fold med antal; de
//         utilgængelige står i en lukket fold nederst med grunden i almindeligt sprog. Forklaringen er synlig tekst.
//         *Mest brugt*, gruppernes navne og forklaringerne er appens egne (viden/spoergsmaal_visning.json, egen antagelse).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { KNAPPER, SPOERGSMAAL_VISNING } from "../viden.data";
import { PARAMETRE } from "./regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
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

const side = (sti: string[]) => render(<Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />);
const gruppe = () => screen.getByRole("radiogroup", { name: "Spørgsmål til Andeby" });
const radioer = () => within(gruppe()).queryAllByRole("radio");
const spm = (r: HTMLElement) => r.querySelector("strong")?.textContent;
const navn = (id: string) => KNAPPER.find((k) => k.id === id)!.spoergsmaal;
const fold = (tekst: RegExp) => within(gruppe()).getByRole("button", { name: tekst });

describe("spørgsmålene er en radiogruppe med synlig forklaring", () => {
    it("radioer i en navngivet gruppe, ingen trykknapper, ingen title", () => {
        side(["nyt", "andeby"]);
        expect(radioer().length).toBeGreaterThan(0);                                       // før: ingen radiogruppe
        expect(screen.queryAllByRole("button", { pressed: false })).toHaveLength(0);
        for (const r of radioer()) {
            expect(r).not.toHaveAttribute("title");
            const id = KNAPPER.find((k) => k.spoergsmaal === spm(r))!.id;
            expect(r).toHaveTextContent(SPOERGSMAAL_VISNING.korte[id]);                    // forklaringen står som tekst
        }
    });
    it("det valgte spørgsmål er markeret (aria-checked) og er gruppens tabstop", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const valgt = radioer().filter((r) => r.getAttribute("aria-checked") === "true");
        expect(valgt.map(spm)).toEqual(["Hvad er tanken værd?"]);
        expect(radioer().filter((r) => r.tabIndex === 0)).toEqual(valgt);
    });
    it("piletasterne flytter valget til næste og forrige synlige spørgsmål", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const tank = radioer().find((r) => spm(r) === "Hvad er tanken værd?")!;
        tank.focus();
        fireEvent.keyDown(tank, { key: "ArrowDown" });
        const næste = radioer().find((r) => r.getAttribute("aria-checked") === "true")!;
        expect(spm(næste)).toBe(navn(SPOERGSMAAL_VISNING.mest_brugt[1]));
        expect(document.activeElement).toBe(næste);
        fireEvent.keyDown(næste, { key: "ArrowUp" });
        expect(spm(radioer().find((r) => r.getAttribute("aria-checked") === "true")!)).toBe("Hvad er tanken værd?");
    });
});

describe("Mest brugt øverst, de øvrige grupper foldet (G1, G2)", () => {
    it("uden valg står kun Mest brugt åbent: tank, balancemarked, enhed", () => {
        side(["nyt", "andeby"]);
        expect(radioer().map(spm)).toEqual(SPOERGSMAAL_VISNING.mest_brugt.map(navn));     // før: 16 knapper, balancemarkedet først
        expect(within(gruppe()).getByText("Mest brugt")).toBeInTheDocument();
    });
    it("hver øvrig gruppe er en lukket fold med antal i overskriften", () => {
        side(["nyt", "andeby"]);
        const priser = fold(/^Priser og afgifter \(3\)$/);
        expect(priser).toHaveAttribute("aria-expanded", "false");
        fireEvent.click(priser);
        expect(priser).toHaveAttribute("aria-expanded", "true");
        expect(radioer().map(spm)).toEqual(expect.arrayContaining([navn("braendselspris"), navn("co2_pris"), navn("elafgift")]));
        // Folderne: alle grupper med et spørgsmål, der kan stilles, undtagen Mest brugt — og hver af dem tæller rigtigt.
        const folder = within(gruppe()).getAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));
        const ialt = folder.reduce((s, b) => s + Number(/\((\d+)\)$/.exec(b.textContent ?? "")?.[1] ?? 0), 0);
        expect(ialt + SPOERGSMAAL_VISNING.mest_brugt.length).toBe(KNAPPER.length);
    });
    it("gruppen med det valgte spørgsmål er åben, også via et link", () => {
        side(["nyt", "andeby", "co2_pris", "vinter"]);
        expect(fold(/^Priser og afgifter/)).toHaveAttribute("aria-expanded", "true");
        expect(radioer().find((r) => r.getAttribute("aria-checked") === "true")).toHaveTextContent(navn("co2_pris"));
    });
    it("Mest brugt og forklaringerne er appens egne, markeret som egen antagelse i viden/", () => {
        const fil = JSON.parse(readFileSync(resolve(__dirname, "../../../../../viden/spoergsmaal_visning.json"), "utf8"));
        expect(fil.egen_antagelse).toMatch(/appens egne formuleringer/);
        expect(fil.mest_brugt).toEqual(["tankens_vaerdi", "balancemarkedets_vaerdi", "enhedens_vaerdi"]);
        // Modelrepoets forklaring er uændret i knapper.json og bruges stadig (under Grundlag og antagelser).
        expect(KNAPPER.find((k) => k.id === "tankens_vaerdi")!.forklaring).toMatch(/^Slå alle lagre fra i scenariet/);
    });
});

describe("spørgsmål, der ikke kan stilles, står i en fold nederst (fund 11)", () => {
    it("en lukket fold med antal; ingen spærrede knapper mellem de mulige", () => {
        side(["nyt", "andeby"]);
        const ikke = fold(/^Kan ikke stilles til Andeby \(2\)$/);
        expect(ikke).toHaveAttribute("aria-expanded", "false");
        expect(document.querySelectorAll("main button:disabled")).toHaveLength(0);         // før: to disabled knapper
        const alle = within(gruppe()).getAllByRole("button").filter((b) => b.hasAttribute("aria-expanded"));
        expect(alle.at(-1)).toBe(ikke);                                                    // nederst
    });
    it("grunden er almindeligt sprog og nævner kun dette værk", () => {
        side(["nyt", "andeby"]);
        fireEvent.click(fold(/^Kan ikke stilles til Andeby/));
        const punkter = within(gruppe()).getAllByRole("listitem");
        expect(punkter.map((p) => p.querySelector("strong")?.textContent)).toEqual([navn("nettabsmodel"), navn("maalt_varmelast")]);
        expect(punkter[0]).toHaveTextContent("Andeby har ingen fysisk nettabsmodel i værksdataene.");
        // Ingen andre værker: ingen værkskode fra knapper.json (ud over dette værks) står i en grund.
        const andre = new Set(KNAPPER.flatMap((k) => k.tilgaengelig_i).map((k) => k.split("_")[0]).filter((k) => k !== "andeby"));
        for (const p of punkter) for (const a of andre) expect(p.textContent!.toLowerCase()).not.toContain(a);
        expect(within(punkter[1]).getByRole("link")).toHaveAttribute("href", "#/konfiguration/andeby/tidsserier");
    });
});
