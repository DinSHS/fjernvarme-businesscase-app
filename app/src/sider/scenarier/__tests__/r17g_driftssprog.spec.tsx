// Runde 17, del G, trin 6 (UX-gennemgangens fund 5 og 12): forslaget i driftssprog.
//
//   Før   "reference", "scenarie", "så kun knappen er forskellig", `tank_lav i drift`, gab og HiGHS, kildehenvisninger og
//         "Standard: Som modelrepoet kører …" (to gange) stod på samme niveau som valgene. En gul advarsel om
//         produktionsprofilen stod der altid, også når profilen dækkede perioden.
//   Nu    "Som i dag" og "Ændret" over reference og scenarie, sætningen før kørslen, tid og kørsler — og så knappen.
//         *Justér* (periode, balancemarked, varmelast) og *Grundlag og antagelser* (modelrepoets forklaring og kilde,
//         gabet som egen antagelse, tabellen over forskellene) er foldet sammen. Profiladvarslen kommer kun, når profilen
//         ikke dækker perioden.
import { cleanup, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { tjekPeriode } from "../logik";
import { nulstilParbestillinger } from "../parbestilling";
import { KNAPPER } from "../viden.data";
import { BLADE, PARAMETRE } from "./regnet.testdata";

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
const forslag = () => document.querySelector<HTMLElement>(".fs-forslag")!;
const fold = (navn: RegExp) => [...forslag().querySelectorAll("details")].find((d) => navn.test(d.querySelector("summary")?.textContent ?? ""));
/** Det, der ses uden at åbne en fold. */
const synligt = () => { const k = forslag().cloneNode(true) as HTMLElement; k.querySelectorAll("details").forEach((d) => d.remove()); return k.textContent ?? ""; };

describe("forslaget: Som i dag og Ændret, tid og kørsler, så knappen", () => {
    it("to sider med driftens ord: hvad der er som i dag, og hvad der er ændret", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const som = within(forslag()).getByRole("group", { name: /^Som i dag/ });
        const ændret = within(forslag()).getByRole("group", { name: /^Ændret/ });
        expect(som).toHaveTextContent("(reference)");
        expect(ændret).toHaveTextContent("(scenarie)");
        expect(ændret).toHaveTextContent(/tank_lav og tank_hoej slået fra/);              // før: "tank_lav i drift · Fra"
        expect(som).toHaveTextContent(/Værket, som det står/);
    });
    // Del H, P3.5 (leads afgørelse H7): detaljelisten står nu EFTER knappen, så handlingen er tæt på spørgsmålet på telefon.
    it("detaljerne står efter knappen (del H); tid og kørsler står i resuméet over den (runde 19)", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const dl = forslag().querySelector(".fs-dl")!;
        // Runde 19: Tid og Kørsler stod både i resuméet og her, med "(appens skøn)" to gange. Uden genbrug står de kun i resuméet.
        expect([...dl.querySelectorAll("dt")].map((d) => d.textContent)).toEqual(["Periode", "Balancemarked", "Varmelast", "Dine pladser i køen"]);
        const resumé = forslag().querySelector(".fs-resume")!;
        expect(resumé.textContent).toMatch(/2 nye kørsler · .* pr\. kørsel \(appens skøn\)/);   // forventetVarighed er appens eget skøn
        expect((forslag().textContent!.match(/appens skøn/g) ?? []).length).toBe(1);
        const knap = within(forslag()).getByRole("button", { name: "Regn begge (2 kørsler)" });
        expect(knap.compareDocumentPosition(dl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(resumé.compareDocumentPosition(knap) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    it("Justér og Grundlag og antagelser er foldet sammen; knappen står før dem", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const justér = fold(/^Justér periode, balancemarked og varmelast$/)!;
        const grundlag = fold(/^Grundlag og antagelser$/)!;
        expect(justér.open).toBe(false);                                                    // før: felterne stod fremme
        expect(grundlag.open).toBe(false);
        expect(within(justér).getByRole("combobox", { name: /Periode/ })).toBeInTheDocument();
        expect(within(justér).getByRole("checkbox", { name: /Med balancering/ })).toBeInTheDocument();
        const knap = within(forslag()).getByRole("button", { name: "Regn begge (2 kørsler)" });
        expect(knap.compareDocumentPosition(justér) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
    it("modelrepoets forklaring og kilde og gabet som egen antagelse står under Grundlag og antagelser", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const grundlag = fold(/^Grundlag og antagelser$/)!;
        const knap = KNAPPER.find((k) => k.id === "tankens_vaerdi")!;
        expect(grundlag).toHaveTextContent(knap.forklaring);
        expect(grundlag).toHaveTextContent(knap.kilde);
        expect(grundlag).toHaveTextContent(/egen antagelse/);                               // gabet: appens egen antagelse
        expect(forslag()).toHaveTextContent(/egen antagelse/);
        expect(within(grundlag).getByRole("table")).toBeInTheDocument();                    // forskellene, felt for felt
    });
    it("det synlige er driftens sprog: ingen knap, gab, HiGHS, sti eller kildehenvisning", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        const t = synligt();
        for (const ord of [/knap/i, /HiGHS/, /mip-gap/, /README\.md/, /\.yaml/, / i drift/, /Standard: /]) expect(t).not.toMatch(ord);
        expect(document.body.textContent).not.toMatch(/så kun knappen er forskellig/);
        // Standarden nævnes én gang (før: under både balancemarked og varmelast).
        expect((forslag().textContent!.match(/Som modelrepoet kører/g) ?? []).length).toBeLessThanOrEqual(1);
    });
    it("et spørgsmål med et valg (hvilken enhed) viser valget før knappen, ikke i Justér", () => {
        side(["nyt", "andeby", "enhedens_vaerdi", "vinter"]);
        const justér = fold(/^Justér/)!;
        const valg = within(forslag()).getAllByRole("combobox").filter((c) => !justér.contains(c));
        expect(valg.length).toBeGreaterThan(0);
    });
});

describe("produktionsprofilen advares kun, når den ikke dækker perioden (fund 12)", () => {
    const profil = (start: string, slut: string) => tjekPeriode(start, slut, BLADE, { medBalancering: false, idag: "2026-11-26" }).fund.filter((f) => /profil/i.test(f.tekst));
    it("vintervinduet ligger inden for Andebys solprofil: ingen advarsel", () => {
        expect(profil("2026-01-05", "2026-01-16")).toEqual([]);                             // før: altid en gul advarsel
    });
    it("efter profilens sidste time: advarsel med profilens dækning", () => {
        const f = profil("2026-10-05", "2026-10-06");
        expect(f).toHaveLength(1);
        expect(f[0].tekst).toMatch(/01-01-2025.*03-10-2026/);
    });
    it("på siden: ingen profiladvarsel ved vintervinduet", () => {
        side(["nyt", "andeby", "tankens_vaerdi", "vinter"]);
        expect(forslag().textContent).not.toMatch(/produktionsprofil/i);
    });
});
