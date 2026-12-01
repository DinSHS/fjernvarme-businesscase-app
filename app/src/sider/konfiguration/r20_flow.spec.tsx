// Runde 20, designplanen 3.5 (Flow).
//
//   3.5.1  Før  Et værksudkast forsvandt tavst, når man klikkede sig ud af værket i appen (beforeunload dækker kun
//               lukning og genindlæsning). Nu spørger skallen, og ved et nej bliver siden og udkastet stående.
//   3.5.2  Før  Eksporten var kun en knap i sidehovedet, og vejen tilbage til upload stod midt i en lang fodnote.
//               Nu er Værksark en fane, og "Upload rettet ark" står ved Hent og lander på filvalget.
//   3.5.3  Før  Kortet stod på "Importerer", til man selv trykkede Opdatér status. Nu hentes listen igen (højst hvert
//               20. sekund), og en færdig import kvitteres med vejen til værkets revisionslog.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import { useRute } from "@/lib/rute";
import type { Blad } from "./gruppering";
import { forladerVaerk, forladSpoergsmaal, useRedigering } from "./useRedigering";
import { importKvittering } from "./tidsserie-budskaber";
import type { VaerksarkimportRække } from "./tidsserie-kilde";

const m = vi.hoisted(() => ({ importer: [] as unknown[] | undefined, genindlæs: vi.fn(), kvitter: vi.fn(), opdaterAlt: vi.fn() }));
vi.mock("./tidsserie-kilde", async (original) => ({
    ...(await original<typeof import("./tidsserie-kilde")>()),
    useVaerksarkimporter: () => ({ data: m.importer, fejl: undefined, indlæser: false, genindlæs: m.genindlæs }),
}));
vi.mock("@/lib/kvittering", async (original) => ({ ...(await original<typeof import("@/lib/kvittering")>()), kvitter: m.kvitter }));
vi.mock("@/lib/data/opdatering", async (original) => ({ ...(await original<typeof import("@/lib/data/opdatering")>()), opdaterAlt: m.opdaterAlt }));

import { VaerksarkKort } from "./Vaerksark";
import { oenskUploadFokus } from "./uploadFokus";

const blade: Blad[] = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [vaerdi_json]]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));

/** Hashchange til `hash`, efter at alle tidligere lyttere (skallens vagt) har kørt; en sen hændelse fra forrige test tæller ikke. */
const hashskift = (hash: string) => new Promise<void>((r) => {
    const l = (e: HashChangeEvent) => { if (e.newURL.endsWith(hash)) { window.removeEventListener("hashchange", l); r(); } };
    window.addEventListener("hashchange", l);
});
async function gå(hash: string) {
    const p = hashskift(hash);
    window.location.hash = hash;
    await act(async () => { await p; });
}

function Proeve() {
    const rt = useRedigering({ id: "v1", revision: 1, kode: "andeby", navn: "Andeby" }, blade, "a@example.org");
    const { omraade, sti } = useRute();
    return (
        <>
            <p data-testid="rute">{[omraade, ...sti].join("/")}</p>
            <button type="button" onClick={() => rt.red.sæt("meta.name", { tekst: "Andeby 2", json: '"Andeby 2"', fejl: null })}>Ret</button>
        </>
    );
}

