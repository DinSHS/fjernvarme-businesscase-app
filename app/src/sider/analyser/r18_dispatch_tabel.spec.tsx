// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): intervaldispatch-grafen (grafer.tsx › Dispatch,
// dispatch-kort.tsx) kunne kun læses med musen (hover); der var ingen tabel med tallene til skærmlæser og tastatur.
// Nu står tallene også i en visuelt skjult tabel — grafen selv er uændret.
// Skrevet FØR rettelsen: der var ingen tabel.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { DispatchPunkt } from "./beregn";
import { Dispatch } from "./grafer";

afterEach(cleanup);

function punkter(start: string, n: number): DispatchPunkt[] {
    const t0 = Date.parse(start);
    return Array.from({ length: n }, (_, i) => ({
        tid: new Date(t0 + i * 3_600_000), last: 10 + i % 3, spot: 500 + i, tUde: null,
        prod: { halm: 6, vp: 4 + (i % 3) }, lager: { tank: 100 - i }, aflad: 0, lad: 0,
    }));
}
const skala = { prod: 20, lager: 120, spotMin: 0, spotMaks: 600 };

describe("tallene står også i en tabel", () => {
    it("én række pr. interval med tidspunkt, last, enhederne, lager og spot", () => {
        const p = punkter("2026-01-04T23:00:00Z", 3);
        const { container } = render(<Dispatch punkter={p} enheder={[{ navn: "halm", plads: 0 }, { navn: "vp", plads: 1 }]} lagre={["tank"]} skala={skala} />);
        const tabel = container.querySelector("table");
        expect(tabel, "ingen tabel").not.toBeNull();                                       // før: kun SVG med hover
        const hoved = [...tabel!.querySelectorAll("thead th")].map((x) => x.textContent);
        expect(hoved).toEqual(expect.arrayContaining(["Varmelast (MW)", "halm (MW)", "vp (MW)", "tank (MWh)", "Spotpris (kr./MWh)"]));
        const rækker = tabel!.querySelectorAll("tbody tr");
        expect(rækker.length).toBe(3);
        expect(rækker[0].textContent).toContain("5.1.2026");
        // Grafens udseende er uændret: tabellen er visuelt skjult.
        expect(tabel!.closest(".fjv-a-visuelt-skjult")).not.toBeNull();
    });
});
