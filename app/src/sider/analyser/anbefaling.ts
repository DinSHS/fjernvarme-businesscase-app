//-----------------------------------------------------------------------
// Anbefaling og historie for et reference/scenarie-par (brief 15, A og A2).
//
// Reglerne er fv-eksperts viden/anbefalingsregler.json (teksterne genereres ind
// i anbefaling.data.ts); her står de som kode: hvilken knap parret er, den
// 9-trins beslutningsrækkefølge, forbeholdene og de 2–3 sætninger, der
// fortæller scenariet. Rene funktioner — testet i anbefaling.spec.ts.
//
// Roller: "scenariet" er den kørsel, der BÆRER ændringen ift. værket; den
// anden er referencen. Sammenligner brugeren omvendt (a = scenariet), byttes
// rollerne her, så anbefalingen altid handler om "gennemfør ændringen?".
//-----------------------------------------------------------------------

import { effektivtInput, KOERSEL_PRAEFIKS, type InputRække } from "@/lib/data/afflad";
import { tal } from "@/lib/format";
import { GRAENSER } from "../../../rayfin/data/fjv.constants";
import {
    frosneDataNøgle, absolutGab, co2Opgoerelse, feltInfo, inputDiff, kendtDelta, METADATA_FLAG, MODELLENS_TIDSGRAENSE_S, modtaget, sammeVaerdi, produktionsvarians, sammenlignelighed, sammenlignelighedStatus, spor,
    tidsgraenseForslag, toleranceKr, visJson,
    type InputForskel, type Koersel, type Profil, type Samlet, type TidsgraenseForslag,
} from "./beregn";
import { AARSTAL, FORBEHOLD_REGLER, INVESTERING, KATEGORIER, KNAPPER, T0_DEFEKTE_MODEL_COMMITS, TRIN, TRIN5, VISNINGSNAVNE } from "./anbefaling.data";
import { dec, periodeTekst } from "./fmt";
import { aendringsResume } from "./kandidater";

export interface Side {
    k: Koersel;
    navn: string;
    vaerkNavn: string;
    /** Fuldt frosset input (værkets blade + kørslens egne rækker). */
    input: readonly InputRække[];
    samlet: Samlet;
    profil: Profil;
    /** Navne på de tidsserier, kørslen har frosset (brief 18) — kun til tekst; identiteten er id + sha256. */
    tidsserienavne?: ReadonlyMap<string, string>;
}

export type Kategori = "anbefalet" | "fraraades" | "kan_ikke_afgoeres" | "undersoeg_naermere" | "foelsomhed";

// ================================================================= afrunding (historie.afrunding)

/**
 * < 10.000: nærmeste 100 kr.; < 1 mio.: nærmeste 1.000 kr.; ≥ 1 mio.: én decimal og "mio. kr.". Uden fortegn.
 * Codex K9 F4: er det afrundede beløb ikke beløbet i hele kroner, står "ca." foran ("ca. 200 kr." for 170,18 kr.), så
 * fortællingen ikke ser uenig ud med overskriftens præcise "170 kr."; et beløb, der afrundes til 0, er "under 100 kr.".
 * `ca = false` til nultjekket (`krNul`).
 */
export function krRund(v: number, ca = true): string {
    const a = Math.abs(v);
    const r = a >= 1_000_000 ? Math.round(a / 100_000) * 100_000 : a >= 10_000 ? Math.round(a / 1000) * 1000 : Math.round(a / 100) * 100;
    const tekst = a >= 1_000_000 ? `${dec(a / 1_000_000, 1)} mio. kr.` : `${tal(r)} kr.`;
    if (!ca || r === Math.round(a)) return tekst;
    return r === 0 ? "under 100 kr." : `ca. ${tekst}`;
}

/** Bliver beløbet 0 kr. efter kr.-reglen? */
export const krNul = (v: number) => krRund(v, false) === "0 kr.";

/** Beløbet til en skabelon, der selv skriver "kr." efter pladsholderen ("{delta} kr. dyrere"). */
const krUdenEnhed = (v: number) => krRund(v).replace(/ kr\.$/, "");

/** < 100 MWh: hele MWh; < 1.000 MWh: nærmeste 10 MWh; ≥ 1.000 MWh: GWh med én decimal. Uden fortegn. */
export function energiRund(mwh: number): string {
    const a = Math.abs(mwh);
    if (a >= 1000) return `${dec(a / 1000, 1)} GWh`;
    if (a >= 100) return `${tal(Math.round(a / 10) * 10)} MWh`;
    return `${tal(a)} MWh`;
}

/** Én decimal under 10 %, ellers hele procent. Uden fortegn. */
export function procentRund(p: number): string {
    const a = Math.abs(p);
    return a < 10 ? `${dec(a, 1)} %` : `${tal(a)} %`;
}