describe("3.5.1: vagt mod at forlade værket med et udkast", () => {
    beforeEach(async () => { await gå("#/konfiguration/andeby"); });
    afterEach(async () => { cleanup(); vi.restoreAllMocks(); await gå("#/"); });

    it("skiftet ud af værket kræver et ja; faner i samme værk er undtaget", () => {
        const r = (h: string) => ({ omraade: h.split("/")[0], sti: h.split("/").slice(1) });
        expect(forladerVaerk("andeby", r("konfiguration/andeby"), r("scenarier"))).toBe(true);
        expect(forladerVaerk("andeby", r("konfiguration/andeby/lagre"), r("konfiguration"))).toBe(true);
        expect(forladerVaerk("andeby", r("konfiguration/andeby"), r("konfiguration/andeby/eksport"))).toBe(false);
        expect(forladerVaerk("andeby", r("scenarier"), r("analyser"))).toBe(false);
        expect(forladSpoergsmaal(1, "Andeby")).toBe("Du har 1 ugemt ændring i Andeby. Forlad siden og kassér den?");
        expect(forladSpoergsmaal(3, "Andeby")).toBe("Du har 3 ugemte ændringer i Andeby. Forlad siden og kassér dem?");
    });

    it("uden udkast spørges der ikke", async () => {
        const confirm = vi.spyOn(window, "confirm");
        render(<Proeve />);
        await gå("#/scenarier");
        expect(confirm).not.toHaveBeenCalled();
        expect(screen.getByTestId("rute")).toHaveTextContent("scenarier");
    });

    it("et nej bliver på værket, og adressen sættes tilbage", async () => {
        let t = 0;
        vi.spyOn(performance, "now").mockImplementation(() => (t += 1000));     // et menneske svarer
        const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
        render(<Proeve />);
        act(() => { screen.getByRole("button", { name: "Ret" }).click(); });
        await gå("#/konfiguration/andeby/lagre");                               // samme værk: intet spørgsmål
        expect(confirm).not.toHaveBeenCalled();
        expect(screen.getByTestId("rute")).toHaveTextContent("konfiguration/andeby/lagre");
        await gå("#/scenarier");
        expect(confirm).toHaveBeenCalledWith("Du har 1 ugemt ændring i Andeby. Forlad siden og kassér den?");
        expect(window.location.hash).toBe("#/konfiguration/andeby/lagre");
        expect(screen.getByTestId("rute")).toHaveTextContent("konfiguration/andeby/lagre");
    });

    it("et ja forlader værket", async () => {
        let t = 0;
        vi.spyOn(performance, "now").mockImplementation(() => (t += 1000));
        vi.spyOn(window, "confirm").mockReturnValue(true);
        render(<Proeve />);
        act(() => { screen.getByRole("button", { name: "Ret" }).click(); });
        await gå("#/scenarier");
        expect(screen.getByTestId("rute")).toHaveTextContent("scenarier");
    });

    it("en spærret dialog (nej uden ventetid, som i et iframe uden allow-modals) spærrer ikke vejen", async () => {
        vi.spyOn(performance, "now").mockReturnValue(0);
        const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
        render(<Proeve />);
        act(() => { screen.getByRole("button", { name: "Ret" }).click(); });
        await gå("#/scenarier");
        expect(confirm).toHaveBeenCalled();
        expect(screen.getByTestId("rute")).toHaveTextContent("scenarier");
    });
});

const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 2 }];
const imp = (status: string, log: string | null = null, vaerk_id: string | null = "v1"): VaerksarkimportRække =>
    ({ id: "i1", filnavn: "andeby_rev2.xlsx", status, log, vaerk_id, tidsserie_id: null, uploadet_af: "a", uploadet: "2026-12-01T10:00:00Z" }) as VaerksarkimportRække;

