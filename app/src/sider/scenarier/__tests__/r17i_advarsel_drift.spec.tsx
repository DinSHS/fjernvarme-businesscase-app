// Runde 17, del I, I2 (UXNS-5; overholdelsesrevisionen §1.3 A): advarslen før »Bekræft og kør« i driftssprog.
//
//   Før   Del H, P3.9 flyttede knappens advarsler ud af folden og før knappen — med modelrepoets ord: for indtægtsmetoden
//         stod `config.py`, `run_case.py:661-668` og `src/data_loader_github.py:693-701` lige før knappen. Prøven for
//         driftssprog dækkede kun tankspørgsmålet.
//   Nu    Før knappen står appens gengivelse i driftssprog (viden/spoergsmaal_visning.json › advarsler, egen antagelse), én
//         pr. advarsel i knapper.json. Modelrepoets ordlyd med fil- og linjehenvisninger står uændret i folden *Grundlag og
//         antagelser*. Prøven dækker ALLE spørgsmål med advarsler.
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Scenarier from "../index";
import { nulstilParbestillinger } from "../parbestilling";
import { KNAPPER, SPOERGSMAAL_VISNING } from "../viden.data";
import { PARAMETRE } from "./regnet.testdata";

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

/** Modelrepoets sprog: filer, linjer, feltnavne, punktstier og engelske nøgleord fra casefilen. */
const MODELSPROG: [string, RegExp][] = [
    ["fil", /\b[\w/.-]+\.(py|ya?ml|csv|md|json)\b/],
    ["linje", /:\d+(-\d+)?\b/],
    ["§-henvisning", /§\s*\d/],
    ["feltnavn", /\b[a-z]+_[a-z0-9_]+\b/],
    ["punktsti", /\b[a-z]+\.[a-z_]+\b/],
    ["nøgleord", /\b(settle|realized|legacy|clear|footroom|availability|activation|enabled|null|true|false|bid_strategy|opportunity_cost|CLI|eef950a)\b/],
    ["commit", /@\s*[0-9a-f]{7}/],
];
const modelsprog = (t: string) => MODELSPROG.filter(([, re]) => re.test(t)).map(([n]) => `${n}: ${t.match(MODELSPROG.find(([m]) => m === n)![1])![0]}`);

const MED_ADVARSLER = KNAPPER.filter((k) => k.advarsler?.length);

describe("knappens advarsler i driftssprog (I2)", () => {
    it("hver advarsel i knapper.json har én gengivelse i driftssprog", () => {
        expect(MED_ADVARSLER.length).toBeGreaterThan(10);
        for (const k of MED_ADVARSLER) expect([k.id, SPOERGSMAAL_VISNING.advarsler?.[k.id]?.length]).toEqual([k.id, k.advarsler!.length]);
    });
    it("gengivelsen har ingen fil- eller linjehenvisninger og ingen af modelrepoets feltnavne — for alle spørgsmål", () => {
        const brud = MED_ADVARSLER.flatMap((k) => (SPOERGSMAAL_VISNING.advarsler?.[k.id] ?? []).flatMap((t) => modelsprog(t).map((m) => `${k.id} · ${m}`)));
        expect(brud).toEqual([]);
    });
    it("mønstrene fanger modelrepoets egen ordlyd (negativ kontrol: indtægtsmetoden)", () => {
        const k = MED_ADVARSLER.find((x) => x.id === "indtaegtsmetode")!;
        expect(k.advarsler!.flatMap(modelsprog).join(" ")).toMatch(/fil: .*run_case\.py|linje: :661-668/);
    });

    const vist: string[] = [];
    for (const k of MED_ADVARSLER) {
        it(`på siden (${k.id}): før knappen driftssprog; modelrepoets ordlyd i Grundlag og antagelser`, () => {
            render(<Scenarier sti={["nyt", "andeby", k.id, "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
            const forslag = document.querySelector<HTMLElement>(".fs-forslag");
            if (!forslag) return;                                                           // kan ikke stilles til testværket
            vist.push(k.id);
            const blok = forslag.querySelector<HTMLElement>(".fs-vaerd-at-vide")!;
            expect(blok).not.toBeNull();
            for (const t of SPOERGSMAAL_VISNING.advarsler![k.id]!) expect(blok.textContent).toContain(t);
            expect(modelsprog(blok.textContent ?? "")).toEqual([]);
            // Det synlige uden for folderne har ingen fil- eller linjehenvisning.
            const synligt = forslag.cloneNode(true) as HTMLElement;
            synligt.querySelectorAll("details").forEach((d) => d.remove());
            expect(synligt.textContent).not.toMatch(/\.py\b|:\d+-\d+/);
            const grundlag = [...forslag.querySelectorAll("details")].find((d) => /^Grundlag og antagelser$/.test(d.querySelector("summary")?.textContent ?? ""))!;
            for (const a of k.advarsler!) expect(grundlag.textContent).toContain(a);
        });
    }
    // Runde 17, del J, J9 (Codex 5, P3.4): teksterne i folden er appens (knapper.json), ikke citater fra modelrepoet.
    // Runde 19 (designplanen, afsnit 4): overskriften siger, hvad listen er (de samme advarsler med modellens feltnavne),
    // og påstår stadig ikke, at teksten er citeret fra modelrepoet.
    it("foldens overskrift påstår ikke, at teksterne er modelrepoets", () => {
        render(<Scenarier sti={["nyt", "andeby", "indtaegtsmetode", "vinter"]} gåTil={() => {}} bruger="a@example.org" />);
        const grundlag = [...document.querySelectorAll(".fs-forslag details")].find((d) => /^Grundlag og antagelser$/.test(d.querySelector("summary")?.textContent ?? ""))!;
        expect(grundlag.textContent).toMatch(/Samme advarsler med modellens feltnavne/);
        expect(grundlag.textContent).not.toMatch(/Modelrepoets advarsler \(ordret/);
    });
    it("prøven har set de spørgsmål, der stod med modelsprog før knappen", () => {
        expect(vist).toEqual(expect.arrayContaining(["tankens_vaerdi", "indtaegtsmetode", "balancemarkedets_vaerdi", "co2_pris"]));
    });
});