const stort = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lille = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);
function liste(xs: readonly string[]): string {
    if (xs.length <= 1) return xs[0] ?? "";
    return `${xs.slice(0, -1).join(", ")} og ${xs[xs.length - 1]}`;
}
function udfyld(t: string, v: Record<string, string | number>): string {
    return t.replace(/\{([^}]+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
}
const json = (j: string | undefined): unknown => { if (j === undefined) return undefined; try { return JSON.parse(j); } catch { return j; } };

// ================================================================= hvilken knap er parret?

/** Enhedstypens bestemte form ("varmepumpen") og ubestemte ("varmepumpe"). */
const TYPENAVN: Record<string, [string, string]> = {
    heat_pump: ["varmepumpen", "varmepumpe"], electric_boiler: ["elkedlen", "elkedel"], biomass_boiler: ["biomassekedlen", "biomassekedel"],
    gas_boiler: ["gaskedlen", "gaskedel"], gas_engine_chp: ["gasmotoren", "gasmotor"], solar_thermal: ["solvarmen", "solvarme"],
    waste_heat: ["overskudsvarmen", "overskudsvarme"],
    oil_boiler: ["oliekedlen", "oliekedel"],          // ny enhedstype ved modelrepoets 939228a (oliekedel.spec.ts)
};

const BRÆNDSLER = /^prices\.(natural_gas|fuel_oil|straw|flis|wood_pellets|waste_heat)\.value$/;
const ELAFGIFT = "electricity.electricity_tax", ELAFGIFT_NET = "electricity.tariff_consumption.fixed_components.elafgift_net";

/**
 * Matcher et ORDNET par (reference → scenarie) mod knappernes skabeloner
 * (knapper.json → reference/scenarie), inklusive ledsagefelter (Codex K4-F3):
 * elafgiftens dokumentationspost `elafgift_net` er samme ændring som
 * `electricity_tax`, og "ingen tank" er tankstørrelsesknappens reference.
 * Uvedkommende ekstra ændringer giver null. Én pris ad gangen: to
 * brændselspriser er ikke en isoleret følsomhed (K4-F4).
 */
export function matchSkabelon(diff: readonly InputForskel[]): string | null {
    if (diff.length === 0) return null;
    const stier = diff.map((d) => d.sti);
    const kun = (ok: (s: string) => boolean) => stier.every(ok);
    const én = (sti: string | RegExp) => diff.length === 1 && (typeof sti === "string" ? stier[0] === sti : sti.test(stier[0]));
    const P = KOERSEL_PRAEFIKS;
    const bal = diff.find((d) => d.sti === `${P}med_balancering`);
    if (bal) return kun((s) => s === `${P}med_balancering` || s === `${P}balancing_method`) && json(bal.a) !== true && json(bal.b) === true ? "balancemarkedets_vaerdi" : null;
    if (én(`${P}balancing_method`)) return "indtaegtsmetode";
    // Målt varmelast i begge understøttede former (Codex K5-F8): repoets fil (`heat_csv`) og en frosset tidsserie
    // (`tidsserie.varmelast`) — fra syntesen, mellem to tidsserier eller mellem fil og tidsserie.
    if (kun((s) => s === `${P}heat_csv` || s === `${P}tidsserie.varmelast`)) return "maalt_varmelast";
    if (én(`${P}ekstra_flag`)) return "nettabsmodel";
    const lager = /^storage\.([^.]+)\.(enabled|volume_m3)$/;
    if (kun((s) => lager.test(s))) {
        const objekter = new Set(stier.map((s) => lager.exec(s)![1]));
        const vol = diff.filter((d) => d.sti.endsWith(".volume_m3")), en = diff.filter((d) => d.sti.endsWith(".enabled"));
        if (vol.length === 0 && en.every((d) => json(d.a) !== false && json(d.b) === false)) return "tankens_vaerdi";
        if (vol.length === 1 && objekter.size === 1 && en.every((d) => json(d.a) === false && json(d.b) !== false)) return "tankstoerrelse";
        return null;
    }
    if (én(/^units\.[^.]+\.enabled$/)) { const b = json(diff[0].b); return b === true ? "ny_enhed" : b === false ? "enhedens_vaerdi" : null; }
    if (én("prices.co2_eua.value")) return "co2_pris";
    if (én(BRÆNDSLER)) return "braendselspris";
    if (stier.includes(ELAFGIFT) && kun((s) => s === ELAFGIFT || s === ELAFGIFT_NET)) {
        const t = diff.find((d) => d.sti === ELAFGIFT)!, net = diff.find((d) => d.sti === ELAFGIFT_NET);
        return !net || sammeVaerdi(net.b, t.b) ? "elafgift" : null;
    }
    if (én("balancing.ancillary_caps.total_mw")) return "praekvalifikation";
    if (kun((s) => s === "balancing.activation.foresight" || s === "balancing.activation.settle")) return "budstrategi_viden";
    const gate = diff.find((d) => d.sti === "balancing.reservation_gate.enabled");
    if (gate && json(gate.b) === true && kun((s) => s === "balancing.reservation_gate.enabled" || s === "balancing.activation.foresight" || s === "balancing.activation.settle")) return "beregnet_budpris";
    if (én("balancing.robust_reservation")) return "robust_reservation";
    if (én("data.dmi_area")) return "klimaomraade";
    return null;
}

/** Felter §6b allerede afgør (periode, gab) og frosne pins hører ikke til "hvad er ændret". */
function relevant(d: InputForskel): boolean {
    return !METADATA_FLAG.has(d.sti) && !d.sti.startsWith("solver.")
        && d.sti !== `${KOERSEL_PRAEFIKS}start` && d.sti !== `${KOERSEL_PRAEFIKS}slut`;
}

/** Bærer kørslen ændringen på stien (har den selv en række for den / har balancemarkedet slået til)? */
function bærer(s: Side, sti: string): boolean {
    const r = s.input.find((x) => x.kilde !== "vaerk" && x.sti === sti);
    if (!r) return false;
    if (sti === `${KOERSEL_PRAEFIKS}med_balancering`) return r.vaerdi_json === "true";
    return true;
}

/** Rækkefølgen af et pars to kørsler: "ab" = a er referencen og b scenariet; "ba" = omvendt. */
export type Retning = "ab" | "ba";

export interface Par {
    ref: Side;
    scen: Side;
    /** Rollerne er byttet ift. brugerens a/b. */
    byttet: boolean;
    /**
     * Hvad der fastlagde rollerne: `par` = parrelationen (scenariets reference under Scenarier), `aendring` = netop én
     * af kørslerne bærer ændringen, `valg` = ingen af delene, så rækkefølgen er brugerens (og kan byttes).
     */
    grund: "par" | "aendring" | "valg";
    /**
     * Den FAGLIGE forskel mellem de to kørsler (tredje rettelsesrunde, P2-5): input-diffet uden de rækker, der kun er
     * teknisk forskellige — to tidsserier med hver sit id og samme sha256 er samme varmelast. Den tekniske visning
     * (alle rækker, også id'erne) er `beregn.ts › inputDiff`.
     */
    diff: InputForskel[];
    /** Hvordan den effektive varmelast ændres fra reference til scenarie (`varmelastskift`); null = samme varmelast. */
    varmelast?: Varmelastskift | null;
    knap: string | null;
    /** Flere ændringer, der ikke tilsammen er én knaps skabelon (trin 2). */
    flere: boolean;
    /** Én ændring, der ikke svarer til nogen knap — ingen regel, ingen anbefaling (K4-F4). */
    ukendt: boolean;
}

/**
 * Ordner et par. Δ = scenarie − reference. Rollerne fastlægges i denne orden (kodegennemgangen af runde 15, fund 5):
 *
 *  1. `relation`: PARRELATIONEN — scenariet er oprettet med den anden som sin reference (Scenarie.reference_scenarie_id;
 *     data.ts › parRelation). Det er brugerens eget valg af reference og går forud for alt andet.
 *  2. Den ENTYDIGT ændrede kørsel: bærer netop én af kørslerne hele forskellen, er den scenariet.
 *  3. Ellers (begge bærer en ændring, eller ingen gør) er rækkefølgen brugerens: a er referencen.
 *
 * Knappens skabelon genkendes DEREFTER, og kun i den valgte retning. Før byttede en skabelon, der kun passede i den
 * modsatte retning, rollerne: i et værk med tanken slået fra blev scenariet "slå tanken til" læst som "Hvad er tanken
 * værd?" vendt om — kørslen med ændringen blev reference, og ΔRef fik modsat fortegn af parrets valgte reference.
 * Kan skabelonen ikke genkendes, er `knap` null (ingen regel, ingen anbefaling), og par og fortegn står ved magt.
 */
export function ordnPar(a: Side, b: Side, relation: Retning | null = null): Par {
    // P2-5: er den effektive varmelast den samme (samme sha256 under to id'er; udtrykkelig syntese over for en ældre
    // kørsel uden række), er varmelastens rækker ikke en faglig forskel. Før blev de fortalt som et skift og matchet
    // som knappen *Målt varmelast*.
    const sammeLast = varmelastskift(a, b) === null;
    const fagligt = (d: InputForskel[]) => (sammeLast ? d.filter((x) => x.sti !== HEAT_CSV_STI && x.sti !== VARMELASTSERIE_STI) : d);
    const ab = fagligt(inputDiff(a.input, b.input).filter(relevant)), ba = fagligt(inputDiff(b.input, a.input).filter(relevant));
    const kunA = ab.length > 0 && ab.every((d) => bærer(a, d.sti) && !bærer(b, d.sti));
    const kunB = ab.length > 0 && ab.every((d) => bærer(b, d.sti) && !bærer(a, d.sti));
    const grund: Par["grund"] = relation ? "par" : kunA || kunB ? "aendring" : "valg";
    const byttet = relation ? relation === "ba" : kunA;
    const [ref, scen] = byttet ? [b, a] : [a, b];
    const diff = byttet ? ba : ab;
    const knap = matchSkabelon(diff);
    return { ref, scen, byttet, grund, diff, varmelast: varmelastskift(ref, scen), knap, flere: knap === null && diff.length > 1, ukendt: knap === null && diff.length === 1 };
}

// ================================================================= vurdering

/** Næste skridt, der kun giver mening for et par UDEN balancemarked (viden/knapper.json › anbefaling_om). */
const MED_BALANCE_SKRIDT = /^Kør parret igen med balancemarkedet slået til/;
/** Næste skridt om investeringens annuitet — og stedet i appen, hvor formlen står (METODE §6a, *Investeringer*). */
export const ANNUITET_SKRIDT = /^Beregn annuiteten/;
export const ANNUITET_HREF = "#/dokumentation/appens_metode%236a-fra-differens-til-anbefaling";

export interface Forbehold { id: string; virkning: string; tekst: string }

export interface Vurdering {
    kategori: Kategori;
    maerke: string;
    tone: "ok" | "fejl" | "neutral" | "advarsel";
    /** Én sætning regnet af data (knappens formulering). */
    saetning: string;
    begrundelse: string;
    forbehold: Forbehold[];
    noter: Forbehold[];
    naesteSkridt: string[];
    /** Investeringsforbeholdet for knapper, der er investeringer. */
    investering: string | null;
    /**
     * Årets beløb i kr. — KUN når perioden selv er mindst 365 døgn, og så er det periodens Δ uændret. Ellers null:
     * appen skalerer ikke en kortere periode til et år (runde 15, fund 3.1).
     */
    aarligt: number | null;
    delta: number | null;
    tolerance: number | null;
    vaesentlighed: number | null;
    /** |Δ| / T rundet ned; null hvis T er 0 eller ukendt. */
    n: number | null;
    doegn: number | null;
    knap: string | null;
    /**
     * Er de to kørsler færdige og direkte sammenlignelige (trin 1)? Kun da er `delta` scenariets virkning. Er de ikke
     * det, må hverken sætningen eller historien sige "billigere"/"dyrere" (runde 15, mail 1).
     */
    sammenlignelig: boolean;
    /**
     * Forslaget om en længere tidsgrænse (testrapportens afsnit 2a): en af kørslerne stoppede på tidsgrænsen, og
     * usikkerheden er en væsentlig del af Δ. Teksten står også først i `naesteSkridt`. `scenarieIder`: hvor grænsen sættes.
     */
    tidsgraense: (TidsgraenseForslag & { scenarieIder: string[] }) | null;
}

const DØGN = 86_400_000;
/**
 * Fra denne længde er periodens tal et årstal (runde 15, fund 3.1 fra den uafhængige test 18. november 2026). Før
 * blev Δ × 365 / døgn vist for alle perioder på 7–364 døgn: 12 januardøgn i Andeby (tankværdi 23.516 kr.) blev til
 * "ca. 715.000 kr." om året, og Billund Spor B's 121 forårsdøgn (ca. 2,18 mio. kr.) til ca. 6,6 mio. kr. En sæson
 * kan ikke ganges op — tanken tjener på elprisens udsving, og varmebehov og priser er anderledes resten af året.
 * Appen opfinder derfor intet årstal: under 365 døgn vises kun periodens beløb.
 */
export const HELAAR_DOEGN = AARSTAL.helaar_doegn;
/** Periodens længde i døgn fra den præcise periode (inkl. sidste interval). */
export function doegn(p: Profil): number | null {
    if (!p.periode_fra || !p.periode_til) return null;
    const min = p.oploesning === "15min" ? 15 : 60;
    return Math.round(((Date.parse(p.periode_til) - Date.parse(p.periode_fra)) / DØGN + min / 1440) * 100) / 100;
}

function sæson(p: Profil): string | null {
    if (!p.periode_fra || !p.periode_til) return null;
    const fra = new Date(p.periode_fra), til = new Date(p.periode_til);
    const mdr: number[] = [];
    for (let d = new Date(Date.UTC(fra.getUTCFullYear(), fra.getUTCMonth(), 1)); d <= til; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) mdr.push(d.getUTCMonth() + 1);
    if (mdr.length > 6) return null;
    if (mdr.every((m) => m >= 10 || m <= 3)) return "vinteren (oktober–marts)";
    if (mdr.every((m) => m >= 4 && m <= 9)) return "sommeren (april–september)";
    return null;
}

function blad(s: Pick<Side, "input">, sti: string): unknown {
    const e = effektivtInput(s.input);
    const r = e.blade.get(sti);
    if (r) return json(r.vaerdi_json);
    if (sti.startsWith(KOERSEL_PRAEFIKS)) return json(e.flag.get(sti.slice(KOERSEL_PRAEFIKS.length)));
    return undefined;
}

const harBalance = (s: Side) => s.samlet.balance !== null;
const gabTekstKort = (k: Koersel) => `${k.oensket_rel_gap != null ? `${dec(k.oensket_rel_gap * 100, 3)} %` : "?"} / ${k.oensket_abs_gap != null ? `${tal(k.oensket_abs_gap)} kr.` : "?"}`;

/**
 * Kan lageret stå URØRT hele perioden i modellen — ingen ladning, ingen afladning? Kun da er løsningen uden tanken
 * også en gyldig løsning med tanken, og kun da kan tanken ikke gøre driften dyrere (runde 16, punkt 1).
 *
 * Modellen ved 939228a binder to ting: indholdet er mellem 0 og e_max i HVERT interval (src/model.py:224-228; ingen
 * anden nedre grænse), og med cycle_binding skal sidste interval være e_initial_mwh (:276-282). Uden ladning og
 * afladning er indholdet e_initial × (1 − tab)^(t+1) (:255-271). Urørt er derfor lovligt i præcis tre tilfælde:
 *   · tanken er tom ved start (indholdet er 0 hele vejen, uanset tabet);
 *   · tabet er 0 (indholdet står stille på e_initial, som også er slutkravet);
 *   · der er ingen slutbinding, OG tabet er en andel i [0, 1] (indholdet falder mod nul og bliver i [0, e_initial]).
 * Med slutbinding, tab og startindhold skal tabet lades ind igen. Og UDEN slutbinding er et tab uden for [0, 1] ikke
 * bevist lovligt (Codex-review af runde 16): over 1 bliver indholdet negativt allerede i første interval, så tanken
 * SKAL lades; under 0 vokser det og kan sprænge e_max. Tabsandelen har ingen grænser i appens validering.
 *
 * Målt med run_case.py uændret (Andeby 5.–7. januar 2026, tank_lav 0,05 %/h, 122 MWh ved start, cycle_binding; alle
 * løst til gab 0): uden tank_lav 1.148.826,78 kr., med 1.149.877,73 kr. (+1.050,95 — UX-gennemgangen 18. november
 * 2026 kaldte det "fortegnet kan ikke passe"); uden cyklusbinding 1.045.158,56, uden tab 1.148.733,07, tom ved start
 * 1.148.826,78. Og billund_idag 1.–2. januar 2023 med tab 1,5 pr. time, 20 MWh ved start, uden slutbinding og
 * uden afladeeffekt: 152.168,85 kr. med tanken mod 150.675,81 kr. uden (+1.493,04) — før kaldt umuligt, fordi
 * `cycle_binding: false` alene blev taget som bevis. Reglen står i viden/anbefalingsregler.json ›
 * fortegn.tank_kan_staa_uroert.
 *
 * Læst af det frosne input, og kun `true`, når det er BEVIST: et felt, der mangler eller ikke er et tal, beviser
 * intet. Mangler cycle_binding, er modellens standard true (src/config.py:565). Et startindhold over kapaciteten
 * sætter modellen til halvfuld (src/config.py:580-594), aldrig til nul, så 0 er det eneste "tom".
 */
export function tankKanStaaUroert(s: Pick<Side, "input">, lager: string): boolean {
    const felt = (navn: string) => blad(s, `storage.${lager}.${navn}`);
    const tab = felt("self_discharge_per_hour");
    if (felt("e_initial_mwh") === 0 || tab === 0) return true;
    return felt("cycle_binding") === false && typeof tab === "number" && tab >= 0 && tab <= 1;
}

/** Gælder tankknappens fortegnskrav for parret? Kun når HVER tank, parret slår til eller fra, kan stå urørt. */
function tankeKanStaaUroert(p: Par): boolean {
    const lagre = p.diff.map((d) => /^storage\.([^.]+)\.enabled$/.exec(d.sti)?.[1]).filter((x): x is string => !!x);
    // Tankens øvrige felter er ens i de to kørsler (ellers var parret ikke genkendt som knappen); læs den med tanken.
    const med = p.knap === "tankens_vaerdi" ? p.ref : p.scen;
    return lagre.length > 0 && lagre.every((l) => tankKanStaaUroert(med, l));
}

/**
 * Er det BEVIST, at scenariets kapacitetsprisgate ikke er i mode `driven`? (Runde 17, del I, I4; TRO-6.) Regelfilen
 * (knapper.json › balancemarkedets_vaerdi › anbefaling.forventet_fortegn, efter modelrepoets doc/BUDSTRATEGI.md:56): med en
 * driven-gate tvinger en fast blok buddet ind, når gaten er åben, og det kan koste — intet fortegnskrav. Leads afgørelse:
 * kan modet ikke aflæses af kørslen, stilles intet krav. Bevist er derfor kun: gaten slået fra, eller slået til i et
 * andet, aflæst mode. Før var kravet ubetinget ("≤0").
 */
function gateIkkeDriven(s: Side): boolean {
    const til = blad(s, "balancing.reservation_gate.enabled"), mode = blad(s, "balancing.reservation_gate.mode");
    // Del J, J6 (Codex 5, P3.1): kun pinnens gyldige modes (bound, driven) er aflæst. `bound` er altid en øvre grænse
    // (modelrepoets src/config.py:326-327, :1047-1048), så et aflæst bound beviser det — også uden `enabled`. En ukendt
    // tekst er ikke aflæst.
    return til === false || mode === "bound";
}

/** Forventet fortegn for knappens Δ (scenarie − reference); null = intet krav. */
function forventetFortegn(p: Par): "≥0" | "≤0" | null {
    switch (p.knap) {
        // Tankknapperne har kun et krav, når tanken kan stå urørt (knapper.json › anbefaling.fortegn_betingelse). Før
        // runde 16: "≥0" ubetinget for tankens_vaerdi — og intet tjek for tankstoerrelse, selv om regelfilen havde et.
        case "tankens_vaerdi": return tankeKanStaaUroert(p) ? "≥0" : null;
        case "tankstoerrelse": return tankeKanStaaUroert(p) ? "≤0" : null;
        case "enhedens_vaerdi": return "≥0";
        case "balancemarkedets_vaerdi": return gateIkkeDriven(p.scen) ? "≤0" : null;
        case "ny_enhed": case "praekvalifikation": case "robust_reservation": return "≤0";
        case "braendselspris": case "co2_pris": case "elafgift": {
            const d = p.diff[0];
            const a = Number(json(d?.a)), b = Number(json(d?.b));
            return Number.isFinite(a) && Number.isFinite(b) ? (b >= a ? "≥0" : "≤0") : null;
        }
        default: return null;
    }
}

/** Forbehold og noter for parret (anbefalingsregler.json → forbehold). */
export function forbehold(p: Par, bekraeft: ReadonlySet<string>): Forbehold[] {
    const ud: Forbehold[] = [];
    const tilføj = (id: string, v: Record<string, string | number> = {}) => {
        const r = FORBEHOLD_REGLER[id];
        if (r) ud.push({ id, virkning: r.virkning, tekst: udfyld(r.tekst, v) });
    };
    const d = doegn(p.scen.profil);
    const knap = p.knap ? KNAPPER[p.knap]?.anbefaling as { kraever_helaar?: boolean } | undefined : undefined;
    if (d !== null && d < 14) tilføj("faa_doegn", { doegn: tal(d) });
    if (d !== null && knap?.kraever_helaar && d < 365) tilføj("kort_periode_beslutning", { doegn: tal(d) });
    const s = sæson(p.scen.profil);
    if (s) tilføj("en_saeson", { saeson: s });
    const medBal = [p.ref, p.scen].filter(harBalance);
    if (medBal.some((x) => spor(x.input) === "A")) tilføj("spor_a");
    if (medBal.some((x) => { const f = blad(x, "balancing.activation.foresight"); return f === undefined || f === "realized"; })) tilføj("kender_aktiveringerne");
    const objekter = new Set(p.diff.map((x) => /^(units|storage)\.([^.]+)\.enabled$/.exec(x.sti)).filter((m): m is RegExpExecArray => !!m).map((m) => `${m[1]}.${m[2]}.`));
    const bek = [...bekraeft].filter((sti) => p.diff.some((x) => x.sti === sti) || [...objekter].some((o) => sti.startsWith(o))).sort();
    if (bek.length) tilføj("bekraeft", { antal: bek.length, felter: bek.slice(0, 4).join(", ") + (bek.length > 4 ? " …" : "") });
    const løst = [p.ref.k, p.scen.k].find((k) => (k.oensket_rel_gap ?? 0) > 0.0002 || (k.oensket_abs_gap ?? 0) > 1000);
    if (løst) tilføj("gab_loest", { gab: gabTekstKort(løst) });
    for (const [rolle, x] of [["Referencen", p.ref], ["Scenariet", p.scen]] as const) {
        if ((x.k.solve_status ?? "").toLowerCase() !== "optimal") tilføj("ikke_optimal", { rolle, gab: x.k.opnaaet_gap != null ? `${dec(x.k.opnaaet_gap * 100, 3)} %` : "ukendt" });
    }
    const profil = p.diff.map((x) => /^units\.([^.]+)\./.exec(x.sti)?.[1]).find((u) => u && (() => { const v = blad(p.scen, `units.${u}.production_profile_path`) ?? blad(p.ref, `units.${u}.production_profile_path`); return typeof v === "string" && v !== ""; })());
    if (profil) tilføj("profilbunden", { enhed: profil });
    // Tankens første time var ubundet før modelrettelsen 19/10-2026; kun kørsler regnet ved de versioner bærer forbeholdet.
    const defekt = [p.ref.k, p.scen.k].map((k) => k.model_commit ?? "").find((c) => T0_DEFEKTE_MODEL_COMMITS.includes(c));
    if (defekt && d !== null && d < 90 && p.diff.some((x) => x.sti.startsWith("storage."))) tilføj("t0_lager", { doegn: tal(d), commit: defekt.slice(0, 7) });
    const titel = `${blad(p.ref, "meta.titel") ?? ""} ${blad(p.ref, "meta.description") ?? ""}`;
    if (/fiktiv/i.test(titel)) tilføj("fiktivt_vaerk");
    if (medBal.some((x) => spor(x.input) === "B")) tilføj("spor_b_kalibrering");
    return ud;
}

/** Knappens sætning med pladsholdere udfyldt. */
function knapSaetning(p: Par, delta: number, skaleret: string): string {
    const anb = (p.knap ? KNAPPER[p.knap]?.anbefaling : undefined) as Record<string, unknown> | undefined;
    const abs = krRund(delta);
    const d0 = p.diff[0];
    const unit = d0 ? /^units\.([^.]+)\./.exec(d0.sti)?.[1] : undefined;
    const type = unit ? (blad(p.ref, `units.${unit}.type`) as string | undefined) : undefined;
    const [bestemt, ubestemt] = type && TYPENAVN[type] ? TYPENAVN[type] : ["enheden", "enhed"];
    const a = Number(json(d0?.a)), b = Number(json(d0?.b));
    // {vaerdi} er tankens volumen i scenariet. Før runde 16 blev den læst af diffets FØRSTE række, og diffet er
    // sorteret efter sti: for tankstørrelsesknappen er det `…enabled` (false → true), så sætningen sagde
    // "En tank på 1 m³" (Number(true) = 1). Volumenrækken findes altid, når parret er genkendt som knappen.
    const volRække = p.diff.find((d) => d.sti.endsWith(".volume_m3")) ?? d0;
    const volumen = Number(json(volRække?.b));
    // {reference}: hvad tankstørrelsens differens er målt imod (Codex-review af runde 16). Spørgsmålets reference slår
    // kun DEN VALGTE tank fra (knapper.json › tankstoerrelse › reference); værkets øvrige tanke er med i begge kørsler.
    // Før sagde sætningen "end ingen tank" — også for Andeby, hvor tank_hoej stadig var i drift i referencen.
    const valgtTank = p.diff.map((d) => /^storage\.([^.]+)\.enabled$/.exec(d.sti)?.[1]).find((x): x is string => !!x);
    const oevrigeTanke = valgtTank
        ? [...effektivtInput(p.ref.input).blade.entries()].filter(([s, x]) => /^storage\.[^.]+\.enabled$/.test(s) && x.vaerdi_json === "true")
            .map(([s]) => s.split(".")[1]).filter((n) => n !== valgtTank).sort()
        : [];
    const brændsel = d0 ? /^prices\.([^.]+)\./.exec(d0.sti)?.[1] : undefined;
    // P2-5: knappen *Målt varmelast* ændrer ikke en talværdi; dens {pct} er forskellen i forhold til referencens
    // driftsomkostning. Før stod der en tom parentes: "flytter driftsomkostningen 30.000 kr. () —".
    const refObjektiv = p.ref.k.objektiv_dkk;
    const afReference = typeof refObjektiv === "number" && refObjektiv !== 0 ? procentRund((delta / refObjektiv) * 100) : "";
    const v: Record<string, string> = {
        abs, skaleret,
        enhed: p.knap === "ny_enhed" ? `${ubestemt} ${unit ?? ""}`.trim() : `${bestemt} ${unit ?? ""}`.trim(),
        vaerdi: Number.isFinite(volumen) ? `${tal(volumen)} m³` : "",
        reference: valgtTank ? `referencen uden ${valgtTank}${oevrigeTanke.length ? ` (${liste(oevrigeTanke)} er stadig med)` : ""}` : "referencen",
        brændsel: brændsel ? (VISNINGSNAVNE.braendsel?.[brændsel] ?? brændsel) : "",
        pct: p.knap === "maalt_varmelast" ? afReference : Number.isFinite(a) && Number.isFinite(b) && a !== 0 ? procentRund(((b - a) / a) * 100) : "",
        pr_enhed: Number.isFinite(a) && Number.isFinite(b) && b !== a ? tal(Math.abs(delta / (b - a))) : "",
        a: d0 ? visJson(d0.a) : "", b: d0 ? visJson(d0.b) : "",
    };
    let t: string | undefined;
    if (anb?.type === "beslutning") {
        // Runde 16: har knappen en fortegnsbetingelse, og er den ikke opfyldt (en tank med varmetab, startindhold og
        // slut-som-start), er "den forkerte retning" et resultat — ikke noget, der "ikke kan passe".
        const frit = forventetFortegn(p) === null;
        t = ((delta < 0 ? (frit && anb.hvis_billigere_uden_fortegnskrav) || anb.hvis_billigere
            : (frit && anb.hvis_dyrere_uden_fortegnskrav) || anb.hvis_dyrere) || undefined) as string | undefined;
    }
    else if (anb) t = anb.tekst as string | undefined;
    // P2-5: knappens sætning gælder dens egen retning (syntese → måling). De to andre retninger har hver sin, valgt
    // af SAMME klassifikation, som sætning 1 fortæller varmelasten efter (`varmelastskift`).
    if (p.knap === "maalt_varmelast") {
        const skift = p.varmelast === undefined ? varmelastskift(p.ref, p.scen) : p.varmelast;
        if (skift === "maaling_til_syntese" || skift === "maaling_til_maaling") t = VARMELAST_SAETNING[skift];
    }
    if (!t) t = `Scenariet gør driften {abs} ${delta < 0 ? "billigere" : "dyrere"} i perioden{skaleret}.`;
    if (!v.pct) t = t.replace(" ({pct})", "");
    // Pris- og omkostningsretning hver for sig (Codex K4-F5): skabelonen har "dyrere" fast for begge.
    const omk = delta < 0 ? "billigere" : "dyrere";
    if (Number.isFinite(a) && Number.isFinite(b)) t = t.replace("{pct} dyrere", `{pct} ${b >= a ? "dyrere" : "billigere"}`);
    t = t.replace("{abs} dyrere/billigere", `{abs} ${omk}`).replace("dyrere/billigere", omk).replace("gør driften {abs} dyrere", `gør driften {abs} ${omk}`);
    return stort(udfyld(t, v));
}

/**
 * Neutral hovedsætning (Codex K4-F6): når kategorien er "Kan ikke afgøres" (eller
 * en følsomhed inden for tolerancen), beskrives den målte forskel uden "behold",
 * "gennemfør" eller en påstået besparelse. Nul har ingen retning.
 */
export function neutralSaetning(delta: number, T: number | null, V: number | null): string {
    if (krNul(delta)) return delta === 0
        ? "Scenariet og referencen har samme driftsomkostning i perioden."
        : "Scenariet og referencen har samme driftsomkostning i perioden (forskellen er under 100 kr.).";
    const målt = `Den målte forskel er ${krRund(delta)} ${delta < 0 ? "billigere" : "dyrere"} for scenariet i perioden`;
    // Runde 18 (frontend-review fund 7): sætningen siger, hvilken regel der binder — som begrundelsen (trin5Begrundelse).
    // Før stod "kan ikke skelnes fra nul" for hele trin 5, også når kortet ved siden af viste Δ som "Større end
    // tolerancen" (kortet bruger |Δ| < T, KONTRAKT §6b; anbefalingen 2 × T), og når kun væsentlighedsgrænsen V bandt.
    const a = Math.abs(delta);
    if (T !== null && a <= T) return `${målt}, men den kan ikke skelnes fra nul.`;
    if (T !== null && a <= 2 * T) return `${målt}. Den er større end solverens tolerance, men højst 2 × tolerancen, så den kan ikke skelnes sikkert fra nul.`;
    if (V !== null && a <= V) return `${målt}, men den er under væsentlighedsgrænsen på ${krRund(V)} og for lille til at bære en anbefaling.`;
    return `${målt}; tallet bærer ingen anbefaling. Se begrundelsen.`;
}

/**
 * Trin 5's begrundelse: HVILKEN af de to regler binder (runde 15, fund 3.4 fra den uafhængige test 18. november 2026).
 * Reglerne er uændrede — |Δ| ≤ 2 × T (T = summen af de to kørslers gab) eller |Δ| ≤ V (V = den største af 1.000 kr. og
 * 0,1 % af referencens driftsomkostning; egen antagelse, anbefalingsregler.json) — men før stod de som ét "inden for
 * tolerancen (0 kr.) eller under væsentlighedsgrænsen (1.000 kr.)", ved siden af mærket "over 100 × tolerancen".
 * Tolerancen skrives med `toleranceKr`, så et gab under en krone ikke bliver til "0 kr.".
 */
function trin5Begrundelse(delta: number, T: number, V: number | null): string {
    const indenTolerance = Math.abs(delta) <= 2 * T, underV = V !== null && Math.abs(delta) <= V;
    // Teksterne er regelfilens (viden/anbefalingsregler.json, trin 5 → begrundelse); her vælges kun, hvilken der gælder.
    const v = { delta: krRund(delta), T: toleranceKr(T), V: V === null ? "" : krRund(V) };
    return udfyld(indenTolerance && underV ? TRIN5.begge : indenTolerance ? TRIN5.tolerance : TRIN5.vaesentlighed, v);
}

/**
 * Den 9-trins beslutningsrækkefølge (anbefalingsregler.json). `bekraeft` er de
 * værksstier, der er markeret [BEKRÆFT] (VaerkParameter.bekraeft).
 */
export function vurder(p: Par, bekraeft: ReadonlySet<string> = new Set()): Vurdering {
    const { ref, scen } = p;
    const anb = (p.knap ? KNAPPER[p.knap]?.anbefaling : undefined) as Record<string, unknown> | undefined;
    const type = (anb?.type as string | undefined) ?? "beslutning";
    const fb = forbehold(p, bekraeft);
    // Det afgørende forbehold først: nedgrader_begge (trin 6) før nedgrader (trin 8).
    const nedgrader = [...fb.filter((f) => f.virkning === "nedgrader_begge"), ...fb.filter((f) => f.virkning === "nedgrader")];
    const noter = fb.filter((f) => f.virkning === "note");
    // Runde 16, punkt 2b (UX-gennemgangen 18. november 2026, 3.2): "Kør parret igen med balancemarkedet slået til" blev
    // foreslået for et par, der var regnet med balancemarked. Det frosne flag afgør det — det, der blev bestilt.
    const medBalance = (s: Side) => blad(s, `${KOERSEL_PRAEFIKS}med_balancering`) === true;
    const alleredeMedBalance = medBalance(ref) && medBalance(scen);
    const næste = (((anb?.naeste_skridt as string[] | undefined) ?? []).length ? (anb!.naeste_skridt as string[]) : ["Kør helåret (1. juli 2025 – 30. juni 2026) med samme gab"])
        .filter((s) => !(alleredeMedBalance && MED_BALANCE_SKRIDT.test(s)));
    const d = doegn(scen.profil);
    const delta = ref.k.objektiv_dkk != null && scen.k.objektiv_dkk != null ? scen.k.objektiv_dkk - ref.k.objektiv_dkk : null;
    const ga = absolutGab(ref.k).kr, gb = absolutGab(scen.k).kr;
    const T = ga === null || gb === null ? null : ga + gb;
    const V = ref.k.objektiv_dkk != null ? Math.max(1000, 0.001 * Math.abs(ref.k.objektiv_dkk)) : null;
    const n = delta !== null && T !== null && T > 0 ? Math.floor(Math.abs(delta) / T) : null;
    // Fund 3.1: intet Δ × 365 / døgn. Et årstal findes kun, når perioden selv er et år — og er da periodens tal.
    const aarligt = delta !== null && d !== null && d >= HELAAR_DOEGN ? delta : null;
    // Knappernes pladsholder {skaleret} (knapper.json) udfyldes kun for et helår, og da uden omregning.
    const skaleret = aarligt !== null ? AARSTAL.skaleret_helaar : "";
    const investering = p.knap && INVESTERING.knapper.includes(p.knap) ? INVESTERING.tekst : null;
    const indenTol = delta !== null && T !== null && (Math.abs(delta) <= 2 * T || (V !== null && Math.abs(delta) <= V));
    // Testrapportens afsnit 2a: stoppede en kørsel på tidsgrænsen, og er usikkerheden en væsentlig del af Δ, er første
    // næste skridt en ny kørsel med længere tidsgrænse. Kørslens grænse læses af det frosne input (ellers modellens 600 s).
    const graense = (s: Side) => { const g = blad(s, "solver.time_limit"); return typeof g === "number" && Number.isFinite(g) ? g : MODELLENS_TIDSGRAENSE_S; };
    const tg0 = ref.k.status === "faerdig" && scen.k.status === "faerdig"
        ? tidsgraenseForslag(ref.k, scen.k, { graenser: [graense(ref), graense(scen)], maks: GRAENSER.maksTidsgraenseS }) : null;
    const tg = tg0 ? { ...tg0, scenarieIder: tg0.roller.map((r) => (r === "referencen" ? ref : scen).k.scenarie_id) } : null;
    const svar = (kategori: Kategori, begrundelse: string, saetning?: string, sammenlignelig = true): Vurdering => ({
        kategori, maerke: KATEGORIER[kategori]?.maerke ?? kategori, tone: (KATEGORIER[kategori]?.tone ?? "neutral") as Vurdering["tone"],
        saetning: saetning ?? (delta === null ? "Mindst én af kørslerne har ingen driftsomkostning."
            : kategori === "kan_ikke_afgoeres" || (kategori === "foelsomhed" && indenTol) ? neutralSaetning(delta, T, V)
                : knapSaetning(p, delta, skaleret)),
        begrundelse, forbehold: nedgrader, noter, naesteSkridt: tg && sammenlignelig ? [tg.tekst, ...næste] : næste, investering, aarligt,
        tidsgraense: sammenlignelig ? tg : null,
        delta, tolerance: T, vaesentlighed: V, n, doegn: d, knap: p.knap, sammenlignelig,
    });

    // 1. Ikke færdige eller ikke sammenlignelige. Sætningen nævner da ikke forskellen som "billigere"/"dyrere for
    // scenariet": tallet er to forskellige regnestykker trukket fra hinanden (runde 15, mail 1).
    const af = sammenlignelighed(ref.profil, scen.profil);
    const IKKE = "Kørslerne kan ikke sammenlignes direkte, så forskellen i driftsomkostning er ikke scenariets virkning.";
    if (ref.k.status !== "faerdig" || scen.k.status !== "faerdig") return svar("kan_ikke_afgoeres", "Begge kørsler skal være færdige.", "Mindst én af kørslerne er ikke færdig.", false);
    if (sammenlignelighedStatus(af) !== "ja") {
        const felter = af.filter((x) => x.alvor !== "note").map((x) => lille(x.navn));
        const ukendt = sammenlignelighedStatus(af) === "ukendt";
        // Gennemgangens fund 4: en ukendt dom siger ikke "kan ikke sammenlignes" — kun at det ikke kan afgøres.
        return svar("kan_ikke_afgoeres", ukendt
            ? `Det kan ikke afgøres, om kørslerne er sammenlignelige: ${liste(felter)} kendes ikke for begge.`
            : udfyld(TRIN["1"], { felter: liste(felter) }),
        ukendt ? "Det kan ikke afgøres, om kørslerne kan sammenlignes, så forskellen i driftsomkostning kan ikke læses som scenariets virkning." : IKKE, false);
    }
    if (delta === null) return svar("kan_ikke_afgoeres", "Mindst én af kørslerne har ingen driftsomkostning.");
    // 2. Flere ændringer på én gang (eller ingen)
    if (p.diff.length === 0) return svar("kan_ikke_afgoeres", "De to kørsler har samme frosne input; forskellen er solverstøj.");
    if (p.flere) return svar("kan_ikke_afgoeres", udfyld(TRIN["2"], { antal: p.diff.length }));
    if (p.ukendt) {
        const f0 = feltInfo(p.diff[0].sti);
        return svar("kan_ikke_afgoeres", `Ændringen (${lille(f0.etiket)}${f0.objekt ? ` for ${f0.objekt}` : ""}) svarer ikke til en af knapperne, så appen kan ikke afgøre, om den er et tiltag eller en antagelse, og giver ingen anbefaling.`);
    }
    // 3. Tolerance ukendt
    if (T === null) return svar("kan_ikke_afgoeres", TRIN["3"]);
    // 4. Fortegnet kan ikke passe
    const f = forventetFortegn(p);
    if ((f === "≥0" && delta < -T) || (f === "≤0" && delta > T)) {
        const forklaring = `${KNAPPER[p.knap!]?.spoergsmaal ?? "knappen"} forventer ${(anb?.forventet_fortegn as string) ?? f}, men scenariet er ${krRund(delta)} ${delta < 0 ? "billigere" : "dyrere"}`;
        return svar("kan_ikke_afgoeres", udfyld(TRIN["4"], { forklaring }));
    }
    // Følsomheder og metoder får ingen beslutningskategori (anbefalingsregler.json → ikke_beslutning).
    if (type === "foelsomhed" || type === "metode") {
        const inden = Math.abs(delta) <= 2 * T || (V !== null && Math.abs(delta) <= V);
        return svar("foelsomhed", inden ? trin5Begrundelse(delta, T, V) : "En følsomhed eller et metodevalg, ikke noget værket selv beslutter.");
    }
    // 5. Inden for tolerance eller under væsentlighed
    if (Math.abs(delta) <= 2 * T || (V !== null && Math.abs(delta) <= V)) {
        return svar("kan_ikke_afgoeres", trin5Begrundelse(delta, T, V));
    }
    const nTekst = n === null ? "begge kørsler er løst til optimum" : n > 100 ? "mere end 100" : String(n);
    // 6. Forbehold, der nedgraderer begge retninger
    const begge = nedgrader.filter((x) => x.virkning === "nedgrader_begge");
    if (begge.length) return svar("undersoeg_naermere", begge.map((x) => x.tekst).join(" "));
    // 7. Dyrere
    if (delta > 0) return svar("fraraades", udfyld(TRIN["7"], { delta: krUdenEnhed(delta), n: nTekst }));
    // 8. Billigere med forbehold
    if (nedgrader.length) return svar("undersoeg_naermere", udfyld(TRIN["8"], { delta: krUdenEnhed(delta), forbehold: nedgrader.map((x) => x.tekst).join(" ") }));
    // 9. Anbefalet
    return svar("anbefalet", udfyld(TRIN["9"], { delta: krUdenEnhed(delta), n: nTekst }));
}

// ================================================================= historie (A2)

const HEAT_CSV_STI = `${KOERSEL_PRAEFIKS}heat_csv`;
const VARMELASTSERIE_STI = `${KOERSEL_PRAEFIKS}tidsserie.varmelast`;

/** En sides varmelast, som den er frosset: værkets tidsserie (id + sha256), en af modelrepoets filer — eller syntesen. */
type Varmelastkilde = { art: "serie"; id?: string; sha?: string; navn?: string } | { art: "fil"; fil: string } | { art: "syntese" };

/**
 * Hvordan den EFFEKTIVE varmelast ændres fra reference til scenarie (tredje rettelsesrunde i runde 15, P2-5) — den ene
 * klassifikation, som sætning 1 (`varmelastfrase`), anbefalingens sætning (`knapSaetning`) og skabelonvalget (`ordnPar`)
 * alle læser. `null` = samme varmelast. Faglig lighed afgøres på indholdet: to tidsserier med samme sha256 er samme
 * varmelast, også med hver sit id og navn (arbejderen henter filen på dens hash); id'et er kun teknisk. En frossen
 * `"syntetisk"` og en udeladt række er begge syntesen; står der også en repo-fil, er det filen, arbejderen bruger.
 */
export type Varmelastskift = "syntese_til_maaling" | "maaling_til_syntese" | "maaling_til_maaling";
export function varmelastskift(ref: Pick<Side, "input">, scen: Pick<Side, "input">): Varmelastskift | null {
    const a = varmelastkilde(ref, undefined), b = varmelastkilde(scen, undefined);
    if (sammeVarmelast(a, b)) return null;
    return a.art === "syntese" ? "syntese_til_maaling" : b.art === "syntese" ? "maaling_til_syntese" : "maaling_til_maaling";
}
function sammeVarmelast(a: Varmelastkilde, b: Varmelastkilde): boolean {
    if (a.art !== b.art) return false;
    if (a.art === "syntese") return true;
    if (a.art === "fil") return b.art === "fil" && a.fil === b.fil;
    if (b.art !== "serie") return false;
    // Uden sha256 på begge sider (burde ikke forekomme: arbejderen kræver den) er id'et det eneste, der kan sammenlignes.
    if (a.sha || b.sha) return !!a.sha && !!b.sha && a.sha.toLowerCase() === b.sha.toLowerCase();
    return !!a.id && !!b.id && a.id.toLowerCase() === b.id.toLowerCase();
}

/**
 * Anbefalingens sætning for knappen *Målt varmelast* i de to retninger, knappens egen tekst ikke dækker
 * (viden/knapper.json › maalt_varmelast › anbefaling.tekst er syntese → måling). Appens egne formuleringer.
 */
const VARMELAST_SAETNING: Record<Exclude<Varmelastskift, "syntese_til_maaling">, string> = {
    maaling_til_syntese: "Syntesen i stedet for den målte varmelast flytter driftsomkostningen {abs} ({pct}): et mål for syntesens fejl.",
    maaling_til_maaling: "En anden målt varmelast flytter driftsomkostningen {abs} ({pct}): forskellen mellem to målinger, ikke et mål for syntesens fejl.",
};

function varmelastkilde(s: Pick<Side, "input">, navne: ReadonlyMap<string, string> | undefined): Varmelastkilde {
    const serie = blad(s, VARMELASTSERIE_STI) as { id?: string; sha256?: string } | undefined;
    if (serie && typeof serie === "object") {
        const id = typeof serie.id === "string" ? serie.id : undefined;
        return { art: "serie", id, sha: typeof serie.sha256 === "string" ? serie.sha256 : undefined, navn: id ? navne?.get(id) ?? navne?.get(id.toLowerCase()) : undefined };
    }
    const fil = blad(s, HEAT_CSV_STI);
    return typeof fil === "string" && fil ? { art: "fil", fil } : { art: "syntese" };
}

/**
 * Varmelasten som ÉN ændring, i den retning scenariet går (efterprøvningen af rettelserne i runde 15, fund G).
 *
 * Før kendte teksten for `heat_csv` kun retningen syntese → måling: en målt reference mod et syntetisk scenarie blev
 * "bruger målt varmelast (–) i stedet for syntesen" — det modsatte. Her læses begge siders effektive kilde, og alle
 * retninger formuleres: syntese → måling, måling → syntese, måling → anden måling. En af værkets tidsserier nævnes
 * ved navn; kendes navnet ikke, eller har de to serier SAMME navn, står deres sha256 ved — identiteten er id + sha256,
 * aldrig navnet.
 */
function varmelastfrase(p: Par): string | null {
    const navne = new Map([...(p.ref.tidsserienavne ?? []), ...(p.scen.tidsserienavne ?? [])]);
    const a = varmelastkilde(p.ref, navne), b = varmelastkilde(p.scen, navne);
    const ensNavn = a.art === "serie" && b.art === "serie" && a.navn === b.navn;
    const vis = (k: Varmelastkilde): string => {
        if (k.art === "fil") return `(${k.fil})`;
        if (k.art !== "serie") return "syntesen";
        const sha = `sha256 ${k.sha?.slice(0, 12) ?? "ukendt"}`;
        if (!k.navn) return `(tidsserie, ${sha})`;
        return ensNavn ? `'${k.navn}' (${sha})` : `'${k.navn}'`;
    };
    if (a.art === "syntese" && b.art === "syntese") return null;
    if (b.art === "syntese") return `bruger syntesen i stedet for den målte varmelast ${vis(a)}`;
    return `bruger den målte varmelast ${vis(b)} i stedet for ${vis(a)}`;
}

/** Sætning 1: hvad scenariet ændrer, i fagsprog. */
export function aendringsfraser(p: Par): string[] {
    const ud: string[] = [];
    const lagreFra: string[] = [];
    let varmelastSagt = false;
    for (const d of p.diff) {
        const b = json(d.b), a = json(d.a);
        let m = /^units\.([^.]+)\.enabled$/.exec(d.sti);
        if (m) {
            const type = blad(p.ref, `units.${m[1]}.type`) as string | undefined;
            ud.push(`slår ${type && TYPENAVN[type] ? TYPENAVN[type][0] : "enheden"} ${m[1]} ${b === true ? "til" : "fra"}`);
            continue;
        }
        m = /^storage\.([^.]+)\.enabled$/.exec(d.sti);
        if (m && b === false) { lagreFra.push(m[1]); continue; }
        if (m) { ud.push(`slår lageret ${m[1]} til`); continue; }
        m = /^storage\.([^.]+)\.volume_m3$/.exec(d.sti);
        if (m) { ud.push(`ændrer ${m[1]} fra ${visJson(d.a)} til ${visJson(d.b)} m³`); continue; }
        const op = (x: unknown, y: unknown) => (Number(y) >= Number(x) ? "hæver" : "sænker");
        m = /^prices\.([^.]+)\.value$/.exec(d.sti);
        if (m && m[1] === "co2_eua") { ud.push(`${op(a, b)} CO₂-kvoteprisen fra ${visJson(d.a)} til ${visJson(d.b)} kr./t`); continue; }
        if (m) {
            const navn = lille(VISNINGSNAVNE.braendsel?.[m[1]] ?? m[1]);
            const pct = Number(a) ? `${Number(b) >= Number(a) ? "+" : "−"}${procentRund(((Number(b) - Number(a)) / Number(a)) * 100)}` : "";
            ud.push(`${op(a, b)} ${navn}prisen fra ${visJson(d.a)} til ${visJson(d.b)} kr./MWh${pct ? ` (${pct})` : ""}`);
            continue;
        }
        if (d.sti === "electricity.electricity_tax") { ud.push(`${op(a, b)} elafgiften fra ${visJson(d.a)} til ${visJson(d.b)} kr./MWh`); continue; }
        if (d.sti === `${KOERSEL_PRAEFIKS}med_balancering`) { ud.push(`slår balancemarkedet (aFRR og mFRR) ${b === true ? "til" : "fra"}`); continue; }
        if (d.sti === `${KOERSEL_PRAEFIKS}balancing_method`) { ud.push(`regner balanceindtægten med ${VISNINGSNAVNE.balancing_method?.[String(b)] ?? String(b)}`); continue; }
        if (d.sti === "balancing.activation.foresight") { ud.push(`lader modellen byde med ${VISNINGSNAVNE.foresight?.[String(b)] ?? String(b)}`); continue; }
        if (d.sti === "balancing.reservation_gate.enabled" && b === true) { ud.push("byder kun, når kapacitetsprisen er over budprisen"); continue; }
        if (d.sti === "balancing.ancillary_caps.total_mw") { ud.push(`${op(a, b)} den samlede prækvalifikation fra ${visJson(d.a)} til ${visJson(d.b)} MW`); continue; }
        if (d.sti === "data.dmi_area") { ud.push(`bruger vejret fra ${visJson(d.b)} i stedet for ${visJson(d.a)}`); continue; }
        if (d.sti === HEAT_CSV_STI || d.sti === VARMELASTSERIE_STI) {
            // Fund G: de to stier er samme ting — kørslens varmelast — og siges én gang, i scenariets retning.
            if (!varmelastSagt) { const f = varmelastfrase(p); if (f) ud.push(f); }
            varmelastSagt = true;
            continue;
        }
        const fi = feltInfo(d.sti);
        const enhed = fi.enhed ? ` ${fi.enhed.replace(/^DKK/, "kr.")}` : "";
        ud.push(`ændrer ${lille(fi.etiket)}${fi.objekt ? ` for ${fi.objekt}` : ""} fra ${visJson(d.a)} til ${visJson(d.b)}${enhed}`);
    }
    if (lagreFra.length) {
        const alle = [...effektivtInput(p.ref.input).blade.entries()].filter(([s, x]) => /^storage\.[^.]+\.enabled$/.test(s) && x.vaerdi_json === "true").length;
        ud.unshift(lagreFra.length === alle ? (alle === 1 ? "slår tanken fra" : alle === 2 ? "slår begge tanke fra" : `slår alle ${alle} lagre fra`)
            : lagreFra.length === 1 ? `slår lageret ${lagreFra[0]} fra` : `slår lagrene ${liste(lagreFra)} fra`);
    }
    return ud;
}

/** Sætning 2: de vigtigste konsekvenser (højst to) + omkostningen til sidst. */
export function konsekvenser(p: Par, delta: number): string[] {
    const { ref, scen } = p;
    const ud: string[] = [];
    const behov = ref.samlet.varmebehov_mwh ?? 0;
    const v = produktionsvarians(ref.samlet.enheder, scen.samlet.enheder).filter(kendtDelta);   // ukendt Δ siges ikke (Codex K9 F1)
    const op = [...v].sort((x, y) => y.delta - x.delta)[0], ned = [...v].sort((x, y) => x.delta - y.delta)[0];
    let flytVæsentlig = false;
    if (op && ned && op.delta > 0 && ned.delta < 0) {
        const E = Math.min(op.delta, -ned.delta);
        if (E >= Math.max(10, 0.01 * behov)) { ud.push(`flytter ${energiRund(E)} fra ${ned.navn} til ${op.navn}`); flytVæsentlig = true; }
    } else {
        const en = op && op.delta > 0 ? op : ned && ned.delta < 0 ? ned : null;
        if (en && Math.abs(en.delta) >= Math.max(10, 0.01 * behov)) { ud.push(`${en.delta > 0 ? "øger" : "sænker"} ${en.navn}s produktion med ${energiRund(en.delta)}`); flytVæsentlig = true; }
    }
    const ba = ref.samlet.balance, bb = scen.samlet.balance;
    if ((ba || bb) && ud.length < 2) {
        const dn = (bb?.i_alt.netto ?? 0) - (ba?.i_alt.netto ?? 0);
        if (Math.abs(dn) >= Math.max(10_000, 0.05 * Math.abs(delta))) {
            const da = (bb?.afrr.netto ?? 0) - (ba?.afrr.netto ?? 0), dm = (bb?.mfrr.netto ?? 0) - (ba?.mfrr.netto ?? 0);
            const marked = Math.sign(da) === Math.sign(dn) && Math.sign(dm) === Math.sign(dn)
                ? `aFRR ${krRund(da)}, mFRR ${krRund(dm)}`
                : `aFRR ${da >= 0 ? "op" : "ned"} ${krRund(da)}, mFRR ${dm >= 0 ? "op" : "ned"} ${krRund(dm)}`;
            ud.push(`${dn > 0 ? "øger" : "sænker"} balanceindtægten (netto) med ${krRund(dn)} (${marked})`);
        }
    }
    const ca = ref.samlet.co2_ton, cb = scen.samlet.co2_ton;
    // Fund 4E: en CO₂-ændring fortælles kun, når udledningen er opgjort i begge kørsler (ingen fossil enhed med faktor 0).
    const co2Opgjort = co2Opgoerelse(ref.input, ref.samlet).opgjort && co2Opgoerelse(scen.input, scen.samlet).opgjort;
    if (ud.length < 2 && co2Opgjort && ca != null && cb != null && Math.abs(cb - ca) >= Math.max(1, 0.01 * Math.abs(ca))) {
        ud.push(`${cb > ca ? "øger" : "sænker"} CO₂-udledningen med ${tal(Math.abs(cb - ca))} t`);
    }
    const ea = ref.samlet.el_forbrug_mwh, eb = scen.samlet.el_forbrug_mwh;
    if (ud.length < 2 && !flytVæsentlig && ea != null && eb != null && Math.abs(eb - ea) >= Math.max(10, 0.05 * Math.abs(ea))) {
        ud.push(`${eb > ea ? "øger" : "sænker"} elforbruget med ${energiRund(eb - ea)}`);
    }
    const periode = periodeTekst(scen.profil.periode_start, scen.profil.periode_slut);
    ud.push(krNul(delta)
        ? `ændrer ikke driftsomkostningen i perioden (${periode})${delta === 0 ? "" : ": forskellen er under 100 kr."}`
        : `gør driften ${krRund(delta)} ${delta < 0 ? "billigere" : "dyrere"} i perioden (${periode})`);
    return ud;
}

/** De 2–3 sætninger, der fortæller scenariet (A2). */
export function historie(p: Par, v: Vurdering): string {
    const fraser = aendringsfraser(p);
    const vis = fraser.length > 3 ? [...fraser.slice(0, 3), `og ${fraser.length - 3} andre ændringer`] : fraser;
    // Ledstilling: "I dette scenarie slår VI tankene fra …" — subjektet efter første verbum.
    const medVi = (s: string) => s.replace(/^(\S+)/, "$1 vi");
    const s1 = fraser.length
        ? `I dette scenarie ${medVi(fraser.length > 3 ? `${vis.slice(0, 3).join(", ")} ${vis[3]}` : liste(vis))}, ellers som ${p.ref.navn}.`
        : `Scenariet har samme input som ${p.ref.navn}.`;
    if (v.delta === null) return s1;
    // Runde 15 (mail 1): et par, der ikke er direkte sammenligneligt, fortælles ikke som en virkning ("gør driften
    // X kr. billigere"). `=== false`: sætning 1 før kørsel kaldes med en tom vurdering.
    if (v.sammenlignelig === false) return [s1, v.begrundelse].map((x) => x.trim()).join(" ");
    const s2 = `Det ${liste(konsekvenser(p, v.delta))}.`;
    const nT = v.tolerance === 0 ? "Begge kørsler er løst til optimum" : v.n !== null && v.n > 100 ? "Forskellen er mere end 100 gange solverens tolerance" : v.n !== null && v.n >= 2 ? `Forskellen er ${v.n} gange solverens tolerance` : null;
    const første = v.naesteSkridt[0] ? lille(v.naesteSkridt[0]) : "";
    let s3: string;
    switch (v.kategori) {
        case "anbefalet": s3 = `${nT ? `${nT}. Den er reel.` : "Forskellen er reel."} Anbefaling: gennemfør${første ? `, og ${første}` : ""}.`; break;
        case "fraraades": s3 = `${nT ? `${nT}. Den er reel.` : "Forskellen er reel."} ${v.saetning}`; break;
        case "undersoeg_naermere": s3 = `${nT ?? "Forskellen er tydelig"}, men ${lille(v.forbehold[0]?.tekst ?? v.begrundelse).replace(/\.$/, "")}. Næste skridt: ${første}.`; break;
        case "foelsomhed": s3 = `${nT ? `${nT}. ` : ""}Det er en følsomhed, ikke en beslutning værket træffer.`; break;
        default: s3 = v.begrundelse;
    }
    return [s1, s2, s3].map((x) => x.trim()).join(" ").replace(/\.\./g, ".");
}

// ================================================================= alle par (#/analyser/anbefalinger)

/**
 * Reference/scenarie-par for anbefalingssiden: for hvert scenarie den seneste
 * færdige kørsel (b), parret med en direkte sammenlignelig kørsel (a), hvor b
 * BÆRER forskellen, og forskellen er én knap. Foretrukket reference:
 * scenariets `reference_scenarie_id`, så den med færrest egne ændringer
 * (værket som det er), så den nyeste. Scenarier uden en sådan reference (fx
 * referencerne selv) får intet par.
 */
export function findPar(sider: readonly Side[], referenceScenarie: (scenarieId: string) => string | null | undefined = () => null): Par[] {
    // Runde 17, del J, J2 (Codex 5, P2.2): ALLE færdige kørsler er kandidater. Før blev kun seneste færdige kørsel pr.
    // scenarie-id beholdt, FØR det blev afprøvet, om den kunne sammenlignes: et referencescenarie genkørt på en ny
    // værksrevision tog parrene fra scenarierne på den gamle. Nu vælges pr. scenarie den nyeste kørsel, der HAR en
    // sammenlignelig reference.
    const nyestFørst = (x: Side, y: Side) => modtaget(y.k).getTime() - modtaget(x.k).getTime();
    const kørsler = sider.filter((x) => x.k.status === "faerdig").sort(nyestFørst);
    // J3 (Codex 5, P2.3): ét par pr. scenarie, værksrevision og frosne data (varmelast, solprofil, pins) — et scenarie,
    // der regnes igen efter at en målt varmelast er aktiveret, er et andet grundlag og beholder sit gamle par.
    const prScenarie = new Map<string, Side[]>();
    const gruppe = (s: Side) => `${s.k.scenarie_id}|${s.k.vaerk_revision ?? "?"}|${frosneDataNøgle(s.k, s.input)}`;
    for (const s of kørsler) prScenarie.set(gruppe(s), [...(prScenarie.get(gruppe(s)) ?? []), s]);
    const egne = (s: Side) => aendringsResume(s.input.filter((x) => x.kilde !== "vaerk")).length;
    const ud: Par[] = [];
    /** Parrelationen mellem to kørslers scenarier (gennemgangens fund 5): den går forud for, hvem der bærer ændringen. */
    const relation = (a: Side, b: Side): Retning | null => {
        const ab = referenceScenarie(b.k.scenarie_id) === a.k.scenarie_id, ba = referenceScenarie(a.k.scenarie_id) === b.k.scenarie_id;
        return ab === ba ? null : ab ? "ab" : "ba";
    };
    for (const bs of prScenarie.values()) {
        const sid = bs[0].k.scenarie_id;
        const ref = referenceScenarie(sid);
        for (const b of bs) {
            const kandidater = kørsler
                .filter((a) => a.k.scenarie_id !== sid && sammenlignelighedStatus(sammenlignelighed(a.profil, b.profil)) === "ja")
                .map((a) => ({ a, p: ordnPar(a, b, relation(a, b)) }))
                .filter(({ p }) => !p.byttet && p.diff.length > 0 && !p.flere)
                .sort((x, y) => Number(y.a.k.scenarie_id === ref) - Number(x.a.k.scenarie_id === ref)
                    || egne(x.a) - egne(y.a) || modtaget(y.a.k).getTime() - modtaget(x.a.k).getTime());
            if (kandidater[0]) { ud.push(kandidater[0].p); break; }
        }
    }
    return ud;
}

const KATEGORI_ORDEN: Record<Kategori, number> = { anbefalet: 0, undersoeg_naermere: 1, fraraades: 2, foelsomhed: 3, kan_ikke_afgoeres: 4 };

/** Sortering "efter værdi": kategori (anbefalet først), så største besparelse først. */
export function sorterAnbefalinger<T extends { v: Vurdering }>(xs: readonly T[]): T[] {
    return [...xs].sort((x, y) => KATEGORI_ORDEN[x.v.kategori] - KATEGORI_ORDEN[y.v.kategori] || (x.v.delta ?? 0) - (y.v.delta ?? 0));
}

