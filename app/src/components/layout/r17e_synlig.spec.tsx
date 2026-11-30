// Runde 17, del E (Codex' anden gennemgang, P2.5): "Fire af seks kvitteringer kan stadig udløbe med skjult tekst."
//
// Køen sendte nu højst tre ad gangen, men Sonner viste dem som en sammenfoldet stak: kun den forreste havde synlig
// tekst. Målt i Chrome med seks kvitteringer: opacitet 1 for nr. 3 og 0 for nr. 1–2, mens alle tres udløbstid løb; efter
// fem sekunder det samme for nr. 4–6. Den tidligere prøve talte DOM-elementer og læste deres tekst — som også findes
// ved opacitet 0 — og prøvede aldrig det automatiske udløb.
//
// Kravet: alle viste kvitteringer er foldet ud (Sonners data-expanded, som dens stilark bruger til at skjule indholdet
// af de bageste), og deres indhold har ikke opacitet 0 — fra de vises, til de udløber af sig selv.
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { Kvitteringer } from "./Kvitteringer";
import { kvitter, nulstilKvitteringer } from "@/lib/kvittering";
import { indsaetRegel } from "@/styles/stilark.testdata";

// Visningen hentes dovent, og den anden prøve venter på Sonners egen udløbstid (5 s).
vi.setConfig({ testTimeout: 30_000 });

afterEach(() => { act(() => { toast.dismiss(); }); cleanup(); nulstilKvitteringer(); });

const kvitteringer = () => [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]")].filter((li) => li.getAttribute("data-removed") !== "true");
/**
 * Er teksten synlig? Selve kvitteringen (`li`), dens forfædre og dens børn: ingen med opacitet 0, `visibility: hidden` eller
 * `display: none`. Del F (Codex P3.5): målingen så kun på børnene, så en usynlig `li` (opacitet 0 på forælderen) bestod.
 * 1 = synlig, 0 = skjult.
 */
function synligTekst(li: HTMLElement): number {
    const kaede: Element[] = [...li.children];
    for (let e: Element | null = li; e && e !== document.documentElement; e = e.parentElement) kaede.push(e);
    return kaede.every((e) => { const cs = getComputedStyle(e); return Number(cs.opacity || "1") > 0 && cs.visibility !== "hidden" && cs.display !== "none"; }) ? 1 : 0;
}
/** [titel, foldet ud?, synlig tekst] for hver vist kvittering. */
const synlighed = () => kvitteringer().map((li) => [li.querySelector("[data-title]")?.textContent ?? "", li.getAttribute("data-expanded"), synligTekst(li)]);

describe("kvitteringerne vises foldet ud: teksten er synlig, til de udløber", () => {
    it("seks på én gang: alle tre viste har synlig tekst (før: kun den forreste)", async () => {
        render(<Kvitteringer />);
        act(() => { for (let i = 1; i <= 6; i++) kvitter({ titel: `Kvittering ${i}`, tekst: `Tekst ${i}` }); });
        await screen.findByText("Kvittering 1", undefined, { timeout: 8000 });
        await waitFor(() => expect(kvitteringer().length).toBe(3));
        await waitFor(() => expect(synlighed().sort()).toEqual([["Kvittering 1", "true", 1], ["Kvittering 2", "true", 1], ["Kvittering 3", "true", 1]]));
    });

    it("de udløber af sig selv, og de næste tre kommer frem med synlig tekst", async () => {
        render(<Kvitteringer />);
        act(() => { for (let i = 1; i <= 6; i++) kvitter({ titel: `Besked ${i}` }); });
        await screen.findByText("Besked 1", undefined, { timeout: 8000 });
        // Ingen lukker noget: Sonners egen tid (5 s) løber, selv om stakken er foldet ud (kun mus og fokus holder den).
        await screen.findByText("Besked 6", undefined, { timeout: 12_000 });
        await waitFor(() => expect(synlighed().filter(([t]) => /Besked [456]/.test(String(t))).sort())
            .toEqual([["Besked 4", "true", 1], ["Besked 5", "true", 1], ["Besked 6", "true", 1]]));
    });
});

// Del F (Codex P3.5): målingen skal se en usynlig kvittering, uanset om det er kvitteringen selv, dens forfædre eller
// dens børn, der er usynlige. Negativ kontrol med Codex' stilark: `li[data-sonner-toast] { opacity: 0 !important }`.
describe("målingen ser en usynlig kvittering", () => {
    it("opacitet 0 på selve kvitteringen eller på listen omkring den giver 0", async () => {
        render(<Kvitteringer />);
        act(() => { kvitter({ titel: "Prøve" }); });
        await screen.findByText("Prøve", undefined, { timeout: 8000 });
        const li = kvitteringer()[0];
        expect(synligTekst(li)).toBe(1);
        for (const css of ["li[data-sonner-toast] { opacity: 0 !important }", "ol[data-sonner-toaster] { visibility: hidden !important }"]) {
            const fjern = indsaetRegel(css);
            expect(synligTekst(li)).toBe(0);                         // før del F: børnenes opacitet var stadig 1
            fjern();
        }
    });
});