describe("3.5.3: importen følges uden manuel opdatering", () => {
    beforeEach(() => { m.genindlæs.mockReset(); m.kvitter.mockReset(); m.opdaterAlt.mockReset(); vi.useFakeTimers(); });
    afterEach(() => { cleanup(); vi.useRealTimers(); });

    it("kvitteringens tekst og vej", () => {
        expect(importKvittering(imp("faerdig", "Revision 3 af 'andeby' er gemt"), VAERKER)).toEqual({
            titel: "Importen er færdig", tekst: "Andeby har fået revision 3.", vej: { navn: "Åbn Andeby, revision 3", href: "#/konfiguration/andeby/log" } });
        expect(importKvittering(imp("faerdig", "Ingen ændringer"), VAERKER)?.vej).toEqual({ navn: "Åbn Andeby", href: "#/konfiguration/andeby" });
        expect(importKvittering(imp("faerdig", "", "v9"), VAERKER)).toBeNull();          // nyt værk, endnu ikke i listen
        expect(importKvittering(imp("fejl"), VAERKER)).toBeNull();                       // fejl kvitteres ikke
    });

    it("henter igen hvert 20. sekund, mens importen kører, og kvitterer, når den er færdig", async () => {
        m.importer = [imp("koerer")];
        const { rerender } = render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        await act(async () => { await vi.advanceTimersByTimeAsync(19_999); });
        expect(m.genindlæs).not.toHaveBeenCalled();
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(m.genindlæs).toHaveBeenCalledTimes(1);
        m.importer = [imp("faerdig", "Revision 3 af 'andeby' er gemt")];
        rerender(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(m.opdaterAlt).toHaveBeenCalledTimes(1);
        expect(m.kvitter).toHaveBeenCalledTimes(1);
        expect(m.kvitter.mock.calls[0][0]).toMatchObject({ titel: "Importen er færdig", tekst: "Andeby har fået revision 3.", handling: { navn: "Åbn Andeby, revision 3" } });
        await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });     // intet i gang: ingen flere opslag
        expect(m.genindlæs).toHaveBeenCalledTimes(1);
    });

    it("et fejlet opslag midt i importen stopper ikke opfølgningen", async () => {
        m.importer = [imp("koerer")];
        const { rerender } = render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
        expect(m.genindlæs).toHaveBeenCalledTimes(1);
        m.importer = undefined;                                                    // useHent ved en fejl: ingen data
        rerender(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(screen.getByRole("button", { name: "Opdatér status" })).toBeInTheDocument();
        await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
        expect(m.genindlæs).toHaveBeenCalledTimes(2);
        m.importer = [imp("faerdig", "Revision 3 af 'andeby' er gemt")];
        rerender(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(m.kvitter).toHaveBeenCalledTimes(1);
        expect(m.kvitter.mock.calls[0][0]).toMatchObject({ tekst: "Andeby har fået revision 3." });
    });

    it("en import, der allerede var færdig ved første visning, kvitteres ikke", () => {
        m.importer = [imp("faerdig", "Revision 3 af 'andeby' er gemt")];
        render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(m.kvitter).not.toHaveBeenCalled();
    });

    it("en import, der kommer til og allerede er færdig (lokalt hurtigere end første opslag), kvitteres", () => {
        m.importer = [];
        const { rerender } = render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        m.importer = [imp("faerdig", "Revision 3 af 'andeby' er gemt")];
        rerender(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(m.kvitter).toHaveBeenCalledTimes(1);
    });

    it("et nyt værk kvitteres først, når det står i værkslisten", () => {
        m.importer = [imp("koe", null, null)];
        const { rerender } = render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        m.importer = [imp("faerdig", "Værket 'nyt' er oprettet", "v2")];
        rerender(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(m.kvitter).not.toHaveBeenCalled();
        rerender(<VaerksarkKort vaerker={[...VAERKER, { id: "v2", kode: "nyt", navn: "Nyt", revision: 1 }]} bruger="a@example.org" />);
        expect(m.kvitter.mock.calls[0][0]).toMatchObject({ tekst: "Nyt er oprettet.", handling: { navn: "Åbn Nyt, revision 1" } });
    });
});

describe("3.5.2: Upload rettet ark lander på filvalget", () => {
    afterEach(cleanup);
    it("kun når det er ønsket, og kun én gang", () => {
        Element.prototype.scrollIntoView = vi.fn();
        m.importer = [];
        render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(document.activeElement).not.toBe(screen.getByLabelText("Vælg værksark"));
        cleanup();
        oenskUploadFokus("#/konfiguration");
        render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(document.activeElement).toBe(screen.getByLabelText("Vælg værksark"));
        cleanup();
        render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(document.activeElement).not.toBe(screen.getByLabelText("Vælg værksark"));
    });

    it("et nej i vagten dropper ønsket; næste besøg på Værker får ikke fokus på filvalget", async () => {
        await gå("#/konfiguration/andeby");
        let t = 0;
        vi.spyOn(performance, "now").mockImplementation(() => (t += 1000));
        vi.spyOn(window, "confirm").mockReturnValue(false);
        render(<Proeve />);
        act(() => { screen.getByRole("button", { name: "Ret" }).click(); });
        oenskUploadFokus("#/konfiguration");                                     // klikket på Upload rettet ark
        await gå("#/konfiguration");
        expect(window.location.hash).toBe("#/konfiguration/andeby");               // vagten sagde nej
        cleanup();
        vi.restoreAllMocks();
        await gå("#/konfiguration");                                              // senere, ad en anden vej
        Element.prototype.scrollIntoView = vi.fn();
        render(<VaerksarkKort vaerker={VAERKER} bruger="a@example.org" />);
        expect(document.activeElement).not.toBe(screen.getByLabelText("Vælg værksark"));
        await gå("#/");
    });
});
