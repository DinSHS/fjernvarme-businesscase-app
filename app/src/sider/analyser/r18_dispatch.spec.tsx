// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"), intervaldispatch (grafer.tsx › Dispatch):
//    dagsstregerne lå ved UTC-midnat (setUTCHours), men blev mærket med den danske dag. Om vinteren stod stregen for
//    "man. 5.1." derfor kl. 01 dansk tid, om sommeren kl. 02 — en time eller to inde i døgnet, den mærker.
// Skrevet FØR rettelsen: første streg lå én time inde i vinduet (målt: 2 streger ved 00:00 UTC i stedet for 3).
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { DispatchPunkt } from "./beregn";
import { Dispatch } from "./grafer";

afterEach(cleanup);

/** `n` timer fra `start` (UTC-ISO) med to enheder, last, lager og spot. */
function punkter(start: string, n: number): DispatchPunkt[] {
    const t0 = Date.parse(start);
    return Array.from({ length: n }, (_, i) => ({
        tid: new Date(t0 + i * 3_600_000), last: 10 + i % 3, spot: 500 + i, tUde: null,
        prod: { halm: 6, vp: 4 + (i % 3) }, lager: { tank: 100 - i }, aflad: 0, lad: 0,
    }));
}
const skala = { prod: 20, lager: 120, spotMin: 0, spotMaks: 600 };
const venstre = 44, plotB = 640 - 44 - 6;   // grafer.tsx: venstre = 44, højre = 6; jsdom uden ResizeObserver giver 640 px

/** Tidspunkterne for de lodrette dagsstreger, regnet tilbage fra x. */
function stregtider(c: HTMLElement, t0: number, t1: number): number[] {
    return [...c.querySelectorAll("line.fjv-a-gitter")].filter((l) => l.getAttribute("x1") === l.getAttribute("x2"))
        .map((l) => Math.round(t0 + ((Number(l.getAttribute("x1")) - venstre) / plotB) * (t1 - t0)));
}

describe("dagsstreger ved dansk midnat", () => {
    for (const [navn, start, forskydning] of [["vinter (UTC+1)", "2026-01-04T23:00:00Z", 23], ["sommer (UTC+2)", "2026-06-07T22:00:00Z", 22]] as const) {
        it(`${navn}: stregerne ligger ved 00:00 dansk tid`, () => {
            const p = punkter(start, 48);
            const { container } = render(<Dispatch punkter={p} enheder={[{ navn: "halm", plads: 0 }, { navn: "vp", plads: 1 }]} lagre={["tank"]} skala={skala} />);
            const t0 = Date.parse(start), t1 = t0 + 48 * 3_600_000;
            const tider = stregtider(container, t0, t1);
            expect(tider.length).toBe(3);
            for (const t of tider) expect(new Date(t).getUTCHours(), new Date(t).toISOString()).toBe(forskydning);   // før: 0 (UTC-midnat)
            expect(tider[0]).toBe(t0);
        });
    }
    it("døgnet ved overgangen til sommertid (29.3.2026) er 23 timer", () => {
        const start = "2026-03-28T23:00:00Z";
        const p = punkter(start, 47);
        const { container } = render(<Dispatch punkter={p} enheder={[{ navn: "halm", plads: 0 }]} lagre={[]} skala={skala} />);
        const t0 = Date.parse(start), t1 = t0 + 47 * 3_600_000;
        expect(stregtider(container, t0, t1).map((t) => new Date(t).toISOString())).toEqual(
            ["2026-03-28T23:00:00.000Z", "2026-03-29T22:00:00.000Z", "2026-03-30T22:00:00.000Z"]);
    });
});
