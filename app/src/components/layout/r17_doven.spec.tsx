// Runde 17, review (Codex P3): testen for doven indlæsning af kvitteringerne kunne bestå uden den adfærd, den beskrev.
// Den kørte efter tests, der allerede havde hentet modulet, og så kun på DOM'en: en ændring til STATISK import med
// fortsat betinget visning ville bestå. Her tælles, hvornår de to moduler faktisk bliver hentet — i en fil for sig, så
// ingen anden test har hentet dem først. (Negativ kontrol 24. november 2026: med `import "./KvitteringsVisning"` i
// Kvitteringer.tsx fejler første prøve med visning = 1.)
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Kvitteringer } from "./Kvitteringer";
import { kvitter, nulstilKvitteringer } from "@/lib/kvittering";

// Visningen hentes dovent; under fuld suite kan den første hentning tage flere sekunder (målt i trin 10: tidsudløb ved 5 s).
vi.setConfig({ testTimeout: 20_000 });

const hentet = vi.hoisted(() => ({ visning: 0, sonner: 0 }));
vi.mock("./KvitteringsVisning", async (original) => { hentet.visning++; return await original<typeof import("./KvitteringsVisning")>(); });
vi.mock("sonner", async (original) => { hentet.sonner++; return await original<typeof import("sonner")>(); });

afterEach(() => { cleanup(); nulstilKvitteringer(); });

describe("kvitteringernes visning og Sonner hentes først, når der er noget at vise", () => {
    it("uden kvitteringer er ingen af dem hentet, og skallen tegner intet", () => {
        const { container } = render(<Kvitteringer />);
        expect(hentet).toEqual({ visning: 0, sonner: 0 });
        expect(container.querySelector("section")).toBeNull();
    });

    it("den første kvittering henter dem — én gang", async () => {
        render(<Kvitteringer />);
        expect(hentet).toEqual({ visning: 0, sonner: 0 });
        act(() => { kvitter({ titel: "Kopieret" }); });
        expect(await screen.findByText("Kopieret", undefined, { timeout: 4000 })).toBeInTheDocument();
        expect(hentet).toEqual({ visning: 1, sonner: 1 });
        act(() => { kvitter({ titel: "Kopieret igen" }); });
        expect(await screen.findByText("Kopieret igen", undefined, { timeout: 4000 })).toBeInTheDocument();
        expect(hentet).toEqual({ visning: 1, sonner: 1 });
    });
});
