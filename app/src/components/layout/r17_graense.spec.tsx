// Runde 17, review (Codex P2): en hjælpefil, der ikke kan hentes, må ALDRIG vælte skallen.
// Kvitteringernes visning (Sonner) og temapanelet (base-ui) hentes dovent uden for områdets fejlgrænse. Før rettelsen
// gik en mislykket import derfor til rodens fejlvisning ("Noget gik galt" i hele vinduet): navigationen og den faste
// bekræftelse i kortet forsvandt, og "Prøv igen" hjalp ikke, fordi React har gemt den afviste import.
// Nu har hver hjælpefil sin egen fejlgrænse: skallen bliver stående, den faste tekst er faldbagen, og appen markeres
// som forældet, så "Genindlæs appen" vises (udgavens egen genindlæsning — i Fabric gennem værten).
//
// De to moduler er erstattet af komponenter, der kaster importens fejl ved tegning: for en fejlgrænse er det samme vej
// som en afvist import (React kaster afvisningen, når den dovne komponent tegnes). Den rigtige 404 er prøvet i browseren.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ErrorBoundary } from "react-error-boundary";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Kvitteringer } from "./Kvitteringer";
import { TemaVaelger } from "./TemaVaelger";
import { kvitter, nulstilKvitteringer } from "@/lib/kvittering";
import { nulstilForældet, useForældet } from "@/lib/genindlaes";

// Visningen hentes dovent; under fuld suite kan den første hentning tage flere sekunder (målt i trin 10: tidsudløb ved 5 s).
vi.setConfig({ testTimeout: 20_000 });

vi.mock("./KvitteringsVisning", () => ({
    default: () => { throw new TypeError("Failed to fetch dynamically imported module: http://127.0.0.1/assets/KvitteringsVisning-x.js"); },
}));
vi.mock("./TemaPanel", () => ({
    default: () => { throw new TypeError("Failed to fetch dynamically imported module: http://127.0.0.1/assets/TemaPanel-x.js"); },
}));

function Foraeldet() { return useForældet() ? <p>Genindlæs appen</p> : null; }

/** En skal i det små: rodens fejlgrænse, navigation, den faste bekræftelse i kortet og de to hjælpere. */
function Skal() {
    return (
        <ErrorBoundary fallback={<p>ROD: Noget gik galt</p>}>
            <nav aria-label="Arbejdsgang"><a href="#/scenarier">Scenarier</a></nav>
            <TemaVaelger />
            <p role="status">Gemt som revision 2.</p>
            <Foraeldet />
            <Kvitteringer />
        </ErrorBoundary>
    );
}

beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { cleanup(); nulstilKvitteringer(); nulstilForældet(); vi.restoreAllMocks(); });

describe("en hjælpefil, der ikke kan hentes, vælter ikke skallen", () => {
    it("kvitteringernes visning: navigationen og den faste bekræftelse bliver stående, og appen beder om genindlæsning", async () => {
        render(<Skal />);
        act(() => { kvitter({ titel: "Gemt som revision 2" }); });
        expect(await screen.findByText("Genindlæs appen")).toBeInTheDocument();
        expect(screen.queryByText(/ROD/)).toBeNull();
        expect(screen.getByRole("link", { name: "Scenarier" })).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent("Gemt som revision 2.");
    });

    it("kvitteringernes visning: næste kvittering vælter heller ikke skallen (den afviste import prøves igen, ikke i løkke)", async () => {
        render(<Skal />);
        act(() => { kvitter({ titel: "Kopieret" }); });
        await screen.findByText("Genindlæs appen");
        act(() => { kvitter({ titel: "Kopieret igen" }); });
        await waitFor(() => expect(screen.getByRole("link", { name: "Scenarier" })).toBeInTheDocument());
        expect(screen.queryByText(/ROD/)).toBeNull();
    });

    it("temapanelet: knappen bliver stående og er lukket igen, og appen beder om genindlæsning", async () => {
        render(<Skal />);
        const knap = screen.getByRole("button", { name: /Tema:/ });
        fireEvent.click(knap);
        expect(await screen.findByText("Genindlæs appen")).toBeInTheDocument();
        expect(screen.queryByText(/ROD/)).toBeNull();
        await waitFor(() => expect(screen.getByRole("button", { name: /Tema:/ })).toHaveAttribute("aria-expanded", "false"));
        expect(screen.getByRole("link", { name: "Scenarier" })).toBeInTheDocument();
    });
});
