// Runde 18, efterprøvningen af 82f79a4: den skjulte tabel blev tegnet inde i Dispatch uden memoisering, og Dispatch
// tegnes igen ved hver pointermove (hover-tilstanden). Med et vindue på 31 døgn er det 744 rækker × (2 + enheder +
// lagre + spot) celler pr. graf — og sammenligningen viser to — der blev bygget og afstemt pr. musebevægelse. Nu er
// tabellen sin egen memoiserede komponent, som kun tegnes igen, når tallene skifter.
// Målt via antallet af kald til dkTidspunkt (én pr. tabelrække, én for tippet). Skrevet FØR rettelsen: hver
// musebevægelse kaldte den n + 1 gange.
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DispatchPunkt } from "./beregn";

const fmt = vi.hoisted(() => ({ kald: 0 }));
vi.mock("./fmt", async (original) => {
    const ægte = await original<typeof import("./fmt")>();
    return { ...ægte, dkTidspunkt: (d: Date) => { fmt.kald++; return ægte.dkTidspunkt(d); } };
});
// jsdom måler ingen bredde; uden bredde tegnes SVG'en (og fladen, der fanger musen) ikke.
vi.mock("./graf-hjaelp", async (original) => ({
    ...(await original<typeof import("./graf-hjaelp")>()),
    useBredde: () => [{ current: null }, 600],
}));
const { Dispatch } = await import("./grafer");
afterEach(cleanup);

const N = 744;
const p: DispatchPunkt[] = Array.from({ length: N }, (_, i) => ({
    tid: new Date(Date.parse("2026-01-01T00:00:00Z") + i * 3_600_000), last: 10, spot: 500, tUde: null,
    prod: { halm: 6, vp: 4 }, lager: { tank: 100 }, aflad: 0, lad: 0,
}));
const enheder = [{ navn: "halm", plads: 0 }, { navn: "vp", plads: 1 }];
const lagre = ["tank"];
const skala = { prod: 20, lager: 120, spotMin: 0, spotMaks: 600 };

describe("hover tegner ikke tabellen igen", () => {
    it("en musebevægelse over 31 døgn bygger ikke 744 tabelrækker", () => {
        const { container } = render(<Dispatch punkter={p} enheder={enheder} lagre={lagre} skala={skala} />);
        expect(container.querySelectorAll("tbody tr")).toHaveLength(N);
        const flade = container.querySelector("rect.fjv-a-flade")!;
        flade.getBoundingClientRect = () => ({ left: 0, width: 600, top: 0, height: 100, right: 600, bottom: 100, x: 0, y: 0, toJSON: () => ({}) });
        for (const clientX of [100, 200, 300]) {
            fmt.kald = 0;
            fireEvent.pointerMove(flade, { clientX });
            expect(fmt.kald).toBeLessThanOrEqual(2);                                          // før: N + 1
        }
        expect(container.querySelectorAll("tbody tr")).toHaveLength(N);
    });
});
