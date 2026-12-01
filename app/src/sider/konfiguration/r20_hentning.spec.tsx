// Runde 20, gennemgangens fund: kortene Kopiér og Upload kom med værkslisten (CLS), men afmonteredes, hver gang listen
// blev hentet under en ny nøgle ("Vis arkiverede", "Prøv igen"), og det indtastede navn gik tabt. Og pladsholderen
// "Henter …" blev stående, når hentningen fejlede, mens DataTilstand lige under sagde "Kunne ikke hente data".
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Oversigt from "./Oversigt";

const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kilde: "repo", aendret: "2026-11-01T00:00:00Z", arkiveret: false }];
const prøve = vi.hoisted(() => ({ vaerker: { data: undefined as unknown, fejl: undefined as Error | undefined } }));
const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => ({ ...prøve.vaerker, indlæser: false, genindlæs: () => {} }),
    useKoersler: () => hentet([]),
    useObjekttal: () => hentet(new Map()),
}));
vi.mock("./tidsserie-kilde", async (original) => ({
    ...(await original<typeof import("./tidsserie-kilde")>()),
    useVaerksarkimporter: () => hentet([]),
}));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(() => { cleanup(); prøve.vaerker = { data: undefined, fejl: undefined }; });

describe("Værker: kortene og pladsholderne under hentning", () => {
    it("Kopiér-kortet bliver stående med det indtastede navn, mens listen hentes igen", () => {
        prøve.vaerker = { data: VAERKER, fejl: undefined };
        const { rerender } = render(<Oversigt gåTil={() => {}} bruger="a@example.org" sti={[]} />);
        const navn = screen.getByLabelText("Navn") as HTMLInputElement;
        fireEvent.change(navn, { target: { value: "Mit nye værk" } });
        prøve.vaerker = { data: undefined, fejl: undefined };                  // ny nøgle: data er undefined et øjeblik
        rerender(<Oversigt gåTil={() => {}} bruger="a@example.org" sti={[]} />);
        expect(screen.getByLabelText("Navn")).toHaveValue("Mit nye værk");     // før: kortet var afmonteret
        expect(screen.getByLabelText("Kopiér fra")).toHaveTextContent("Andeby (andeby)");
    });

    it("ved en fejl står der ikke Henter i sidehovedet eller kortet", () => {
        prøve.vaerker = { data: undefined, fejl: new Error("nede") };
        const { container } = render(<Oversigt gåTil={() => {}} bruger="a@example.org" sti={[]} />);
        expect(container.textContent).not.toMatch(/Henter/);
        expect(container).toHaveTextContent("Værkerne kunne ikke hentes.");
    });

    it("kontrol: mens der hentes første gang, står Henter værkerne", () => {
        const { container } = render(<Oversigt gåTil={() => {}} bruger="a@example.org" sti={[]} />);
        expect(container).toHaveTextContent("Henter værkerne …");
    });
});
