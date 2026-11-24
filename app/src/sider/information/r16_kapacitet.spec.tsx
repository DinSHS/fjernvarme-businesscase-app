// Runde 16, punkt 3: kapacitetens udløb er INSTALLATIONENS forhold, ikke appens.
//
// Før stod én installations prøvekapacitet (navn, startdato og udløbsdato) i koden og i to dokumentationstekster, så
// enhver, der hentede repoet, fik at vide, at "regnekapaciteten udløber" en bestemt dag (UX-gennemgangen 18. november
// 2026, afsnit 3.2). Nu er datoen en valgfri installationsværdi (config/installation.json › kapacitet.udloeb, påført
// af `scripts/installation.py paafoer` i src/backend/rayfin/installation.ts), og siden og teksterne tier uden den.
//
// Datoerne her er opdigtede (2031): ingen installations dato må stå i repoet.
// Skrevet FØR rettelsen og kørt mod den gamle kode: alt fejlede (modulet fandtes ikke; siden og teksterne havde datoen).
import { cleanup, configure, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FjvSchema } from "../../../rayfin/data/schema";

type Koersel = FjvSchema["Koersel"];
const inst = vi.hoisted(() => ({ navn: "", udloeb: "" }));
vi.mock("@/backend/installation", () => ({
    get KAPACITET_NAVN() { return inst.navn; },
    get KAPACITET_UDLOEB() { return inst.udloeb; },
}));
vi.mock("@/lib/data/hooks", () => {
    const ok = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
    return { useVaerker: () => ok([]), useKoersler: () => ok([] as Koersel[]), useHent: () => ok(undefined) };
});

import Information from "./index";
import { dageTilUdloeb, kapacitet, udloebsTekst } from "./drift";

configure({ asyncUtilTimeout: 8000 });
vi.setConfig({ testTimeout: 20000 });
beforeEach(() => { inst.navn = ""; inst.udloeb = ""; window.scrollTo = vi.fn(); Element.prototype.scrollIntoView = vi.fn(); });
afterEach(cleanup);
const vis = () => render(<Information sti={["fabric-og-kapacitet"]} gåTil={() => {}} bruger="a@b.dk" />);

describe("kapacitet(): installationens værdi, eller ingenting", () => {
    it("uden udløbsdato findes der ingen kapacitet at vise", () => {
        expect(kapacitet("", "")).toBeNull();
        expect(kapacitet("En kapacitet", "")).toBeNull();
    });
    it("en dato (ÅÅÅÅ-MM-DD) giver udløbet; navnet er valgfrit", () => {
        expect(kapacitet("Prøve 64", "2031-03-15")).toEqual({ navn: "Prøve 64", udloeb: new Date("2031-03-15T00:00:00Z") });
        expect(kapacitet("", "2031-03-15")?.navn).toBe("");
    });
    it("noget, der ikke er en dato, vises ikke som en", () => {
        for (const v of ["snart", "15-03-2031", "2031-02-30", "2031-3-5", "<ÅÅÅÅ-MM-DD>"]) expect(kapacitet("", v), v).toBeNull();
    });
    it("teksten regnes af installationens dato", () => {
        const k = kapacitet("", "2031-03-15")!;
        expect(dageTilUdloeb(new Date("2031-01-22T08:00:00Z"), k)).toBe(52);
        expect(udloebsTekst(new Date("2031-01-22T08:00:00Z"), k)).toBe("Kapaciteten udløber om 52 dage (15. marts 2031).");
        expect(udloebsTekst(new Date("2031-03-14T00:00:00Z"), k)).toMatch(/i morgen \(15\. marts 2031\)/);
        expect(udloebsTekst(new Date("2031-03-15T00:00:00Z"), k)).toMatch(/i dag/);
        expect(udloebsTekst(new Date("2031-03-17T00:00:00Z"), k)).toMatch(/udløb for 2 dage siden \(15\. marts 2031\).*kan ikke regnes/);
    });
});

describe("Information › Hvor regnes der: siden tier, når installationen ikke har sat en udløbsdato", () => {
    it("uden værdi: intet kort om kapaciteten og ingen dato — emnets egen tekst er sidens budskab", async () => {
        const { container } = vis();
        expect(await screen.findByText(/Intet regner, og ingen venter/)).toBeInTheDocument();
        expect(await screen.findAllByText(/Modellen regner i en/)).not.toHaveLength(0);
        const titler = [...container.querySelectorAll(".fjv-kort-titel")].map((t) => t.textContent);
        expect(titler.filter((t) => /apacitet/.test(t ?? ""))).toEqual([]);                // før: "Prøvekapaciteten"
        expect(container.textContent).not.toMatch(/udløber om|udløb for|dage tilbage/i);
        expect(container.textContent).not.toMatch(/\b20\d\d-\d\d-\d\d\b|\d{1,2}\. (oktober|november|december) 20\d\d/);
    });
    it("med værdi: sidens budskab og kortet viser installationens dato og navn", async () => {
        inst.navn = "Prøve 64"; inst.udloeb = "2031-03-15";
        const { container } = vis();
        expect((await screen.findAllByText(/Kapaciteten udløb/)).length).toBeGreaterThan(0);
        const kort = [...container.querySelectorAll("article.fjv-kort")].find((k) => k.querySelector(".fjv-kort-titel")?.textContent?.startsWith("Kapaciteten"));
        expect(kort?.textContent).toMatch(/Prøve 64/);
        expect(kort?.textContent).toMatch(/15\. marts 2031/);
    });
});

describe("dokumentationens tekster nævner ingen installations kapacitet", () => {
    const tekster = import.meta.glob(["../dokumentation/indhold/viden/information/11_fabric_og_kapacitet.md", "../dokumentation/indhold/egne/arkitektur.md"],
        { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    it("hverken en udløbsdato, en startdato eller kapacitetens navn", () => {
        expect(Object.keys(tekster)).toHaveLength(2);
        for (const [fil, t] of Object.entries(tekster)) {
            expect(t, fil).not.toMatch(/udløber\s+omkring/);
            expect(t, fil).not.toMatch(/Trial/);
            expect(t, fil).not.toMatch(/startet\s+\d/);
        }
    });
});
