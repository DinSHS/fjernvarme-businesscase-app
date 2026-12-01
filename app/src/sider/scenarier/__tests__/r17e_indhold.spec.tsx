// Runde 17, del E (Codex' anden gennemgang, P2.1): "Den samme parbestilling kan stadig sendes to gange."
//
// Spærringen fulgte ADRESSEN (parplads = bruger + sti), og ethvert tryk på siden glemte den. To veje uden om, begge
// målt af Codex med fire bestillinger og fire kørsler for én uændret formular:
//   1. et tryk på det allerede valgte spørgsmål (intet er ændret) — `nyt()` glemte bestillingen, mens den var undervejs;
//   2. `…/tankens_vaerdi/vinter` og `…/tankens_vaerdi` er to adresser, men samme bestilling (vinter er standarden).
// Spærringen skal følge bestillingens INDHOLD: bruger, værk, spørgsmål, den opløste periode og opsætningen.
//
// Gennem områdets indgang med den rigtige `bestilKoersel` mod et lager med unik klientnøgle pr. bestilling.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sætSkriveKilde } from "@/lib/data/skriv";
import { nulstilKvitteringer } from "@/lib/kvittering";
import { MODELSPEJL } from "@/lib/modelspejl.data";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { lager, ok, TEKNISK, type Svar } from "./parlager.testdata";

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

const SOMMER = ["nyt", "andeby", "tankens_vaerdi", "sommer"], VINTER = ["nyt", "andeby", "tankens_vaerdi", "vinter"];
const STANDARD = ["nyt", "andeby", "tankens_vaerdi"];
const side = (sti: string[], bruger = "a@example.org") => <Scenarier sti={sti} gåTil={() => {}} bruger={bruger} />;
const ro = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const bestilKnap = () => screen.getAllByRole("button").find((k) => /Regn (begge|scenariet)|Prøv igen|Opretter|Bestiller|Arbejder|Kontrollerer/.test(k.textContent ?? ""))!;
/** Første bestilling holdes undervejs, til `slip()` kaldes. */
function holdtLager() {
    let slip!: () => void;
    const l = lager((nr, k) => (nr === 1 ? new Promise<Svar>((r) => { slip = () => r(ok(k)); }) : ok(k)));
    return { l, slip: () => slip() };
}

beforeEach(() => { nulstilParbestillinger(); nulstilKvitteringer(); });
afterEach(() => { cleanup(); sætSkriveKilde(null); });

describe("spærringen følger bestillingens indhold, ikke adressen", () => {
    it("et tryk på det allerede valgte spørgsmål åbner ikke knappen, mens bestillingen er undervejs", async () => {
        const { l, slip } = holdtLager();
        render(side(SOMMER));
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.kald()).toBe(1);

        fireEvent.click(screen.getByRole("radio", { name: /^Hvad er tanken værd?/, checked: true }));   // intet er ændret
        expect(bestilKnap()).toBeDisabled();                         // før: "Bekræft og kør begge", klar
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier.length).toBe(1);                          // før: et scenarie og en bestilling mere

        await act(async () => { slip(); });
        await ro();
        expect(l.bestillinger.length).toBe(2);                       // før: fire, med to særskilte nøgler
        expect(l.handlinger().length).toBe(1);
        expect(l.kørsler.size).toBe(2);
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();
    });

    // Del F (Codex' tredje gennemgang, P2.1): gentrykket glemte bestillingen, så snart svaret var kommet — også et
    // UAFKLARET svar. Målt i Chrome: serveren oprettede referencen og svarede 503; et tryk på det valgte spørgsmål og en ny
    // bekræftelse gav tre scenarier, tre bestillinger og tre kørsler med to forskellige referencenøgler.
    it("et uafklaret forsøg erstattes ikke af et gentryk: ny bekræftelse sender samme nøgle som Prøv igen", async () => {
        const l = lager((nr, k) => (nr === 1 ? TEKNISK : ok(k)));    // referencens start svarer teknisk fejl (fx 503)
        render(side(VINTER));
        fireEvent.click(bestilKnap());
        await ro();
        expect(bestilKnap()).toHaveTextContent("Prøv igen");
        expect(l.scenarier.length).toBe(1);

        fireEvent.click(screen.getByRole("radio", { name: /^Hvad er tanken værd?/, checked: true }));   // intet er ændret
        expect(bestilKnap()).toHaveTextContent("Prøv igen");         // før: "Bekræft og kør begge" — forsøget var glemt
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier).toEqual(["s1", "s2"]);                   // før: s1, s2, s3
        expect(l.bestillinger.length).toBe(2);
        expect(l.handlinger().length).toBe(1);                       // én grundnøgle (-r og -s)
        expect(l.kørsler.size).toBe(2);
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();
    });

    it("adressen uden periode er samme bestilling som …/vinter: knappen er spærret dér, og der kommer kun ét par", async () => {
        const { l, slip } = holdtLager();
        const { rerender } = render(side(VINTER));
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.kald()).toBe(1);

        rerender(side(STANDARD));                                    // en anden adresse, samme værk, spørgsmål og periode
        expect(screen.getAllByText(/5\. jan\.–16\. jan\. 2026/).length).toBeGreaterThan(0);
        expect(bestilKnap()).toBeDisabled();                         // før: klar
        fireEvent.click(bestilKnap());
        await ro();
        expect(l.scenarier.length).toBe(1);

        await act(async () => { slip(); });
        await ro();
        expect(l.bestillinger.length).toBe(2);                       // før: fire bestillinger og fire kørsler
        expect(l.handlinger().length).toBe(1);
        expect(l.kørsler.size).toBe(2);
        expect(screen.getByText(/Begge er bestilt/)).toBeInTheDocument();   // svaret ses også på standardadressen
    });

    it("egne datoer, der er vintervinduets, er også samme bestilling (den opløste periode tæller)", async () => {
        const { l } = holdtLager();
        const { rerender } = render(side(VINTER));
        fireEvent.click(bestilKnap());
        await ro();
        rerender(side(["nyt", "andeby", "tankens_vaerdi", "2026-01-05_2026-01-16"]));
        expect(bestilKnap()).toBeDisabled();
        expect(l.kald()).toBe(1);
    });

    it("et andet indhold er en anden bestilling: en anden periode, en anden opsætning og en anden bruger er ikke spærret", async () => {
        const { l } = holdtLager();
        const { rerender } = render(side(VINTER));
        fireEvent.click(bestilKnap());
        await ro();
        rerender(side(SOMMER));
        expect(bestilKnap()).toBeEnabled();
        rerender(side(STANDARD, "b@example.org"));
        expect(bestilKnap()).toBeEnabled();
        rerender(side(STANDARD));
        expect(bestilKnap()).toBeDisabled();
        fireEvent.click(screen.getByRole("checkbox", { name: /Med balancering/ }));   // en anden opsætning
        expect(bestilKnap()).toBeEnabled();
        fireEvent.click(screen.getByRole("checkbox", { name: /Med balancering/ }));   // tilbage til den bestilte
        expect(bestilKnap()).toBeDisabled();
        expect(l.kald()).toBe(1);
    });
});
