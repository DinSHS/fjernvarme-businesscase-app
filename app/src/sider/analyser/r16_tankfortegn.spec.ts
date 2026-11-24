// Runde 16, punkt 1 (UX-gennemgangen 18. november 2026, afsnit 3.1 og prioritet 4): fortegnstjekket for tanke.
//
// Reglen "uden tank er der færre muligheder, så tanken kan ikke gøre driften dyrere" gælder kun, når tanken kan stå
// URØRT hele perioden i modellen. Det kan den ikke, når den både har varmetab, et startindhold over nul og skal slutte
// med startindholdet (src/model.py:249-259 lagerdynamikken, :273-282 cyklusbindingen, ved 939228a): tabet skal lades
// ind igen, og det kan koste mere, end tanken tjener i en kort periode.
//
// Målt ved 939228a (df-data 106b9fc, highspy 1.15.1, gab 0,02 % / 100 kr., begge løst til gab 0) med run_case.py
// uændret: Andeby 5.–7. januar 2026, tank_lav (7.000 m³, 0,05 %/h, 122 MWh ved start, cycle_binding):
//   uden tank_lav                 1.148.826,78 kr.
//   med tank_lav                  1.149.877,73 kr.   (+1.050,95 — gennemgangens tal)
//   … cycle_binding = false       1.045.158,56 kr.   (tanken kan kun hjælpe)
//   … self_discharge_per_hour = 0 1.148.733,07 kr.   (tanken kan kun hjælpe)
//   … e_initial_mwh = 0           1.148.826,78 kr.   (tanken kan stå urørt: præcis som uden)
//
// Skrevet FØR rettelsen og kørt mod den gamle kode: de fire første tests fejlede på "Fortegnet kan ikke passe" og på
// sætningen "Det kan ikke passe ud over …".
import { describe, expect, it } from "vitest";
import type { InputRække } from "@/lib/data/afflad";
import { profil, samlNoegletal, type Koersel, type Noegletal } from "./beregn";
import { ordnPar, tankKanStaaUroert, vurder, type Side } from "./anbefaling";

const ind = (kilde: InputRække["kilde"], sti: string, vaerdi_json: string): InputRække => ({ kilde, sti, vaerdi_json });
let n = 0;
const nt = (gruppe: string, noegle: string, vaerdi: number): Noegletal => ({ id: `r16-${n++}`, koersel_id: "k", gruppe, noegle, vaerdi } as Noegletal);

/** Tankens felter, som Andebys casefil har dem (cases/andeby.yaml:416-438 ved 939228a). */
const tank = (navn: string, felter: Record<string, string> = {}): InputRække[] => Object.entries({
    enabled: "true", volume_m3: "7000", delta_t_k: "30.0", e_initial_mwh: "122", self_discharge_per_hour: "0.0005", cycle_binding: "true", ...felter,
}).filter(([, v]) => v !== "").map(([k, v]) => ind("vaerk", `storage.${navn}.${k}`, v));

const VINDUE = [ind("scenarie", "_koersel.start", "\"2026-01-05\""), ind("scenarie", "_koersel.slut", "\"2026-01-07\""), ind("scenarie", "_koersel.med_balancering", "false")];
function side(navn: string, objektiv: number, vaerk: InputRække[], egne: InputRække[]): Side {
    const input = [ind("vaerk", "meta.titel", "\"Testværk\""), ...vaerk, ...VINDUE, ...egne];
    const k = {
        id: navn, scenarie_id: navn, vaerk_id: "v", vaerk_revision: 1, status: "faerdig", bestilt: new Date("2026-11-24T08:00:00Z"),
        model_commit: "939228aa048563c8498382a79d207c8b03fbda57", data_commit: "106b9fce9a2e3610090b1a542559024056449b88",
        oploesning: "1h", oensket_rel_gap: 0.0002, oensket_abs_gap: 100, solve_status: "optimal", objektiv_dkk: objektiv, best_bound: objektiv,
    } as Koersel;
    return { k, navn, vaerkNavn: "Testværk", input, samlet: samlNoegletal([nt("objektiv", "objektiv_dkk", objektiv)]), profil: profil(k, "Testværk", null, input) };
}
const FRA = (navn: string) => ind("aendring", `storage.${navn}.enabled`, "false");

