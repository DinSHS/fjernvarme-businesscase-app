// Runde 17, review (Codex P2): "Temapanelet stjæler fokus, efter at brugeren har forladt knappen."
// To forløb, som tastaturtesten i TemaVaelger.spec.tsx ikke ramte (den venter på panelet og lukker med Escape eller klik):
//   1. Panelets fil er forsinket. Aktivér Tema, tryk Escape, tab videre: knappen blev stående som udvidet uden et panel,
//      og da filen kom, åbnede panelet og trak fokus tilbage til temalisten.
//   2. Tab forbi panelets sidste kontrol: først et skjult fokusstop, så dokumentets begyndelse — og panelet stod åbent.
// Nu: Escape og et forladt fokus lukker også, mens filen hentes; Tab fra sidste kontrol lukker panelet og går til
// kontrollen efter knappen, Skift+Tab fra første går tilbage til knappen (panelet hører logisk hjemme lige efter den).
//
// Forløb 1 (forsinket fil) står i r17_temafokus_forsinket.spec.tsx; her bruges det rigtige panel.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TemaVaelger } from "./TemaVaelger";

const Skal = () => <><a href="#/foer">Før</a><TemaVaelger /><a href="#/efter">Efter</a></>;
const knap = () => screen.getByRole("button", { name: /Tema:/ });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

// Panelet hentes dovent første gang; under fuld suite tog det over 5 s i Fabric-udgaven (målt: to tidsudløb). Prøverne og
// deres ventetider har derfor samme frist som repoets øvrige tunge prøver.
const FRIST = { timeout: 20_000 }, VENT = { timeout: 8000 };

describe("temapanelet og fokus", () => {
    it("når filen er hentet, lukker Escape som før: fokus tilbage på knappen (fokus ind i panelet lukker det ikke)", FRIST, async () => {
        const bruger = userEvent.setup();
        render(<Skal />);
        knap().focus();
        await bruger.keyboard("{Enter}");
        await screen.findByRole("dialog", { name: "Tema" }, { timeout: 8000 });
        await bruger.keyboard("{Escape}");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), VENT);
        expect(knap()).toHaveFocus();
        expect(knap()).toHaveAttribute("aria-expanded", "false");
    });

    it("Tab forbi panelets sidste kontrol lukker panelet og går til kontrollen efter knappen", FRIST, async () => {
        const bruger = userEvent.setup();
        render(<Skal />);
        knap().focus();
        await bruger.keyboard("{Enter}");
        const dialog = await screen.findByRole("dialog", { name: "Tema" }, { timeout: 8000 });
        await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true), VENT);
        for (let i = 0; i < 12 && dialog.contains(document.activeElement); i++) await bruger.tab();
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), VENT);     // før: panelet stod åbent
        expect(screen.getByRole("link", { name: "Efter" })).toHaveFocus();          // før: et skjult stop, så dokumentets begyndelse
        expect(knap()).toHaveAttribute("aria-expanded", "false");
    });

    it("Skift+Tab fra panelets første kontrol lukker panelet og går tilbage til knappen", FRIST, async () => {
        const bruger = userEvent.setup();
        render(<Skal />);
        knap().focus();
        await bruger.keyboard("{Enter}");
        const dialog = await screen.findByRole("dialog", { name: "Tema" }, { timeout: 8000 });
        await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true), VENT);
        for (let i = 0; i < 12 && dialog.contains(document.activeElement); i++) await bruger.tab({ shift: true });
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), VENT);
        expect(knap()).toHaveFocus();
    });
});
