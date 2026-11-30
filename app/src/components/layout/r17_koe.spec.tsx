// Runde 17, review (Codex P3): "Kvitteringer kan udløbe, mens de er skjult."
// Appen tømte hele køen ind i Sonner, og Sonner viser kun de tre nyeste: af seks samtidige kvitteringer (fx fire hurtige
// kopieringer, mens visningen stadig hentes) havde de tre ældste opacitet nul, var stadig fokusstop — og udløb uden at
// være set. Nu sendes højst tre til visningen ad gangen; resten venter, til der er plads, og vises i den rækkefølge,
// de kom.
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { Kvitteringer } from "./Kvitteringer";
import { kvitter, nulstilKvitteringer } from "@/lib/kvittering";

// Visningen hentes dovent; under fuld suite kan den første hentning tage flere sekunder (målt i trin 10: tidsudløb ved 5 s).
vi.setConfig({ testTimeout: 20_000 });

afterEach(() => { act(() => { toast.dismiss(); }); cleanup(); nulstilKvitteringer(); });

const viste = () => [...document.querySelectorAll("[data-sonner-toast] [data-title]")].map((e) => e.textContent);

describe("kvitteringskøen: højst tre ad gangen, resten venter", () => {
    it("seks på én gang: de tre første vises, de tre sidste er endnu ikke sendt til visningen", async () => {
        render(<Kvitteringer />);
        act(() => { for (let i = 1; i <= 6; i++) kvitter({ titel: `Kvittering ${i}` }); });
        await screen.findByText("Kvittering 1", undefined, { timeout: 4000 });
        await waitFor(() => expect(viste().length).toBe(3));
        expect(viste().sort()).toEqual(["Kvittering 1", "Kvittering 2", "Kvittering 3"]);   // før: alle seks, de tre ældste skjult
        expect(screen.queryByText("Kvittering 4")).toBeNull();
    });

    it("når de viste lukkes, kommer de ventende — i rækkefølge, og ingen er udløbet imens", async () => {
        render(<Kvitteringer />);
        act(() => { for (let i = 1; i <= 5; i++) kvitter({ titel: `Besked ${i}` }); });
        await screen.findByText("Besked 1", undefined, { timeout: 4000 });
        act(() => { toast.dismiss(); });                                  // brugeren (eller tiden) lukker de tre viste
        expect(await screen.findByText("Besked 4", undefined, { timeout: 4000 })).toBeInTheDocument();
        expect(screen.getByText("Besked 5")).toBeInTheDocument();
    });

    it("en kvittering, hvis handling bruges, giver også plads til den næste", async () => {
        let fulgt = 0;
        render(<Kvitteringer />);
        act(() => {
            for (let i = 1; i <= 3; i++) kvitter({ titel: `Bestilt ${i}`, handling: { navn: `Følg ${i}`, klik: () => { fulgt++; } } });
            kvitter({ titel: "Den fjerde" });
        });
        const knap = await screen.findByRole("button", { name: "Følg 1" }, { timeout: 4000 });
        expect(screen.queryByText("Den fjerde")).toBeNull();
        act(() => { knap.click(); });
        expect(fulgt).toBe(1);
        expect(await screen.findByText("Den fjerde", undefined, { timeout: 4000 })).toBeInTheDocument();
    });
});