/** "Hvad er tanken værd?": referencen har tanken, scenariet slår den fra. */
const vaerd = (medTank: number, udenTank: number, felter: Record<string, string> = {}) => {
    const v = tank("tank_lav", felter);
    return ordnPar(side("ref", medTank, v, []), side("uden", udenTank, v, [FRA("tank_lav")]));
};
/** "Hvor stor skal tanken være?": referencen er uden tanken, scenariet har den med en anden volumen. */
const stoerrelse = (udenTank: number, medTank: number, felter: Record<string, string> = {}) => {
    const v = tank("tank_lav", felter);
    return ordnPar(side("uden", udenTank, v, [FRA("tank_lav")]), side("stor", medTank, v, [ind("aendring", "storage.tank_lav.volume_m3", "10500")]));
};

describe("en tank med varmetab, startindhold og slut-som-start KAN gøre en kort periode dyrere", () => {
    it("gennemgangens tilfælde som 'Hvad er tanken værd?': ingen falsk alarm om fortegnet", () => {
        const p = vaerd(1_149_877.73, 1_148_826.78);
        expect(p.knap).toBe("tankens_vaerdi");
        const v = vurder(p);
        expect(v.delta).toBeCloseTo(-1050.95, 2);
        expect(v.begrundelse).not.toMatch(/Fortegnet kan ikke passe/);                 // før: "… Hvad er tanken værd? forventer ≥ 0 …"
        // 1.051 kr. er under væsentlighedsgrænsen (0,1 % af 1.149.878 kr.): det er DEN regel, der binder.
        expect(v.kategori).toBe("kan_ikke_afgoeres");
        expect(v.begrundelse).toMatch(/under væsentlighedsgrænsen/);
    });
    it("samme spørgsmål med en forskel over væsentlighedsgrænsen: sætningen kalder ikke tallet umuligt", () => {
        const v = vurder(vaerd(1_155_000, 1_148_826.78));
        expect(v.begrundelse).not.toMatch(/Fortegnet kan ikke passe/);
        expect(v.kategori).not.toBe("kan_ikke_afgoeres");
        expect(v.saetning).not.toMatch(/kan ikke passe/);                              // før: "Det kan ikke passe ud over solverens tolerance"
        expect(v.saetning).toMatch(/billigere uden tanken/);
        expect(v.saetning).toMatch(/varmetab/);
    });
    it("'Hvor stor skal tanken være?': en tank, der er dyrere end ingen tank, er et resultat — ikke en fejl", () => {
        const p = stoerrelse(1_148_826.78, 1_155_000);
        expect(p.knap).toBe("tankstoerrelse");
        const v = vurder(p);
        expect(v.begrundelse).not.toMatch(/Fortegnet kan ikke passe/);
        expect(v.kategori).toBe("fraraades");
        expect(v.saetning).not.toMatch(/kan ikke passe/);                              // før: "Tanken sparer intet … Det kan ikke passe ud over tolerancen"
        expect(v.saetning).toMatch(/10\.500 m³/);
        expect(v.saetning).toMatch(/dyrere/);
        expect(v.saetning).toMatch(/varmetab/);
    });
    it("to tanke slås fra, og kun den ene kan stå urørt: intet fortegnskrav", () => {
        const v0 = [...tank("tank_lav"), ...tank("tank_hoej", { self_discharge_per_hour: "0" })];
        const p = ordnPar(side("ref", 1_155_000, v0, []), side("uden", 1_148_826.78, v0, [FRA("tank_lav"), FRA("tank_hoej")]));
        expect(p.knap).toBe("tankens_vaerdi");
        expect(vurder(p).begrundelse).not.toMatch(/Fortegnet kan ikke passe/);
    });
});

describe("fortegnet kaldes kun umuligt, når tanken kan stå urørt — og begrundelsen nævner det spørgsmål, der blev stillet", () => {
    const URØRT: [string, Record<string, string>][] = [
        ["uden varmetab", { self_discharge_per_hour: "0" }],
        ["tom ved start", { e_initial_mwh: "0" }],
        ["uden slut-som-start", { cycle_binding: "false" }],
    ];
    for (const [navn, felter] of URØRT) {
        it(`${navn}: 'Hvad er tanken værd?' kan ikke blive billigere uden tanken`, () => {
            const v = vurder(vaerd(1_155_000, 1_148_826.78, felter));
            expect(v.kategori).toBe("kan_ikke_afgoeres");
            expect(v.begrundelse).toMatch(/^Fortegnet kan ikke passe: Hvad er tanken værd\? forventer ≥ 0/);
            expect(v.begrundelse).toMatch(/stå urørt/);
            expect(v.begrundelse).not.toMatch(/Hvor stor skal tanken være/);
        });
        it(`${navn}: 'Hvor stor skal tanken være?' kan ikke blive dyrere end ingen tank`, () => {
            const v = vurder(stoerrelse(1_148_826.78, 1_155_000, felter));
            expect(v.kategori).toBe("kan_ikke_afgoeres");
            expect(v.begrundelse).toMatch(/^Fortegnet kan ikke passe: Hvor stor skal tanken være\? forventer ≤ 0/);
            expect(v.begrundelse).toMatch(/stå urørt/);
            expect(v.begrundelse).not.toMatch(/Hvad er tanken værd/);                  // gennemgangen: det forkerte spørgsmål i begrundelsen
        });
    }
    it("den rigtige retning er stadig et almindeligt resultat (kontrol)", () => {
        expect(vurder(vaerd(1_148_826.78, 1_155_000)).saetning).toMatch(/Tanken sparer/);
        expect(vurder(stoerrelse(1_155_000, 1_148_826.78)).saetning).toMatch(/En tank på 10\.500 m³ sparer/);
    });
});

