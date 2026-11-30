// Codex-review af runde 16 (P3): fejlen for en for tidlig startdato stod kun i den fælles fundliste. Startfeltet blev
// hverken markeret ugyldigt eller knyttet til teksten, så en skærmlæserbruger med fokus på feltet fik ikke at vide,
// hvorfor datoen afvises. Nu bærer fundet sit felt (`Fund.felt`), listen giver fundet et id, og feltet peger på det
// (`aria-invalid`, `aria-describedby`).
//
// Testen bygger feltet og listen, som de to formularer gør det (faelles.tsx › Felt, Fundliste; logik.ts › feltfejl), med det
// rigtige periodetjek. Selve siderne (NytScenarie.tsx, ScenarieSide.tsx) vises ikke her — de kræver hele datalaget;
// at de bruger koblingen, holdes fast på kildeteksten nederst. Skrevet FØR rettelsen: alt fejlede.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Felt, Fundliste } from "../faelles";
import { feltfejl, tjekPeriode, type Blade, type Fund } from "../logik";

afterEach(cleanup);
const blade: Blade = new Map([["time.resolution", "\"1h\""], ["data.dmi_area", "\"karup\""]]);
const periode = (start: string, slut: string) => tjekPeriode(start, slut, blade, { medBalancering: false, idag: "2026-11-24" }).fund;

function Formular({ fund }: { fund: readonly Fund[] }) {
    return (
        <div>
            <Felt etiket="Fra og med"><input className="fjv-felt" defaultValue="" {...feltfejl(fund, "periode_start")} /></Felt>
            <Felt etiket="Til og med"><input className="fjv-felt" defaultValue="" {...feltfejl(fund, "periode_slut")} /></Felt>
            <Fundliste fund={fund} />
        </div>
    );
}

describe("en fejl i perioden er knyttet til det felt, den handler om", () => {
    it("Codex' tilfælde: 05-01-2020 – 06-01-2020 gør startfeltet ugyldigt og beskriver det med fejlteksten", () => {
        render(<Formular fund={periode("2020-01-05", "2020-01-06")} />);
        const start = screen.getByLabelText("Fra og med");
        expect(start).toHaveAttribute("aria-invalid", "true");                         // før: ingen markering
        expect(start).toHaveAccessibleDescription(/Perioden begynder 05-01-2020, men data for spotpriser og vejr begynder/);
        // Slutfeltet er ikke det, der er galt.
        const slut = screen.getByLabelText("Til og med");
        expect(slut).not.toHaveAttribute("aria-invalid");
        expect(slut).not.toHaveAttribute("aria-describedby");
        // Teksten står stadig i listen (samme element, som feltet peger på).
        const id = start.getAttribute("aria-describedby")!;
        expect(document.getElementById(id)?.closest("ul")).toHaveAttribute("role", "status");
    });
    it("en gyldig periode: ingen markering — heller ikke af en advarsel", () => {
        const fund = periode("2026-01-05", "2026-01-06");
        render(<Formular fund={[...fund, { niveau: "advarsel", tekst: "Perioden slutter i dag eller senere.", felt: "periode_slut" }]} />);
        for (const etiket of ["Fra og med", "Til og med"]) {
            expect(screen.getByLabelText(etiket)).not.toHaveAttribute("aria-invalid");
            expect(screen.getByLabelText(etiket)).not.toHaveAttribute("aria-describedby");
        }
    });
    it("de øvrige datofejl hører til deres eget felt", () => {
        const { unmount } = render(<Formular fund={periode("ikke-en-dato", "2026-01-06")} />);
        expect(screen.getByLabelText("Fra og med")).toHaveAccessibleDescription(/er ikke en dato/);
        expect(screen.getByLabelText("Til og med")).not.toHaveAttribute("aria-invalid");
        unmount();
        render(<Formular fund={periode("2026-01-06", "2026-01-05")} />);
        expect(screen.getByLabelText("Til og med")).toHaveAccessibleDescription(/ligger før startdatoen/);
        expect(screen.getByLabelText("Fra og med")).not.toHaveAttribute("aria-invalid");
    });
    it("to fejl på samme felt: feltet peger på begge, og hvert id findes én gang", () => {
        const fund: Fund[] = [{ niveau: "fejl", tekst: "Første.", felt: "periode_start" }, { niveau: "fejl", tekst: "Uden felt." }, { niveau: "fejl", tekst: "Anden.", felt: "periode_start" }];
        const { container } = render(<Formular fund={fund} />);
        const ider = screen.getByLabelText("Fra og med").getAttribute("aria-describedby")!.split(" ");
        expect(ider).toHaveLength(2);
        expect(ider.map((id) => container.querySelectorAll(`[id="${id}"]`).length)).toEqual([1, 1]);
        expect(screen.getByLabelText("Fra og med")).toHaveAccessibleDescription("Første. Anden.");
    });
});

describe("begge formularer bruger koblingen på startfeltet", () => {
    const her = resolve(dirname(fileURLToPath(import.meta.url)), "..");
    for (const fil of ["NytScenarie.tsx", "ScenarieSide.tsx"]) {
        it(`${fil}: 'Fra og med' og 'Til og med' får feltfejl(fund, …)`, () => {
            const kilde = readFileSync(resolve(her, fil), "utf8");
            const felt = (etiket: string) => kilde.slice(kilde.indexOf(`etiket="${etiket}"`)).split("</Felt>")[0];
            expect(felt("Fra og med")).toMatch(/\{\.\.\.feltfejl\(fund, "periode_start"\)\}/);
            expect(felt("Til og med")).toMatch(/\{\.\.\.feltfejl\(fund, "periode_slut"\)\}/);
        });
    }
});
