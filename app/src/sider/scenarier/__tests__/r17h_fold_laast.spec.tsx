// Runde 17, del H, P3.4 (Codex, fjerde gennemgang; leads afgørelse H6): den valgte fold kunne skjule både valg og forslag.
// Åbn *Priser og afgifter*, vælg brændselsprisen, og luk folden: forslaget og den markerede radio forsvandt fra DOM'en,
// mens live-regionen stadig sagde "Forslaget står ved spørgsmålet". Det brød G1 (gruppen med det valgte spørgsmål er
// åben). Nu kan den fold ikke lukkes: knappen er aria-disabled og siger kort hvorfor.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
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

const priser = () => screen.getByRole("button", { name: /^Priser og afgifter/ });
const valgt = () => screen.queryByRole("radio", { checked: true });

describe("folden med det valgte spørgsmål kan ikke lukkes", () => {
    it("klik: folden, radioen og forslaget bliver; knappen er aria-disabled med en grund", () => {
        render(<Scenarier sti={["nyt", "andeby"]} gåTil={() => {}} bruger="a@example.org" />);
        fireEvent.click(priser());
        fireEvent.click(screen.getByRole("radio", { name: /^Hvor følsom er økonomien for brændselsprisen/ }));
        fireEvent.click(priser());
        expect(priser()).toHaveAttribute("aria-expanded", "true");                     // før: false
        expect(valgt()).not.toBeNull();                                               // før: radioen var væk
        expect(document.querySelector(".fs-forslag")).not.toBeNull();                 // før: forslaget var væk
        expect(priser()).toHaveAttribute("aria-disabled", "true");
        expect(priser()).toHaveAccessibleDescription(/valgte spørgsmål/);
    });
    it("tasterne: Enter og mellemrum lukker den heller ikke", async () => {
        const u = userEvent.setup();
        render(<Scenarier sti={["nyt", "andeby", "co2_pris", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        priser().focus();
        await u.keyboard("{Enter}");
        expect(priser()).toHaveAttribute("aria-expanded", "true");                     // før: false
        await u.keyboard(" ");
        expect(priser()).toHaveAttribute("aria-expanded", "true");
        expect(valgt()).not.toBeNull();
    });
    it("kontrol: en fold uden det valgte spørgsmål kan stadig lukkes", () => {
        render(<Scenarier sti={["nyt", "andeby", "co2_pris", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        const tank = screen.getByRole("button", { name: /^Tank og lager/ });
        fireEvent.click(tank);
        expect(tank).toHaveAttribute("aria-expanded", "true");
        expect(tank).not.toHaveAttribute("aria-disabled");
        fireEvent.click(tank);
        expect(tank).toHaveAttribute("aria-expanded", "false");
    });
});
