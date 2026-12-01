// Runde 17, del I, I3 (UX-3.1j-B): »Bestil helårskørsel« på anbefalingskortet åbnede spørgsmålssiden med vintervinduet.
// Linkets href havde ingen periode, så periodeFraRute faldt tilbage til standarden (vinter). k4.spec.ts prøvede kun
// hjælpefunktionen med "helaar", som linket ikke brugte. Her prøves VEJEN: linket på kortet -> ruten -> siden.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parsRute } from "@/lib/rute";
import { NaesteSkridt } from "./anbefaling-kort";
import Scenarier from "../scenarier/index";
import { nulstilParbestillinger } from "../scenarier/parbestilling";
import { PARAMETRE } from "../scenarier/__tests__/regnet.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];
vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useScenarier: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
beforeEach(() => nulstilParbestillinger());
afterEach(cleanup);

const SKRIDT = ["Kør helåret (1. juli 2025 – 30. juni 2026) med samme gab"];
/** Klik-vejen uden browser: linkets href læses som appens router læser den, og siden tegnes med den sti. */
function følgLink(knap: string | null) {
    const { unmount } = render(<NaesteSkridt skridt={SKRIDT} vaerkKode="andeby" knap={knap} />);
    const href = screen.getByRole("link", { name: "Bestil helårskørsel" }).getAttribute("href")!;
    unmount();
    const r = parsRute(href);
    expect(r.omraade).toBe("scenarier");
    render(<Scenarier sti={r.sti} gåTil={() => {}} bruger="a@example.org" />);
    return href;
}

describe("»Bestil helårskørsel« åbner spørgsmålssiden med helåret (I3)", () => {
    it("med spørgsmålet: perioden er det rullende år, ikke vintervinduet", () => {
        const href = følgLink("tankens_vaerdi");
        expect(href).toBe("#/scenarier/nyt/andeby/tankens_vaerdi/helaar");
        const forslag = document.querySelector<HTMLElement>(".fs-forslag")!;
        expect(within(forslag).getByRole("combobox", { name: /Periode/ })).toHaveDisplayValue(/^Rullende år/);
        const dl = forslag.querySelector(".fs-dl")!;
        expect(dl.textContent).toMatch(/01-07-2025.*30-06-2026|1\. juli 2025.*30\. juni 2026|1\. jul\. 2025–30\. jun\. 2026/);
        expect(dl.textContent).not.toMatch(/05-01-2026|5\. jan/);
    });
    it("uden spørgsmål: siden åbner med værket og helåret, og intet spørgsmål er valgt", () => {
        const href = følgLink(null);
        expect(href).toMatch(/\/helaar$/);
        expect(screen.getByRole("radiogroup")).toBeInTheDocument();
        expect(screen.queryAllByRole("radio", { checked: true })).toHaveLength(0);
        expect(document.body.textContent).not.toMatch(/kan ikke læses/);
    });
});
