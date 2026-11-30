// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): svaret fra backend (fx "Ændringen blev afvist.")
// stod i NyEnhed (Opret enhed) og i BalancemarkedFane (Gem blokken, Fjern blokken) i et <span>, der først blev indsat,
// når svaret kom — uden live region. En skærmlæser sagde intet, når et gem blev afvist. Nu står et liveområde
// (role="status") fast i handlingslinjen, og svaret skrives ind i det.
// Skrevet FØR rettelsen: der var intet liveområde, og svaret blev ikke annonceret.
import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import type { Blad } from "./gruppering";
import { NyEnhed } from "./NyEnhed";
import { FjernBalancemarked, TilfoejBalancemarked } from "./BalancemarkedFane";
import type { RedigeringsTilstand } from "./useRedigering";
import { validerVaerk } from "./validering";

afterEach(cleanup);
const andeby = new Map(Object.entries(MODELSPEJL.cases.andeby.blade).map(([s, [v]]) => [s, v]));
const arkVaerk = new Map([...andeby].filter(([s]) => !s.startsWith("balancing.")));
const blade: Blad[] = [...andeby].map(([sti, vaerdi_json]) => ({ sti, vaerdi_json, sektion: sti.split(".")[0] }));
const AFVIST = { tone: "fejl", tekst: "Ændringen blev afvist: revision 3 findes allerede." };

function rt(nu: Map<string, string>, svar?: typeof AFVIST): RedigeringsTilstand {
    return { nu, grundFund: validerVaerk(nu), red: { aktiv: false, udkast: new Map(), sæt: () => {} }, sender: false, svar, send: vi.fn(async () => false) } as unknown as RedigeringsTilstand;
}

const tilfælde: [string, (r: RedigeringsTilstand) => ReactElement, Map<string, string>][] = [
    ["NyEnhed", (r) => <NyEnhed kode="andeby" blade={blade} rt={r} gåTil={vi.fn()} />, andeby],
    ["Gem blokken", (r) => <TilfoejBalancemarked kode="ark" rt={r} gåTil={vi.fn()} />, arkVaerk],
    ["Fjern blokken", (r) => <FjernBalancemarked kode="andeby" rt={r} gåTil={vi.fn()} scenarieAendringer={[]} scenarier={[]} />, andeby],
];

describe("svaret fra et gem annonceres", () => {
    for (const [navn, vis, nu] of tilfælde) {
        it(`${navn}: liveområdet står der før svaret, og svaret skrives ind i det`, () => {
            const { container, rerender } = render(vis(rt(nu)));
            const live = [...container.querySelectorAll(".kf-handlinger [role='status']")];
            expect(live.length, "intet liveområde i handlingslinjen").toBe(1);       // før: 0
            rerender(vis(rt(nu, AFVIST)));
            expect(container.querySelector(".kf-handlinger [role='status']")).toBe(live[0]);
            expect(live[0].textContent).toContain(AFVIST.tekst);
        });
    }
});
