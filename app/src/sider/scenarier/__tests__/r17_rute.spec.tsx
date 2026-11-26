// Runde 17, E5: ruten under "Nyt scenarie" blev kun læst, da siden blev monteret (useState(sti[…]) uden key). Målt
// 24. november 2026: fire forskellige adresser gav fire ens billeder (145.201 bytes), indtil siden blev genindlæst —
// linket "Bestil helårskørsel" og browserens frem/tilbage ramte derfor forkert, når siden allerede var åben.
//
// Siden monteres her gennem områdets egen indgang (index.tsx) med et falsk datalag og Andebys parametre fra
// modelspejlet; kun adressen skifter mellem de to tegninger, som når brugeren følger et link.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";

const hentet = <T,>(data: T) => ({ data, fejl: undefined, indlæser: false, genindlæs: () => {} });
const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
const VAERKER = [
    { id: "v1", kode: "andeby", navn: "Andeby", revision: 1, kopieret_fra_id: null },
    { id: "v2", kode: "andeby_kopi", navn: "Andeby, kopi", revision: 3, kopieret_fra_id: "v1" },
];

vi.mock("@/lib/data/hooks", async (original) => ({
    ...(await original<typeof import("@/lib/data/hooks")>()),
    useVaerker: () => hentet(VAERKER),
    useVaerkParametre: (id: string | undefined) => hentet(id ? PARAMETRE : undefined),
    useTidsserier: () => hentet([]),
    useKoersler: () => hentet([]),
    useKoerselInput: () => hentet(undefined),
    useMotor: () => hentet(null),
}));
afterEach(cleanup);

const side = (sti: string[]) => <Scenarier sti={sti} gåTil={() => {}} bruger="a@example.org" />;
// Del G, trin 4: spørgsmålene er radioer (før trykknapper med aria-pressed).
const valgtSpoergsmaal = () => screen.queryAllByRole("radio", { checked: true }).map((b) => b.querySelector("strong")?.textContent).filter(Boolean);
// Del G, trin 3: værket står i værklinjen (et select, når der er flere værker), ikke som en valgt række i en tabel.
const valgtVaerk = () => document.querySelector<HTMLSelectElement>(".fs-vaerk select")?.selectedOptions[0]?.textContent ?? document.querySelector(".fs-vaerk b")?.textContent;

describe("Nyt scenarie følger adressen, også når siden allerede er åben", () => {
    it("et link til et bestemt spørgsmål vælger spørgsmålet", () => {
        const { rerender } = render(side(["nyt"]));
        expect(valgtSpoergsmaal()).toEqual([]);
        expect(document.querySelector(".fs-forslag")).toBeNull();                 // del G: forslaget i stedet for kort 3

        rerender(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect(valgtSpoergsmaal()).toEqual(["Hvad er tanken værd?"]);          // før: [] — det gamle valg (intet) blev stående
        expect(document.querySelector(".fs-forslag h2")).toHaveTextContent("Hvad er tanken værd?");
    });

    it("et link til et andet værk vælger værket", () => {
        const { rerender } = render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect(valgtVaerk()).toBe("Andeby");

        rerender(side(["nyt", "andeby_kopi"]));
        expect(valgtVaerk()).toBe("Andeby, kopi");                              // før: "Andeby"
        // Et nyt værk er et nyt par: det gamle spørgsmål følger ikke med.
        expect(valgtSpoergsmaal()).toEqual([]);
    });

    it("et link med en anden periode vælger perioden", () => {
        const { rerender } = render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        // Feltets <label> omslutter også valgmulighederne og hjælpeteksten, så det findes på sin etiket (første <span>).
        const periode = () => [...document.querySelectorAll("label.fs-felt")].find((l) => l.querySelector("span")?.textContent === "Periode")!
            .querySelector("select")!.selectedOptions[0].textContent;
        expect(periode()).toMatch(/^Vintervindue/);

        rerender(side(["nyt", "andeby", "tankens_vaerdi", "sommer"]));
        expect(periode()).toMatch(/^Sommervindue/);                             // før: Vintervindue
    });

    it("samme adresse tegnet igen beholder brugerens valg (ingen nulstilling uden et link)", () => {
        const { rerender } = render(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        const boks = screen.getByRole("checkbox", { name: /Med balancering/ }) as HTMLInputElement;
        const før = boks.checked;
        boks.click();
        rerender(side(["nyt", "andeby", "tankens_vaerdi", "vinter"]));
        expect((screen.getByRole("checkbox", { name: /Med balancering/ }) as HTMLInputElement).checked).toBe(!før);
    });
});
