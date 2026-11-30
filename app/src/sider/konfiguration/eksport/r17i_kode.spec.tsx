// Runde 17, del I, I7 (ekstra test N1, første punkt): et værksark, eksporteret fra et værk, der ikke findes her, får
// arkets EGEN kode, når den er ledig — ikke en kode lavet af navnet.
//
//   Før   Flytning til en ny installation: andeby blev til andeby_fiktivt_referencevaerk (modelscriptets slug af værkets
//         navn i Priser). Forhåndsvisningen sagde selv "Arket er eksporteret fra værket 'andeby' …", men koden kunne hverken
//         vælges eller ændres bagefter, og arkivets kørsler matcher på koden.
//   Nu    Arkets kode (markeringens vaerk_kode) tilbydes og sendes med anmodningen, når den er ledig; arbejderen bruger den
//         (fabric/fjv/vaerksark.py › anvend_oensket_kode). Er den optaget, får værket navnets kode som før, og kortet siger
//         hvorfor.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock("./hent", async () => {
    const d = await import("./testdata");
    return { hentEksportkilde: async () => d.andeby(1, {}), hentSkabelon: async () => d.skabelon() };
});
vi.mock("../tidsserie-kilde", async (original) => ({
    ...(await original<typeof import("../tidsserie-kilde")>()),
    useVaerksarkimporter: () => ({ data: [], fejl: undefined, indlæser: false, genindlæs: () => {} }),
    uploadVaerksark: t.upload,
}));

import { VaerksarkKort } from "../Vaerksark";
import { eksporter } from "./eksporter";
import { andeby, skabelon } from "./testdata";

beforeEach(() => { t.upload.mockReset(); t.upload.mockResolvedValue({ ok: true, svar: "Værksarket importeres nu." }); });
afterEach(cleanup);

async function vælg(vaerker: { id: string; kode: string; navn: string; revision: number }[]) {
    render(<VaerksarkKort vaerker={vaerker} bruger="test@example.org" />);
    const bytes = (await eksporter(andeby(), skabelon())).bytes;
    const fil = new File([bytes as BlobPart], "andeby_rev1.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    await act(async () => { fireEvent.change(screen.getByLabelText("Vælg værksark"), { target: { files: [fil] } }); });
    await screen.findByText(/som ikke findes her/, {}, { timeout: 15_000 });
}

describe("et ark fra et andet værk får arkets egen kode, når den er ledig (I7)", () => {
    it("tom installation: koden andeby tilbydes og sendes med", async () => {
        await vælg([]);
        expect(document.querySelector('[data-tilstand="nyt"]')?.textContent).toMatch(/koden andeby \(arkets egen kode\)/);   // før: andeby_fiktivt_referencevaerk
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Upload og importér" })); });
        expect(t.upload).toHaveBeenLastCalledWith("andeby_rev1.xlsx", expect.any(String), false, "test@example.org", undefined, { kode: "andeby" });
    }, 60_000);
    it("koden andeby er optaget af et andet værk: navnets kode som før, og kortet siger hvorfor", async () => {
        await vælg([{ id: "11111111-2222-4333-8444-555555555555", kode: "andeby", navn: "Et andet værk", revision: 1 }]);
        const tekst = document.querySelector('[data-tilstand="nyt"]')?.textContent ?? "";
        expect(tekst).toMatch(/arkets egen kode andeby er optaget/i);
        expect(tekst).toMatch(/koden andeby_fiktivt_referencevaerk/);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Upload og importér" })); });
        expect(t.upload).toHaveBeenLastCalledWith("andeby_rev1.xlsx", expect.any(String), false, "test@example.org");
    }, 60_000);
});
