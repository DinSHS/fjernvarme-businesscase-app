// Runde 19 (designplanen punkt 16): et resumé over bestillingsknappen med periode, antal nye kørsler og tid pr. kørsel,
// og en knap "Skift periode", der åbner Justér-folden og flytter fokus til periodevalget. Efter bestilling er resuméet
// væk (det beskrev det, der VILLE blive bestilt), men perioden står stadig i detaljelisten.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sætSkriveKilde } from "@/lib/data/skriv";
import { nulstilKvitteringer } from "@/lib/kvittering";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { lager, ok } from "./parlager.testdata";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null }];

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));

const ro = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const forslag = () => document.querySelector<HTMLElement>(".fs-forslag")!;
const justér = () => [...forslag().querySelectorAll("details")].find((d) => /^Justér/.test(d.querySelector("summary")?.textContent ?? ""))!;

beforeEach(() => { nulstilParbestillinger(); nulstilKvitteringer(); });
afterEach(() => { cleanup(); sætSkriveKilde(null); });

describe("resuméet over bestillingsknappen", () => {
    it("Skift periode åbner Justér-folden og flytter fokus til periodevalget", () => {
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        const resumé = forslag().querySelector(".fs-resume")!;
        expect(resumé.textContent).toMatch(/12 døgn.*· 2 nye kørsler ·/);
        expect(justér().open).toBe(false);
        fireEvent.click(screen.getByRole("button", { name: "Skift periode" }));
        expect(justér().open).toBe(true);
        expect(document.activeElement).toBe(document.getElementById("fs-periode-valg"));
        expect(document.activeElement?.tagName).toBe("SELECT");
    });

    it("efter bestilling er resuméet og Skift periode væk, men Periode står stadig", async () => {
        lager((_nr, k) => ok(k));
        render(<Scenarier sti={["nyt", "andeby", "tankens_vaerdi", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        fireEvent.click(screen.getByRole("button", { name: "Regn begge (2 kørsler)" }));
        await ro();
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();
        expect(forslag().querySelector(".fs-resume")).toBeNull();
        expect(screen.queryByRole("button", { name: "Skift periode" })).toBeNull();
        const dt = [...forslag().querySelectorAll(".fs-dl dt")].map((d) => d.textContent);
        expect(dt).toContain("Periode");
    });
});
