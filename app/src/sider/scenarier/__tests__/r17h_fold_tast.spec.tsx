// Runde 17, del H, P3.3 (Codex, fjerde gennemgang; leads afgørelse H6): Tab sprang en nyåbnet spørgsmålsfold over.
// Fokus på *Priser og afgifter (3)*, Enter åbner folden, Tab: fokus gik direkte til *Tank og lager (1)*. Alle de nyåbnede
// radioer havde tabindex -1 (radiogruppens ene tabstop lå på det valgte spørgsmål), og pilene på foldknappen gjorde intet.
// Nu er den senest åbnede folds første spørgsmål også et tabstop, og pil ned fra foldknappen går ind i folden.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { KNAPPER } from "../viden.data";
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

const navn = (id: string) => KNAPPER.find((k) => k.id === id)!.spoergsmaal;
const fold = (re: RegExp) => screen.getByRole("button", { name: re });
const aktiv = () => document.activeElement?.querySelector("strong")?.textContent ?? document.activeElement?.textContent;

describe("Tab og pile når spørgsmålene i en nyåbnet fold", () => {
    for (const [hvad, sti] of [["uden valgt spørgsmål", ["nyt", "andeby"]], ["med tanken valgt", ["nyt", "andeby", "tankens_vaerdi", "vinter"]]] as const) {
        it(`${hvad}: Enter åbner, Tab går til foldens første spørgsmål`, async () => {
            const u = userEvent.setup();
            render(<Scenarier sti={[...sti]} gåTil={() => {}} bruger="a@example.org" />);
            fold(/^Priser og afgifter/).focus();
            await u.keyboard("{Enter}");
            expect(fold(/^Priser og afgifter/)).toHaveAttribute("aria-expanded", "true");
            await u.tab();
            expect(aktiv()).toBe(navn("braendselspris"));                 // før: "Tank og lager (1)"
        });
    }
    it("pil ned fra en åben fold går til dens første spørgsmål", async () => {
        const u = userEvent.setup();
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        fold(/^Priser og afgifter/).focus();
        await u.keyboard("{Enter}{ArrowDown}");
        expect(aktiv()).toBe(navn("braendselspris"));                     // før: intet skete
    });
});
