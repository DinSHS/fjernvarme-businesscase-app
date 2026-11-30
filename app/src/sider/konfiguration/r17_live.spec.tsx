// Runde 17, review (Codex P3): "Gem sender samme bekræftelse til to liveområder."
// Efter et gem får kortets `role="status"` succes og revision — og samtidig får kvitteringen (Sonners
// `aria-live="polite"`) det samme, så en skærmlæser kan læse samme gemning op to gange. Specen for kvitteringer kaldte
// køen direkte og monterede aldrig kortets liveområde; her monteres begge, som på siden.
//
// Leads afgørelse (del D, punkt 6): teksten i kortet er det varige spor, kvitteringen er et supplement. Derfor er det
// kortet, der annoncerer: en kvittering, der gentager en fast tekst, sendes som `stille` — den ses, men læses ikke op.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { Kvitteringer } from "@/components/layout";
import { kvitter, nulstilKvitteringer } from "@/lib/kvittering";
import type { Parameterændring } from "@/lib/data/skriv";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Blad } from "./gruppering";
import { RedigerSvar } from "./RedigerKnapper";
import { useRedigering } from "./useRedigering";

// Visningen hentes dovent; under fuld suite kan den første hentning tage flere sekunder (målt i trin 10: tidsudløb ved 5 s).
vi.setConfig({ testTimeout: 20_000 });

vi.mock("@/lib/data/skriv", async (original) => ({
    ...(await original<typeof import("@/lib/data/skriv")>()),
    gemVaerksaendringer: vi.fn(async () => ({ ok: true, status: "udfoert", svar: "1 ændring er udført.", revision: 2 })),
}));
vi.mock("@/lib/data/opdatering", () => ({ opdaterAlt: vi.fn() }));

const blade: Blad[] = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [vaerdi_json]]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));
const ÆNDRING: Parameterændring = { sti: "meta.name", handling: "ret", ny_json: '"Andeby 2"' };

function Proeve() {
    const rt = useRedigering({ id: "v1", revision: 1 }, blade, "a@example.org");
    return (
        <>
            <button type="button" onClick={() => void rt.send([ÆNDRING])}>Gem</button>
            <RedigerSvar rt={rt} />
            <Kvitteringer />
        </>
    );
}

/** Teksten, en skærmlæser får fra et element: uden det, der er skjult for den. */
function oplaest(e: Element): string {
    const k = e.cloneNode(true) as Element;
    k.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove());
    return k.textContent ?? "";
}
const annoncerer = (m: RegExp) => [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live="polite"], [aria-live="assertive"]')].filter((e) => m.test(oplaest(e)));

afterEach(() => { act(() => { toast.dismiss(); }); cleanup(); nulstilKvitteringer(); });

describe("et gem annonceres ét sted", () => {
    it("kortet siger det til skærmlæseren; kvitteringen ses, men læses ikke op en gang til", async () => {
        render(<Proeve />);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gem" })); });
        // Begge er der for øjet …
        expect(await screen.findByText("Gemt som revision 2", undefined, { timeout: 4000 })).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent("Værket er nu revision 2.");
        // … men kun ét liveområde bærer revisionen for en skærmlæser.
        const med = annoncerer(/revision 2/);
        expect(med.length).toBe(1);                                        // før: 2 — kortet og kvitteringen
        expect(med[0]).toHaveAttribute("role", "status");
    });

    // Del E (Codex P3.5): den stille kvittering var stadig et tabstop (Sonners <li tabindex="0">), men hele dens tekst er
    // skjult for skærmlæsere — Chromes tilgængelighedstræ viste et »listitem« uden navn. Et fokusstop skal have et navn.
    it("den stille kvittering er ikke et tabstop uden navn", async () => {
        render(<Proeve />);
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Gem" })); });
        const titel = await screen.findByText("Gemt som revision 2", undefined, { timeout: 4000 });
        const li = titel.closest("[data-sonner-toast]")!;
        const tabstop = [li, ...li.querySelectorAll("button, a[href], [tabindex]")].filter((e) => e.getAttribute("tabindex") !== "-1" && (e === li ? e.hasAttribute("tabindex") : true));
        expect(tabstop.filter((e) => !(e.getAttribute("aria-label") ?? oplaest(e)).trim())).toEqual([]);   // før: selve <li>
        expect(li).toHaveAttribute("tabindex", "-1");
    });

    it("en almindelig kvittering er stadig et tabstop med sin tekst som navn", async () => {
        render(<Kvitteringer />);
        act(() => { kvitter({ titel: "Kopieret" }); });
        const li = (await screen.findByText("Kopieret", undefined, { timeout: 4000 })).closest("[data-sonner-toast]")!;
        expect(li).toHaveAttribute("tabindex", "0");
        expect(oplaest(li)).toContain("Kopieret");
    });

    it("en kvittering uden fast tekst (kopiering) læses stadig op", async () => {
        render(<Kvitteringer />);
        act(() => { kvitter({ titel: "Kopieret", tekst: "Teksten ligger i udklipsholderen." }); });
        await screen.findByText("Kopieret", undefined, { timeout: 4000 });
        const med = annoncerer(/Kopieret/);
        expect(med.length).toBe(1);
        expect(med[0]).toHaveAttribute("aria-live", "polite");
    });
});