// Codex-review af runde 16 (P2): `cycle_binding: false` alene blev taget som bevis. Men tankens indhold skal også
// blive inden for [0, e_max] i hvert interval (src/model.py:224-228), og uden ladning og afladning er det
// e_initial × (1 − tab)^(t+1) (:255-271). Er tabet over 1, bliver det negativt allerede i første interval: tanken SKAL
// lades. Er det under 0, vokser indholdet og kan sprænge e_max. Tabsandelen har ingen grænser i appens validering.
// Målt med run_case.py ved 939228a og df-data 106b9fc (billund_idag 1.–2. januar 2023, uden balancering;
// tank_eksisterende med self_discharge_per_hour 1,5, e_initial_mwh 20, cycle_binding false, p_max_discharge_mw 0):
//   uden tanken 150.675,81 kr.   med tanken 152.168,85 kr.   (+1.493,04; solverens gab ca. 51 kr. pr. kørsel)
// De tre første tests fejlede før rettelsen.
describe("uden slutbinding kan tanken kun stå urørt, når indholdet bliver inden for [0, e_max]", () => {
    const s = (felter: Record<string, string>) => side("x", 1, tank("t", { cycle_binding: "false", ...felter }), []);
    it("Codex' tilfælde: tab 1,5 pr. time og 20 MWh ved start giver −10 MWh urørt — ikke bevist", () => {
        expect(tankKanStaaUroert(s({ self_discharge_per_hour: "1.5", e_initial_mwh: "20" }), "t")).toBe(false);   // før: true
    });
    it("… og 'Hvad er tanken værd?' kalder ikke de målte tal umulige", () => {
        const v = vurder(vaerd(152_168.85, 150_675.81, { cycle_binding: "false", self_discharge_per_hour: "1.5", e_initial_mwh: "20" }));
        expect(v.delta).toBeCloseTo(-1493.04, 2);
        expect(v.begrundelse).not.toMatch(/Fortegnet kan ikke passe/);                 // før: "Fortegnet kan ikke passe: Hvad er tanken værd? …"
    });
    it("tab uden for [0, 1], eller et tab der ikke er et tal, beviser intet", () => {
        for (const tab of ["1.0001", "2", "-0.01", "null", "\"0.0005\"", ""]) expect(tankKanStaaUroert(s({ self_discharge_per_hour: tab }), "t"), tab).toBe(false);
    });
    it("tab i [0, 1]: indholdet falder mod nul og bliver i [0, e_initial] — tanken kan stå urørt", () => {
        for (const tab of ["0", "0.0005", "0.5", "1", "1.0"]) expect(tankKanStaaUroert(s({ self_discharge_per_hour: tab }), "t"), tab).toBe(true);
    });
    it("en tom tank står stille uanset tabet, og en tank uden tab uanset slutbindingen", () => {
        expect(tankKanStaaUroert(s({ self_discharge_per_hour: "1.5", e_initial_mwh: "0" }), "t")).toBe(true);
        expect(tankKanStaaUroert(side("x", 1, tank("t", { self_discharge_per_hour: "0" }), []), "t")).toBe(true);
    });
});

