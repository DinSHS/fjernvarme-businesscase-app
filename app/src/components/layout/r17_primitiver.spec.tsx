// Runde 17, del C, trin 4: to primitiver fra biblioteker i stedet for håndbyg — med en tastaturtest pr. primitiv
// (åbn, Escape, fokus tilbage). Køres i begge udgaver.
//   Hjaelp     ⓘ med popover (base-ui Popover): forklaringen fandtes før kun som title, altså ikke på touch og tastatur (E14)
//   kvitter()  én kvitteringskanal (Sonner) til "kopieret", "gemt", "bestilt" (E13)
// base-ui tegner popoveren i en portal i document.body: den findes på rolle i hele dokumentet, ikke inden for kortet.
// (Temavælgerens panel er samme popover og har sin egen tastaturtest i TemaVaelger.spec.tsx.)
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Hjaelp } from "./Hjaelp";
import { Kvitteringer } from "./Kvitteringer";
import { kvitter, nulstilKvitteringer } from "@/lib/kvittering";

// Visningen hentes dovent; under fuld suite kan den første hentning tage flere sekunder (målt i trin 10: tidsudløb ved 5 s).
vi.setConfig({ testTimeout: 20_000 });

afterEach(() => { cleanup(); nulstilKvitteringer(); });

describe("Hjaelp: ⓘ med popover", () => {
    const opstil = () => render(<p>Driftsomkostning <Hjaelp navn="Forklaring: Driftsomkostning">Modellens objektiv for perioden. <a href="#/information/ordliste">Læs mere i ordlisten</a></Hjaelp> <button type="button">Næste</button></p>);

    it("er en knap med navn, og forklaringen er lukket til at begynde med", () => {
        opstil();
        const knap = screen.getByRole("button", { name: "Forklaring: Driftsomkostning" });
        expect(knap).toHaveAttribute("aria-expanded", "false");
        expect(screen.queryByText(/Modellens objektiv/)).toBeNull();
    });

    it("tastatur: Enter åbner, forklaringen kan læses, Escape lukker, og fokus er tilbage på ⓘ", async () => {
        const bruger = userEvent.setup();
        opstil();
        await bruger.tab();
        const knap = screen.getByRole("button", { name: "Forklaring: Driftsomkostning" });
        expect(knap).toHaveFocus();
        await bruger.keyboard("{Enter}");
        const dialog = await screen.findByRole("dialog", { name: "Forklaring: Driftsomkostning" });
        expect(dialog).toHaveTextContent("Modellens objektiv for perioden.");
        expect(knap).toHaveAttribute("aria-expanded", "true");
        // Linket i forklaringen kan nås med tastaturet.
        expect(screen.getByRole("link", { name: "Læs mere i ordlisten" })).toHaveAttribute("href", "#/information/ordliste");
        await bruger.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(knap).toHaveFocus();
        expect(knap).toHaveAttribute("aria-expanded", "false");
    });

    it("mellemrum åbner også, og et klik uden for lukker", async () => {
        const bruger = userEvent.setup();
        opstil();
        screen.getByRole("button", { name: "Forklaring: Driftsomkostning" }).focus();
        await bruger.keyboard(" ");
        await screen.findByRole("dialog");
        await bruger.click(screen.getByRole("button", { name: "Næste" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("har et klikmål på mindst 24 × 24 px (WCAG 2.5.8) — formen står i layout.css", async () => {
        const { readFileSync } = await import("node:fs");
        const { resolve } = await import("node:path");
        const css = readFileSync(resolve(__dirname, "../../styles/layout.css"), "utf8");
        const regel = /\.fjv-hjaelp\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
        expect(regel).toMatch(/min-width:\s*24px/);
        expect(regel).toMatch(/min-height:\s*24px/);
    });
});

describe("kvitter(): én kvitteringskanal", () => {
    it("viser kvitteringen i et område, skærmlæsere får læst op (aria-live)", async () => {
        render(<Kvitteringer />);
        act(() => { kvitter({ titel: "Kopieret", tekst: "Teksten ligger i udklipsholderen." }); });
        const titel = await screen.findByText("Kopieret", undefined, { timeout: 4000 });
        expect(screen.getByText("Teksten ligger i udklipsholderen.")).toBeInTheDocument();
        expect(titel.closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
        expect(titel.closest("section")).toHaveAttribute("aria-label", expect.stringContaining("Kvitteringer"));
    });

    it("en kvittering sendt, før visningen er monteret, går ikke tabt", async () => {
        kvitter({ titel: "Gemt som revision 2" });
        render(<Kvitteringer />);
        expect(await screen.findByText("Gemt som revision 2", undefined, { timeout: 4000 })).toBeInTheDocument();
    });

    // Runde 17, review: testen sendte før et syntetisk klik direkte til knappen og bestod derfor også, hvis knappen
    // aldrig kunne få fokus. Nu nås den med Tab og aktiveres med Enter, som en tastaturbruger gør det.
    it("tastatur: handlingen i en kvittering nås med Tab og aktiveres med Enter", async () => {
        let fulgt = 0;
        const bruger = userEvent.setup();
        render(<><button type="button">Før</button><Kvitteringer /></>);
        act(() => { kvitter({ titel: "Parret er bestilt", handling: { navn: "Følg kørslerne", klik: () => { fulgt++; } } }); });
        const knap = await screen.findByRole("button", { name: "Følg kørslerne" }, { timeout: 4000 });
        screen.getByRole("button", { name: "Før" }).focus();
        for (let i = 0; i < 4 && document.activeElement !== knap; i++) await bruger.tab();
        expect(knap).toHaveFocus();
        await bruger.keyboard("{Enter}");
        expect(fulgt).toBe(1);
    });
    // At visningen og Sonner først hentes ved den første kvittering, prøves i r17_doven.spec.tsx (en fil for sig: her er
    // modulet allerede hentet af testene ovenfor, så en DOM-prøve ville bestå også med en statisk import).
});
