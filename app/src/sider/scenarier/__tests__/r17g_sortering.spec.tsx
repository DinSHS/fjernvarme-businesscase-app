// Runde 17, del G, trin 10 (UX-gennemgangens fund 13): oversigten "pr. værk, nyeste først" viste to scenarier fra
// 26.11.2026 NEDERST under dem fra 24.11.2026.
//
// Årsagen: rækkerne blev sorteret på `String(oprettet)`. Datalaget leverer `oprettet` som Date (lib/data/normaliser.ts ›
// somDato), og String(Date) er "Thu Nov 26 2026 …" mod "Tue Nov 24 2026 …": ugedagens navn afgjorde rækkefølgen
// ("Thu" < "Tue"). Med ISO-strenge havde sorteringen været rigtig, og derfor så de ældre prøver det ikke.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Scenarie } from "../../../../rayfin/data/Scenarie";
import Oversigt from "../Oversigt";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const sc = (id: string, navn: string, oprettet: Date | string, vaerk_id = "v1") =>
    ({ id, vaerk_id, navn, arkiveret: false, oprettet, oprettet_af: "a@example.org" }) as unknown as Scenarie;
const data = vi.hoisted(() => ({ scenarier: [] as unknown[] }));

vi.mock("@/lib/data/hooks", () => ({
    useScenarier: () => hentet(data.scenarier),
    useVaerker: () => hentet([{ id: "v1", navn: "Andeby" }, { id: "v2", navn: "Beta" }]),
    useKoersler: () => hentet([]),
    useKoerselStatus: (k: unknown[] | undefined) => k ?? [],
}));
vi.mock("@/lib/data/frossen-profil", () => ({ useKortFrossenProfil: () => hentet(new Map()) }));
afterEach(cleanup);

const navne = () => [...document.querySelectorAll("tbody tr")].map((r) => r.textContent ?? "");

describe("oversigten: pr. værk, nyeste først", () => {
    it("26.11 (torsdag) står før 24.11 (tirsdag), når oprettet er en Date", () => {
        data.scenarier = [
            sc("a", "Fra tirsdag 24.11", new Date(Date.UTC(2026, 10, 24, 11, 32))),
            sc("b", "Fra torsdag 26.11 kl. 10.25", new Date(Date.UTC(2026, 10, 26, 10, 25))),
            sc("c", "Fra torsdag 26.11 kl. 10.31", new Date(Date.UTC(2026, 10, 26, 10, 31))),
        ];
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        const n = navne();
        expect(n.findIndex((x) => x.includes("kl. 10.31"))).toBe(0);                    // før: nederst
        expect(n.findIndex((x) => x.includes("kl. 10.25"))).toBe(1);
        expect(n.findIndex((x) => x.includes("tirsdag"))).toBe(2);
    });
    it("værket først (alfabetisk), derefter nyeste først; en ISO-streng sorteres som en Date", () => {
        data.scenarier = [
            sc("a", "Beta gammel", "2026-11-20T08:00:00.000Z", "v2"),
            sc("b", "Andeby gammel", new Date(Date.UTC(2026, 10, 1))),
            sc("c", "Beta ny", new Date(Date.UTC(2026, 10, 25)), "v2"),
            sc("d", "Andeby ny", "2026-11-30T08:00:00.000Z"),
        ];
        render(<Oversigt sti={[]} gåTil={() => {}} bruger="a@example.org" />);
        expect(navne().map((x) => /(Andeby|Beta) (ny|gammel)/.exec(x)?.[0])).toEqual(["Andeby ny", "Andeby gammel", "Beta ny", "Beta gammel"]);
    });
});