// Codex-review af runde 16 (P2): sætningen sagde "end ingen tank", men spørgsmålets reference slår kun DEN VALGTE
// tank fra (viden/knapper.json › tankstoerrelse › reference); værkets øvrige tanke er stadig med i begge kørsler
// (src/model.py:140). Målt med run_case.py ved 939228a (Andeby 5.–7. januar 2026, tank_lav 10.500 m³ med 0,2 % tab
// pr. time; begge løst til gab 0): referencen uden tank_lav — med tank_hoej i drift — 1.148.826,78 kr., scenariet
// 1.150.643,06 kr. (+1.816,28). De tre første tests fejlede før rettelsen ("… dyrere i perioden end ingen tank").
describe("'Hvor stor skal tanken være?' siger, hvad referencen er", () => {
    const LAV = { self_discharge_per_hour: "0.002" };
    const par = (vaerk: InputRække[], udenTank: number, medTank: number) =>
        ordnPar(side("uden", udenTank, vaerk, [FRA("tank_lav")]), side("stor", medTank, vaerk, [ind("aendring", "storage.tank_lav.volume_m3", "10500")]));
    const toTanke = [...tank("tank_lav", LAV), ...tank("tank_hoej", { volume_m3: "3000" })];
    it("Codex' tilfælde: to tanke — referencen er uden tank_lav, og tank_hoej er stadig med", () => {
        const v = vurder(par(toTanke, 1_148_826.78, 1_150_643.06));
        expect(v.delta).toBeCloseTo(1816.28, 2);
        expect(v.kategori).toBe("fraraades");
        expect(v.saetning).not.toMatch(/ingen tank/);                                  // før: "… ca. 1.800 kr. dyrere i perioden end ingen tank"
        expect(v.saetning).toMatch(/dyrere i perioden end referencen uden tank_lav \(tank_hoej er stadig med\)/);
    });
    it("også når tanken sparer: besparelsen er mod referencen uden den valgte tank", () => {
        const s = vurder(par(toTanke, 1_155_000, 1_148_826.78)).saetning;
        expect(s).not.toMatch(/ingen tank/);                                           // før: "sparer … mod ingen tank"
        expect(s).toMatch(/En tank på 10\.500 m³ sparer .* i perioden mod referencen uden tank_lav \(tank_hoej er stadig med\)/);
    });
    it("tre tanke: de to øvrige nævnes; en tank, der er slået fra i værket, tæller ikke med", () => {
        const tre = [...toTanke, ...tank("tank_ekstra"), ...tank("tank_slukket", { enabled: "false" })];
        const s = vurder(par(tre, 1_148_826.78, 1_150_643.06)).saetning;
        expect(s).toMatch(/end referencen uden tank_lav \(tank_ekstra og tank_hoej er stadig med\)/);
        expect(s).not.toMatch(/tank_slukket/);
    });
    it("værkets eneste tank: referencen er uden tanken, og intet andet er med", () => {
        const s = vurder(par(tank("tank_lav", LAV), 1_148_826.78, 1_150_643.06)).saetning;
        expect(s).toMatch(/end referencen uden tank_lav:/);
        expect(s).not.toMatch(/stadig med|ingen tank/);
    });
    it("begrundelsen for et umuligt fortegn siger også, hvad der sammenlignes med", () => {
        const v = vurder(par([...tank("tank_lav", { self_discharge_per_hour: "0" }), ...tank("tank_hoej")], 1_148_826.78, 1_155_000));
        expect(v.begrundelse).toMatch(/^Fortegnet kan ikke passe: Hvor stor skal tanken være\? forventer ≤ 0 mod referencen uden den valgte tank/);
        expect(v.begrundelse).not.toMatch(/ingen tank/);
    });
});

describe("tankKanStaaUroert: læst af det frosne input, og kun 'ja', når det er bevist", () => {
    const s = (felter: Record<string, string>) => side("x", 1, tank("t", felter), []);
    it("modellens tre tilfælde", () => {
        expect(tankKanStaaUroert(s({}), "t")).toBe(false);
        expect(tankKanStaaUroert(s({ self_discharge_per_hour: "0" }), "t")).toBe(true);
        expect(tankKanStaaUroert(s({ self_discharge_per_hour: "0.0" }), "t")).toBe(true);
        expect(tankKanStaaUroert(s({ e_initial_mwh: "0" }), "t")).toBe(true);
        expect(tankKanStaaUroert(s({ cycle_binding: "false" }), "t")).toBe(true);
    });
    it("cycle_binding mangler: modellens standard er true (src/config.py:565), så tanken er bundet", () => {
        expect(tankKanStaaUroert(s({ cycle_binding: "" }), "t")).toBe(false);
    });
    it("et felt, der mangler eller ikke er et tal, beviser intet", () => {
        expect(tankKanStaaUroert(s({ self_discharge_per_hour: "", e_initial_mwh: "" }), "t")).toBe(false);
        expect(tankKanStaaUroert(s({ self_discharge_per_hour: "null" }), "t")).toBe(false);
        expect(tankKanStaaUroert(s({ e_initial_mwh: "\"0\"" }), "t")).toBe(false);
        expect(tankKanStaaUroert(s({}), "findes_ikke")).toBe(false);
    });
});
