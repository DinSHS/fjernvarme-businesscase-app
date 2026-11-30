// Temavælgeren: åbner, skifter tema og modus, lukker på Escape med fokus tilbage, og markerer uofficielle temaer.
// Runde 17 (del C, trin 4): panelet er base-ui's popover og hentes, første gang det åbnes (det ligger ikke i startfilen).
// Det tegnes i en portal i document.body, så det findes på rolle i hele dokumentet — og fokus flyttes nu IND i panelet,
// når det åbner (før blev fokus stående på knappen, og panelet lå fast i højre side).
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TemaVaelger } from "./TemaVaelger";
import { alleTemaer } from "@/styles/tema";

// Visningen hentes dovent; under fuld suite kan den første hentning tage flere sekunder (målt i trin 10: tidsudløb ved 5 s).
vi.setConfig({ testTimeout: 20_000 });

afterEach(cleanup);

describe("TemaVaelger", () => {
    beforeEach(() => localStorage.clear());
    const aabn = async () => {
        const knap = screen.getByRole("button", { name: /Tema:/ });
        fireEvent.click(knap);
        // Panelet hentes som sin egen fil første gang (lazy): giv det tid, når hele suiten kører samtidig.
        return { knap, dialog: await screen.findByRole("dialog", { name: "Tema" }, { timeout: 8000 }) };
    };

    it("skifter tema og modus og lukker på Escape", async () => {
        const bruger = userEvent.setup();
        render(<TemaVaelger />);
        const knap = screen.getByRole("button", { name: /Tema:/ });
        expect(knap).toHaveAttribute("aria-expanded", "false");
        await aabn();
        expect(knap).toHaveAttribute("aria-expanded", "true");

        act(() => { fireEvent.click(screen.getByRole("radio", { name: /^Papir/ })); });
        expect(document.documentElement.dataset.tema).toBe("papir");
        // Runde 17: lys/mørk/system er appens ene segment (knapper med aria-pressed), ikke længere radioknapper.
        const moerk = screen.getByRole("button", { name: /Mørk/ });
        expect(moerk).toHaveAttribute("aria-pressed", "false");
        act(() => { fireEvent.click(moerk); });
        expect(document.documentElement.dataset.modus).toBe("moerk");
        expect(screen.getByRole("button", { name: /Mørk/ })).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByRole("group", { name: "Lys eller mørk" }).className).toBe("fjv-segment");

        await bruger.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
        expect(knap).toHaveFocus();
        expect(knap).toHaveAttribute("aria-expanded", "false");
    });

    it("tastatur: Enter åbner, fokus går ind i panelet, og et klik på knappen lukker igen", async () => {
        const bruger = userEvent.setup();
        render(<TemaVaelger />);
        await bruger.tab();
        const knap = screen.getByRole("button", { name: /Tema:/ });
        expect(knap).toHaveFocus();
        await bruger.keyboard("{Enter}");
        const dialog = await screen.findByRole("dialog", { name: "Tema" }, { timeout: 8000 });
        await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));          // før: fokus blev på knappen
        await bruger.click(knap);
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());        // og åbner ikke igen af samme klik
        expect(knap).toHaveAttribute("aria-expanded", "false");
    });

    it("viser ikke et uofficielt temas navn i topbjælken (brief 22: ingen navne i sidehovedet)", async () => {
        const uoff = alleTemaer().find((t) => t.uofficielt);
        if (!uoff) return; // den offentlige udgave har ingen
        const bruger = userEvent.setup();
        render(<TemaVaelger />);
        await aabn();
        act(() => { fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${uoff.navn.replace(/[()]/g, "\\$&")}`) })); });
        await bruger.keyboard("{Escape}");
        const knap = screen.getByRole("button", { name: /Tema:/ });
        expect(knap.textContent).toBe("Tema");
        expect(knap.getAttribute("aria-label")).not.toContain(uoff.navn);
    });

    it("viser mærketeksten i stedet for beskrivelsen ved temaer uden organisationens godkendelse", async () => {
        render(<TemaVaelger />);
        await aabn();
        for (const t of alleTemaer()) {
            const radio = screen.getByRole("radio", { name: new RegExp(`^${t.navn.replace(/[()]/g, "\\$&")}`) });
            const tekst = radio.closest("label")!.textContent!;
            expect(tekst).toContain(t.uofficielt ? t.maerke! : t.beskrivelse);
            if (t.uofficielt) expect(tekst).not.toContain(t.beskrivelse);
        }
    });
});
