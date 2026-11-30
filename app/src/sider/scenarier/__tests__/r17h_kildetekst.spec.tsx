// Runde 17, del H, P3.7 (Codex, fjerde gennemgang; leads afgørelse H8): appens valg uden balancemarked blev tilskrevet
// modelrepoet. For et værk, der ikke stammer fra en repo-case (eller en case uden kørselskommando), stod der "uden, som
// modelrepoets kørsel af casen", mens *Justér* sagde *Egen antagelse*. Nu knyttes kildeteksten til, om der findes en
// modelkørsel (lib/modelspejl.ts › modelKoersel); ellers står der egen antagelse.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { modelKoersel } from "@/lib/modelspejl";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { PARAMETRE } from "./regnet.testdata";

const hentet = <T,>(d: T) => ({ data: d, fejl: undefined, indlæser: false, genindlæs: () => {} });
const data = vi.hoisted(() => ({ vaerker: [] as unknown[] }));
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(data.vaerker),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useScenarier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const balancemarked = (kode: string) => {
    data.vaerker = [{ id: "v1", kode, navn: "Værket", revision: 1, kopieret_fra_id: null }];
    render(<Scenarier sti={["nyt", kode, "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
    const dt = [...document.querySelectorAll(".fs-forslag .fs-dl dt")].find((d) => d.textContent === "Balancemarked");
    return dt?.nextElementSibling?.textContent ?? "";
};

describe("kildeteksten for balancemarkedet følger, om modelrepoet har en kørsel af værket", () => {
    it("et eget værk uden modelkørsel: egen antagelse, ikke modelrepoet", () => {
        expect(modelKoersel("eget_vaerk")).toBeUndefined();
        const t = balancemarked("eget_vaerk");
        expect(t).not.toMatch(/modelrepoets kørsel/);                                 // før: "uden, som modelrepoets kørsel af casen"
        expect(t).toMatch(/^uden.*egen antagelse/);
    });
    it("kontrol: Andeby har en modelkørsel", () => {
        expect(modelKoersel("andeby")).toBeDefined();
        expect(balancemarked("andeby")).toBe("uden, som modelrepoets kørsel af casen");
    });
});
