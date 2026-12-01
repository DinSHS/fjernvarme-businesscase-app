// Runde 19 (designplanen punkt 18): en tom kø har intet at liste. Slutgennemgangen i runde 20: en tom kø har heller
// intet kort; budskabet "Køen er tom" stod både på siden og i kortet.
// Runde 19: Før stod "Regner nu", "Venter" og "Dine" med "Intet."
// under budskabet "Ingen kørsler regner eller venter.", som allerede sagde det.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import Oversigt from "../Oversigt";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const prøve = vi.hoisted(() => ({ koersler: [] as unknown[] }));
const koersel = (id: string, status: string) => ({
    id, scenarie_id: "s1", vaerk_id: "v1", status, bestilt: new Date(Date.UTC(2026, 9, 3)), bestilt_af: "a@example.org",
}) as unknown as Koersel;

vi.mock("@/lib/data/hooks", () => ({
    useScenarier: () => hentet([]),
    useVaerker: () => hentet([{ id: "v1", navn: "Andeby" }]),
    useKoersler: () => hentet(prøve.koersler),
    useKoerselStatus: (k: Koersel[] | undefined) => k ?? [],
}));
vi.mock("@/lib/data/frossen-profil", () => ({ useKortFrossenProfil: () => hentet(new Map()) }));

afterEach(() => { cleanup(); prøve.koersler = []; });
const køkort = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>("article.fjv-kort")].find((k) => /Ingen kørsler regner|regner nu,/.test(k.textContent ?? ""))!;

describe("kø-kortet på Scenarier", () => {
    it("tom kø: intet Kø-kort; scenarierne får hele bredden, og grænserne står i deres fod", () => {
        prøve.koersler = [koersel("k1", "faerdig")];
        const { container } = render(<Oversigt gåTil={() => {}} bruger="a@example.org" sti={[]} />);
        expect(køkort(container)).toBeUndefined();
        expect(container.textContent).not.toMatch(/Regner nu/);
        expect(container.querySelector(".fjv-gitter-8-4")).toBeNull();
        const scenarier = [...container.querySelectorAll<HTMLElement>("article.fjv-kort")].find((k) => k.querySelector("h2")?.textContent?.startsWith("Scenarier"))!;
        expect(scenarier.textContent).toMatch(/Grænser: højst \d+ ventende kørsler pr\. bruger/);
    });

    it("kontrol: en ventende kørsel giver listen med 'Regner nu'", () => {
        prøve.koersler = [koersel("k1", "koe")];
        const { container } = render(<Oversigt gåTil={() => {}} bruger="a@example.org" sti={[]} />);
        expect(køkort(container).textContent).toMatch(/Regner nu/);
    });
});
