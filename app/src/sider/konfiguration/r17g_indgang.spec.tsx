// Runde 17, del G, trin 8 (UX-gennemgangens fund 10): der var ingen vej fra et værk til et spørgsmål. Vejledningen siger
// "find et værk → stil et spørgsmål", men værkets side (Konfiguration › Andeby) havde intet link; kun Analysers
// anbefalingskort linkede med værk og spørgsmål. Nu står *Stil et spørgsmål* i værkets handlinger og fører til
// spørgsmålssiden for netop det værk (nytScenarieHref).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import { nytScenarieHref } from "../scenarier/nyt-rute";
import { VaerkSide } from "./VaerkSide";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v, sektion: sti.split(".")[0] }));
const VAERKER = [{ id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null, arkiveret: false }];

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useScenarieAendringerForVaerk: () => hentet([]),
    useAendringslog: () => hentet([]),
    useAendringsanmodninger: () => hentet([]),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKildeYaml: () => hentet(null),
}));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
afterEach(cleanup);

describe("værkets side har en vej til et spørgsmål", () => {
    it("Stil et spørgsmål fører til spørgsmålssiden for værket", () => {
        render(<VaerkSide kode="andeby" fane={undefined} valg={undefined} gåTil={() => {}} bruger="a@example.org" />);
        const link = screen.getByRole("link", { name: "Stil et spørgsmål" });            // før: intet link
        expect(link).toHaveAttribute("href", nytScenarieHref("andeby"));
        expect(link.getAttribute("href")).toBe("#/scenarier/nyt/andeby");
    });
    it("et værk, der ikke findes, har intet link", () => {
        render(<VaerkSide kode="findes_ikke" fane={undefined} valg={undefined} gåTil={() => {}} bruger="a@example.org" />);
        expect(screen.queryByRole("link", { name: "Stil et spørgsmål" })).toBeNull();
    });
});
