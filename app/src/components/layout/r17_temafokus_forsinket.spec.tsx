// Runde 17, review (Codex P2), forløb 1: panelets fil er forsinket. Aktivér Tema, tryk Escape, tab videre: knappen blev
// stående som udvidet uden et panel, og da filen kom, åbnede panelet og trak fokus tilbage til temalisten.
// Nu lukker Escape og et forladt fokus knappen, også mens panelet hentes.
//
// Panelet er her en stedfortræder, der venter (Suspense) på et løfte, prøven selv indfrier — for Suspense og knappen er
// det samme som en fil, der er undervejs: der er intet panel i dokumentet endnu. (Forløb 2, Tab ud af det rigtige panel,
// står i r17_temafokus.spec.tsx.)
import { use } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TemaVaelger } from "./TemaVaelger";

const port = vi.hoisted(() => { let slip!: () => void; const venter = new Promise<void>((r) => { slip = r; }); return { venter, slip }; });
vi.mock("./TemaPanel", () => {
    function Stedfortraeder({ id }: { id: string }) { use(port.venter); return <div role="dialog" aria-label="Tema" id={id}><button type="button" autoFocus>Lys</button></div>; }
    return { default: Stedfortraeder };
});

const knap = () => screen.getByRole("button", { name: /Tema:/ });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("temapanelet, mens filen hentes", () => {
    it("Escape og et forladt fokus lukker knappen, og panelet åbner ikke bag brugerens ryg, når filen kommer", async () => {
        const bruger = userEvent.setup();
        render(<><a href="#/foer">Før</a><TemaVaelger /><a href="#/efter">Efter</a></>);
        knap().focus();
        await bruger.keyboard("{Enter}");
        expect(knap()).toHaveAttribute("aria-expanded", "true");
        expect(screen.queryByRole("dialog")).toBeNull();                 // filen er undervejs
        await bruger.keyboard("{Escape}");
        expect(knap()).toHaveAttribute("aria-expanded", "false");        // før: stadig "true" uden et panel

        // Åbn igen (filen er stadig undervejs) og gå videre med Tab uden Escape: et forladt fokus lukker også.
        await bruger.keyboard("{Enter}");
        expect(knap()).toHaveAttribute("aria-expanded", "true");
        await bruger.tab();
        const efter = screen.getByRole("link", { name: "Efter" });
        expect(efter).toHaveFocus();
        expect(knap()).toHaveAttribute("aria-expanded", "false");        // før: stadig "true"

        await act(async () => { port.slip(); await new Promise((r) => setTimeout(r, 150)); });
        expect(screen.queryByRole("dialog")).toBeNull();                 // før: panelet åbnede nu
        expect(efter).toHaveFocus();                                     // før: fokus var trukket ind i panelet
    });

    it("når panelet er der, lukker et fokus, der går IND i panelet, det ikke", async () => {
        const bruger = userEvent.setup();
        render(<><a href="#/foer">Før</a><TemaVaelger /><a href="#/efter">Efter</a></>);
        knap().focus();
        await bruger.keyboard("{Enter}");
        const dialog = await screen.findByRole("dialog", { name: "Tema" });
        await act(async () => { dialog.querySelector("button")!.focus(); });
        expect(knap()).toHaveAttribute("aria-expanded", "true");
        expect(screen.getByRole("dialog", { name: "Tema" })).toBeInTheDocument();
    });
});
