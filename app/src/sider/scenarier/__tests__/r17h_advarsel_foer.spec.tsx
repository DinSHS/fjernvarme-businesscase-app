// Runde 17, del H, P3.9 (Codex, fjerde gennemgang; leads afgørelse H8): indtægtsmetoden skjulte, at aktiveringsmodellen
// også skifter. Før hovedknappen stod kun "ellers som referencen"; knappens advarsel (for Andeby springer den ældre metode
// også aktiveringsblokken over, så differensen blander metode og aktiveringsmodel) lå i den lukkede fold efter knappen.
// Nu står knappens advarsler ved påstanden om, hvad der ændres (lige efter sætningen), og før hovedknappen.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { SPOERGSMAAL_VISNING } from "../viden.data";
import { PARAMETRE } from "./regnet.testdata";

const hentet = <T,>(d: T) => ({ data: d, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useScenarier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const før = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("knappens advarsel står ved påstanden om ændringen, før hovedknappen", () => {
    for (const id of ["indtaegtsmetode", "tankens_vaerdi"]) {
        it(id, () => {
            render(<Scenarier sti={["nyt", "andeby", id, "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
            const f = document.querySelector(".fs-forslag")!;
            const knap = f.querySelector(".fjv-knap:not([data-variant])")!;
            const sætning = f.querySelector(".fjv-kort-budskab")!;
            // Del I (I2): advarslen før knappen er gengivelsen i driftssprog; modelrepoets ordlyd står i Grundlag og antagelser.
            for (const a of SPOERGSMAAL_VISNING.advarsler[id]!) {
                const li = [...f.querySelectorAll("li")].find((l) => l.textContent === a);
                expect(li, a.slice(0, 40)).toBeDefined();
                expect(li!.closest("details")).toBeNull();                               // før: i den lukkede fold
                expect(før(sætning, li!)).toBe(true);
                expect(før(li!, knap)).toBe(true);                                       // før: efter knappen
            }
        });
    }
});
