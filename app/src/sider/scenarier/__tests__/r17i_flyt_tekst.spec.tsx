// Runde 17, del I, I7 (ekstra test N1, tredje punkt): teksterne ved backup og i vejledningen må ikke love, at det er nok
// at uploade værksarket.
//
//   Før   "Værkerne er ikke med: upload værksarket først" (siden, arkivets Læs mig, vejledningen §7). I den ekstra test kunne
//         3 af 12 kørsler flyttes: værket fik en anden kode, og efter arkets rundtur havde det ikke længere kørslernes
//         parametre (fx solprofilens sha256).
//   Nu    Kørsler kan kun flyttes, når værket har præcis de samme parametre, som kørslen blev regnet med; forhåndsvisningen
//         viser, hvad der ikke kan komme med.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { strFromU8, unzipSync } from "fflate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bygArkivBog, tomtIndhold } from "@/lib/arkiv/bog";
import Arkiv from "../Arkiv";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
// Del J, J8: uploadkortet med et ark fra et værk, der ikke findes her (eksporten og hentningen som i r17i_kode.spec.tsx).
vi.mock("@/sider/konfiguration/eksport/hent", async () => {
    const d = await import("@/sider/konfiguration/eksport/testdata");
    return { hentEksportkilde: async () => d.andeby(1, {}), hentSkabelon: async () => d.skabelon() };
});
vi.mock("@/sider/konfiguration/tidsserie-kilde", async (original) => ({
    ...(await original<typeof import("@/sider/konfiguration/tidsserie-kilde")>()),
    useVaerksarkimporter: () => ({ data: [], fejl: undefined, indlæser: false, genindlæs: () => {} }),
}));
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useScenarier: () => hentet([]), useKoersler: () => hentet([]), useVaerker: () => hentet([]),
}));
afterEach(cleanup);

const LØFTE = /upload værksarket først|Værkerne er (IKKE|ikke) med\s*[—:-]\s*upload/i;
const SAMME = /samme parametre/;
const FORHÅND = /forhåndsvisning\w*[^.]*viser[^.]*(ikke kan komme med|kan ikke importeres)/i;

function vejledningAfsnit7(sti: string): string {
    const t = readFileSync(resolve(__dirname, sti), "utf8");
    const fra = t.search(/Importér arkiv/);
    return t.slice(fra, fra + 3000);
}

describe("teksterne om flytning lover ikke, at værksarket er nok (I7)", () => {
    it("siden Backup og flytning", () => {
        render(<Arkiv sti={["arkiv"]} gåTil={() => {}} bruger="a@example.org" />);
        const t = document.body.textContent ?? "";
        expect(t).not.toMatch(LØFTE);
        expect(t).toMatch(SAMME);
        expect(t).toMatch(FORHÅND);
    });
    // Runde 17, del J, J8 (Codex 5, P3.3): kortet sagde "så kørsler fra en backup af værket kan importeres bagefter".
    it("uploadkortet ved et ark fra et værk, der ikke findes her", async () => {
        const { VaerksarkKort } = await import("@/sider/konfiguration/Vaerksark");
        const { eksporter } = await import("@/sider/konfiguration/eksport/eksporter");
        const { andeby, skabelon } = await import("@/sider/konfiguration/eksport/testdata");
        render(<VaerksarkKort vaerker={[]} bruger="a@example.org" />);
        const bytes = (await eksporter(andeby(), skabelon())).bytes;
        const fil = new File([bytes as BlobPart], "andeby_rev1.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        await act(async () => { fireEvent.change(screen.getByLabelText("Vælg værksark"), { target: { files: [fil] } }); });
        await screen.findByText(/som ikke findes her/, {}, { timeout: 15_000 });
        const t = document.querySelector('[data-tilstand="nyt"]')?.textContent ?? "";
        expect(t).toMatch(/koden andeby \(arkets egen kode\)/);
        expect(t).not.toMatch(/så kørsler[^.]*kan importeres/);
        expect(t).toMatch(SAMME);
        expect(t).toMatch(FORHÅND);
    }, 60_000);
    it("arkivets Læs mig-ark", () => {
        const { bytes } = bygArkivBog(tomtIndhold({ titel: "t", eksporteret: "2026-11-30T08:00:00Z", eksporteret_af: "a@example.org", app_version: "x", app_commit: "x",
            model_commit: "x", motor_model_commit: null, motor_data_commit: null, scenarier: [], udeladt: [] }));
        const xml = Object.entries(unzipSync(bytes)).filter(([n]) => n.endsWith(".xml")).map(([, b]) => strFromU8(b)).join(" ");
        expect(xml).not.toMatch(LØFTE);
        expect(xml).toMatch(SAMME);
    });
    for (const sti of ["../../../../../viden/app_tekster/saadan_bruger_du_appen.md", "../../dokumentation/indhold/viden/saadan_bruger_du_appen.md"]) {
        it(`vejledningen §7 (${sti.split("/").slice(-3).join("/")})`, () => {
            const t = vejledningAfsnit7(sti);
            expect(t).not.toMatch(LØFTE);
            expect(t).toMatch(SAMME);
            expect(t).toMatch(FORHÅND);
        });
    }
});
