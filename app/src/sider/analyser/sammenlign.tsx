//-----------------------------------------------------------------------
// #/analyser/sammenlign/<a>/<b> — differensen er produktet.
// Rollerne følger ÆNDRINGEN, ikke ruten (runde 15, mail 2): scenariet er den kørsel, der bærer ændringen i forhold
// til værket — eller, først, parrets egen reference (data.ts › sideRoller). Kun når ingen af dem peges ud, er a = reference og b = scenarie. Hele siden —
// titel, nøgletal, Δ, vandfald, historie og anbefaling — læser de samme to kørsler i de samme roller.
// Δ = scenarie − reference. Sammenlignelighed (KONTRAKT §6b),
// Δ objektiv med toleranceregel, hvad der ændrede sig (input, produktion,
// måneder, balance, lager) og dispatch for samme vindue på samme skala.
//-----------------------------------------------------------------------

import { useMemo } from "react";
import { rutehref } from "@/lib/rute";
import { useRulTilAnker } from "../dokumentation/hjaelp";
import { PaaSiden, Sektion, SEKTION_PREFIX, type SektionDef } from "./sektioner";
import { DataTilstand, FarveValg, Gitter, HeatSkalaProvider, Knap, Kort, Maerke, Side, StatusMaerke, Tabel, Tom, useFarvesaet, useHeatMaks, useVisning } from "@/components/layout";
import { FARVENAVNE, farverTeksten, farvning, forklaring, grafFarve, skalaMaks } from "@/lib/tabelfarve";
import { useVaerkParametre, type Hentet } from "@/lib/data/hooks";
import { tal, tidspunkt } from "@/lib/format";
import type { OmraadeProps } from "../typer";
import {
    absolutGab, aendringTekst, balanceDelta, balanceForskel, balanceMetode, balanceKolonner, co2Etiket, co2Opgoerelse, difference, differenceTekst, feltInfo, intervalTekst, sammenlignelighedStatus, toleranceKlasse, farvepladser, gabTekst, inputDiff, kendtDelta, produktionsvarians, varianseOrden,
    ikkeEtResultat, relativAfvigelse, sammenlignelighed, sammenlignelighedsDom, sammenligningsBudskab, spor, tidsserieforhold, tidsseriekildeTekst, toleranceKr, type Profil,
} from "./beregn";
import { sideRoller, tilSide, usePakke, type Pakke } from "./data";
import { sammenligningsSvar } from "./svar";
import { historie, ordnPar, vurder } from "./anbefaling";
import { AnbefalingKort, HistorieKort } from "./anbefaling-kort";
import { Commit, Fakta, KoerselLink, SporMaerke } from "./dele";
import DispatchKort from "./dispatch-kort";
import { dec, ellers, energi, maanedKort, medFortegn, periodeTekst } from "./fmt";
import { formatValue } from "@/ibcs";
import { DeltaTal, ENERGI_TABEL, NoegletalKort, OmkostningsVandfald, ProduktionMod, TKR, energiSkala, omkostningsBro, tkr, vandfaldSkala, type Noegletal } from "./ibcs-grafer";
import { FLERE_LAGRE_FORBEHOLD, forbehold, SPOR_A_FORBEHOLD, SPOR_B_FORBEHOLD } from "./tekster";
import { SammensaetningMaaned } from "./sammensaetning-kort";

//-----------------------------------------------------------------------
// Efterprøvningen af rettelserne i runde 15, fund E: ALLE kort på siden spørger samme dom
// (beregn.ts › sammenlignelighedsDom) — også Varmeproduktion, Måned for måned, Balancemarked og Lager, som før
// viste ΔRef og lod farvevalget (Retning/Heatmap, rød/grøn) farve det efter fortegn uden at spørge.
//
//   ja      ΔRef som før, med virkningsfarve hvor et mål har en retning.
//   nej     tallene og ΔRef vises neutralt (ingen virkningsfarve, intet farvevalg), med grunden.
//   ukendt  begge værdier side om side, hver med sin kørsels periode: INGEN afledt Δ, ingen retningsfarve, ingen
//           prisord og intet "op = dyrere". Det er ikke en afvisning — grundlaget kendes bare ikke for begge.
//-----------------------------------------------------------------------

/** Kolonnehovedet ved en ukendt dom: rollen og kørslens EGEN periode. */
const medPeriode = (rolle: string, p: Pakke) => `${rolle} · ${periodeTekst(p.profil.periode_start, p.profil.periode_slut)}`;
/** Fodens sætning i et kort, der ved en ukendt dom ikke viser et ΔRef. */
const UDEN_DELTA = "Der regnes ingen differens: hver kolonne er sin egen kørsel med sin egen periode.";
/** Fodens sætning i et kort, der ved "nej" viser sit ΔRef neutralt. */
const NEUTRAL_NEJ = "Kørslerne er ikke direkte sammenlignelige, så en forskel er ikke scenariets virkning: tallene er neutrale, og farvevalget er slået fra.";

function begge(a: Hentet<Pakke | null>, b: Hentet<Pakke | null>): Hentet<[Pakke | null, Pakke | null]> {
    return {
        data: a.data !== undefined && b.data !== undefined ? [a.data, b.data] : undefined,
        fejl: a.fejl ?? b.fejl, indlæser: a.indlæser || b.indlæser,
        genindlæs: () => { a.genindlæs(); b.genindlæs(); },
    };
}

export default function Sammenlign({ a, b, sektion, gåTil }: { a: string; b: string; sektion?: string; gåTil: OmraadeProps["gåTil"] }) {
    const pa = usePakke(a);
    const pb = usePakke(b);
    const h = begge(pa, pb);
    const klar = pa.data && pb.data && pa.data.k.status === "faerdig" && pb.data.k.status === "faerdig";
    // Runde 15 (mail 2): ét sæt roller for hele siden — scenariet er den kørsel, der bærer ændringen.
    const roller = useMemo(() => (klar ? sideRoller(pa.data!, pb.data!) : null), [klar, pa.data, pb.data]);
    const budskab = useMemo(() => {
        if (!roller) return undefined;
        // Runde 15 (mail 1): sidens budskab siger ikke "driften bliver X kr. billigere" om to kørsler, der ikke kan sammenlignes.
        const dom = sammenlignelighedsDom(roller.ref.profil, roller.scen.profil);
        if (dom.status !== "ja") return `${dom.tekst} ${ikkeEtResultat(dom)} Tallene står side om side.`;
        const v = produktionsvarians(roller.ref.samlet.enheder, roller.scen.samlet.enheder);
        // Svaret i spørgsmålets retning foran, når parret stammer fra et spørgsmål med en skabelon (del H, H9) — samme
        // funktion som Regnet før på Nyt scenarie.
        const svar = sammenligningsSvar(roller.ref.k, roller.scen.k, roller.knap);
        const resten = sammenligningsBudskab(v, difference(roller.ref.k, roller.scen.k), energi);
        return svar ? `${svar} ${resten}` : resten;
    }, [roller]);
    return (
        <Side omraade="Analyser · Sammenligning" titel={roller ? `${roller.scen.scenarie?.navn ?? "Scenarie"} mod ${roller.ref.scenarie?.navn ?? "reference"}` : "Sammenligning"}
            budskab={<span className="fjv-budskab-plads">{budskab ?? (h.data && !klar ? "Begge kørsler skal være færdige for at kunne sammenlignes."
                : h.data === undefined ? (h.fejl ? "Kørslerne kunne ikke hentes." : "Henter kørslerne …") : undefined)}</span>}
            titelblok={roller ? titelblok(roller.ref, roller.scen) : h.data === undefined && !h.fejl ? "plads" : undefined}
            handlinger={<>
                <Knap variant="sekundaer" onClick={() => gåTil("analyser")}>Alle kørsler</Knap>
                {/* Følger rollerne parret eller ændringen, ville et bytte vise præcis samme side: knappen findes kun, når rækkefølgen er
                    brugerens, og først når kørslerne er hentet, så den ikke står der under hentningen og forsvinder bagefter. */}
                {h.data !== undefined && (!roller || roller.fri) && <Knap variant="sekundaer" onClick={() => gåTil(`analyser/sammenlign/${b}/${a}`)} title="Gør scenariet til reference og omvendt">Byt reference og scenarie</Knap>}
            </>}>
            <DataTilstand h={h} højde={300}>
                {([da, db]) => !da || !db
                    ? <Kort titel="Kørslen findes ikke" budskab={`${!da ? "Den første" : "Den anden"} kørsel i linket findes ikke. Linket kan være forkert.`} />
                    : da.k.status !== "faerdig" || db.k.status !== "faerdig" || !roller
                        ? <IkkeKlar a={da} b={db} />
                        : <Indhold a={roller.ref} b={roller.scen} byttet={roller.byttet} grund={roller.grund} sektion={sektion} href={(id) => rutehref("analyser", "sammenlign", a, b, id)} />}
            </DataTilstand>
        </Side>
    );
}

/** IBCS-titlen (UN 2.2, spec analyser-sammenlign): værk + balancemarked / mål + enhed / periode + scenarier. */
function titelblok(a: Pakke, b: Pakke) {
    const ukendt = sammenlignelighedsDom(a.profil, b.profil).status === "ukendt";
    const bal = (p: Pakke) => (p.profil.med_balancering == null ? "balancemarked ukendt" : p.profil.med_balancering ? "med balancemarked" : "uden balancemarked");
    const balance = bal(a) === bal(b) ? bal(a) : `reference ${bal(a)}, scenarie ${bal(b)}`;
    const periode = (p: Pakke) => periodeTekst(p.profil.periode_start, p.profil.periode_slut);
    return {
        hvem: `${a.vaerkNavn}${b.vaerkNavn !== a.vaerkNavn ? ` og ${b.vaerkNavn}` : ""}, ${balance}`,
        hvad: <><strong>Driftsomkostning</strong> i t.kr. · <strong>varmeproduktion</strong> i MWh, pr. enhed</>,
        hvornaar: `${periode(a) === periode(b) ? periode(a) : `${periode(a)} og ${periode(b)}`} · Ref og Scen${ukendt ? "" : ", ΔRef"}`,
    };
}

function IkkeKlar({ a, b }: { a: Pakke; b: Pakke }) {
    return (
        <Gitter form="6-6">
            {/* Rollerne afgøres først, når begge er færdige (de følger ændringen): her kun rækkefølgen i linket. */}
            {[["Første kørsel", a], ["Anden kørsel", b]].map(([n, p]) => {
                const x = p as Pakke;
                return (
                    <Kort key={n as string} titel={n as string} afgraensning={x.scenarie?.navn} budskab={x.k.status === "faerdig" ? "Færdig." : x.k.fejlbesked ?? x.k.fase ?? "Ikke færdig."}>
                        <div className="fjv-a-raekke"><StatusMaerke status={x.k.status} /><KoerselLink id={x.k.id}>Åbn kørslen</KoerselLink></div>
                    </Kort>
                );
            })}
        </Gitter>
    );
}

/** Kørslen, som siden kan pege på: scenariets navn, perioden og hvornår den blev bestilt (navne kan være ens). */
const koerselNavn = (p: Pakke) => `«${p.scenarie?.navn ?? `Kørsel ${p.k.id.slice(0, 8)}`}» (${periodeTekst(p.profil.periode_start, p.profil.periode_slut)}, kørsel bestilt ${tidspunkt(p.k.bestilt)})`;

/** `a` = referencen, `b` = scenariet — allerede i sidens roller (sideRoller); `byttet` = omvendt af linkets rækkefølge. */
function Indhold({ a, b, byttet, grund, sektion, href }: { a: Pakke; b: Pakke; byttet: boolean; grund: "par" | "aendring" | "valg"; sektion?: string; href: (sektion: string) => string }) {
    const pladser = useMemo(() => farvepladser([...a.objekter.enheder, ...b.objekter.enheder, ...a.samlet.enheder.map((e) => e.navn), ...b.samlet.enheder.map((e) => e.navn)]),
        [a.objekter.enheder, b.objekter.enheder, a.samlet.enheder, b.samlet.enheder]);
    const vp = useVaerkParametre(a.k.vaerk_id);
    const anbefaling = useMemo(() => {
        if (!vp.data) return null;
        const bekraeft = new Set(vp.data.filter((x) => x.bekraeft).map((x) => x.sti));
        // Rollerne er sidens (a = reference): generatoren må ikke ordne dem om, kun genkende knappen i den retning.
        const par = ordnPar(tilSide(a), tilSide(b), "ab");
        const v = vurder(par, bekraeft);
        const h = historie(par, v);
        const kopi = [h, "", `Anbefaling: ${v.maerke}. ${v.saetning}`, `Begrundelse: ${v.begrundelse}`,
            ...(v.forbehold.length ? [`Forbehold: ${v.forbehold.map((f) => f.tekst).join(" ")}`] : []),
            ...(v.naesteSkridt.length ? [`Næste skridt: ${v.naesteSkridt.join("; ")}.`] : [])].join("\n");
        return { par, v, h, kopi };
    }, [vp.data, a, b]);
    const navn = (p: Pakke) => p.scenarie?.navn ?? `Kørsel ${p.k.id.slice(0, 8)}`;
    // Runde 15 (mail 1): kan parret ikke sammenlignes direkte, står grunden FØRST — ikke som sjette kort under grønne tal.
    const status = sammenlignelighedsDom(a.profil, b.profil).status;
    const sammenlignelige = status === "ja";
    // Runde 17, trin 7: siden var 14 ens kort uden sektioner. Sektionerne er navngivne områder; "På siden" linker til dem
    // med adresser, der kan deles. Kortenes rækkefølge og bredder er de samme som før (graferne tegnes for samme bredde).
    const sektioner: SektionDef[] = [
        { id: "svar", navn: sammenlignelige ? "Svar" : "Nøgletal" }, { id: "forklaring", navn: "Forklaring" }, { id: "grundlag", navn: "Grundlag" },
        { id: "produktion", navn: "Produktion" }, { id: "balance-og-lager", navn: "Balancemarked og lager" }, { id: "dispatch", navn: "Dispatch" },
    ];
    useRulTilAnker(sektioner.some((s) => s.id === sektion) ? sektion : undefined, `${a.k.id}/${b.k.id}`, true, SEKTION_PREFIX);
    return (
        <HeatSkalaProvider>
            <PaaSiden sektioner={sektioner} href={href} aktiv={sektion} />
            {byttet && (
                <Gitter>
                    {/* Gennemgangens fund 5: kortet siger, HVAD der fastlagde rollerne — parret går forud for, hvem der bærer ændringen. */}
                    <Kort titel="Reference og scenarie" afgraensning={grund === "par" ? "rollerne følger parret, ikke rækkefølgen i valget" : "rollerne følger ændringen, ikke rækkefølgen i valget"}
                        budskab={grund === "par"
                            ? `«${navn(b)}» er oprettet som scenarie med «${navn(a)}» som reference og vises derfor i de roller. Det er omvendt af den rækkefølge, de blev valgt i.`
                            : `«${navn(b)}» har ændringen i forhold til værket og er derfor scenariet; «${navn(a)}» er referencen. Det er omvendt af den rækkefølge, de blev valgt i.`}
                        // P3-2 (tredje rettelsesrunde i runde 15): ved en ukendt dom viser siden intet ΔRef — så står formlen her heller ikke.
                        fod={`${status === "ukendt" ? "" : "Differensmetoden: ΔRef = scenarie − reference. "}${grund === "par" ? "Referencen er den, scenariet blev oprettet med under Scenarier" : "Scenariet er den kørsel, der har ændringen"}. Alle tal og tekster på siden læser de to kørsler i disse roller.`} />
                </Gitter>
            )}
            {!sammenlignelige && <Gitter><Sammenlignelighed a={a} b={b} /></Gitter>}
            <Sektion id="svar" navn={sektioner[0].navn}>
                {/* Svaret først (designgennemgangens fund 1): Δ, tolerance og anbefaling i ét kort. Kun for et par, der kan
                    sammenlignes; ellers står grunden lige ovenfor. */}
                <Svarkort a={a} b={b} anbefaling={anbefaling?.v} />
                {/* Nøgletal og vandfald over folden ved 1280 px (sidekvalitet, K7; orkestratorens beslutning 2026-10-26), så
                    historien og anbefalingen — begge regnet af data (brief 15 A2/A). */}
                <Gitter><Noegletal a={a} b={b} /></Gitter>
            </Sektion>
            <Sektion id="forklaring" navn="Forklaring">
                <Gitter form="4-8">
                    {/* Tallet og tolerancemærket står i svarkortet; her kun det præcise. */}
                    <DeltaObjektiv a={a} b={b} udenTal={sammenlignelige} />
                    <Vandfald a={a} b={b} />
                </Gitter>
                {anbefaling && <>
                    <Gitter><HistorieKort par={anbefaling.par} historie={anbefaling.h} koersler={`Scenarie: ${koerselNavn(b)}. Reference: ${koerselNavn(a)}.`} /></Gitter>
                    <Gitter><AnbefalingKort v={anbefaling.v} vaerkKode={b.vaerkKode} kopiTekst={anbefaling.kopi} /></Gitter>
                </>}
            </Sektion>
            <Sektion id="grundlag" navn="Grundlag">
                {sammenlignelige && <Gitter><Sammenlignelighed a={a} b={b} /></Gitter>}
                <Gitter><ToKoersler a={a} b={b} /></Gitter>
                <Gitter><InputForskel a={a} b={b} /></Gitter>
            </Sektion>
            <Sektion id="produktion" navn="Produktion">
                <Gitter><Produktion a={a} b={b} /></Gitter>
                {/* Niveau før differens (runde 11): sammensætningen pr. måned i Ref og Scen, derefter ΔRef pr. måned. */}
                <Gitter><SammensaetningMaaned a={a} b={b} pladser={pladser} /></Gitter>
                <Gitter><MaanedDelta a={a} b={b} /></Gitter>
            </Sektion>
            <Sektion id="balance-og-lager" navn="Balancemarked og lager">
                {/* Egen højde (leads afgørelse 1, B): uden balancemarked er det ene kort én linje — strakt til naboens 340 px. */}
                <Gitter form="6-6" hoejde="egen">
                    <BalanceDelta a={a} b={b} />
                    <LagerDelta a={a} b={b} />
                </Gitter>
            </Sektion>
            <Sektion id="dispatch" navn="Dispatch">
                <Gitter><DispatchKort a={a} b={b} pladser={pladser} /></Gitter>
            </Sektion>
        </HeatSkalaProvider>
    );
}

// ---------------------------------------------------------------- sammenlignelighed

const PROFILFELTER: readonly [string, (p: Profil) => React.ReactNode, string][] = [
    ["Værk", (p) => p.vaerk_navn, "vaerk_id"],
    // Perioden og gabene holdes på én linje (runde 17: "5. jan.–16. jan. 2026" stod over to linjer ved 390 px).
    ["Periode", (p) => <span className="fjv-fast">{periodeTekst(p.periode_start, p.periode_slut)}</span>, "periode"],
    ["Opløsning", (p) => p.oploesning ?? "ukendt", "oploesning"],
    ["Datagrundlag (df-data)", (p) => <Commit sha={p.data_commit} />, "data_commit"],
    ["Modelversion", (p) => <Commit sha={p.model_commit} />, "model_commit"],
    ["Ønsket relativt gab", (p) => <span className="fjv-fast">{ellers(p.rel_gap, (v) => `${dec(v * 100, 3)} %`)}</span>, "rel_gap"],
    ["Ønsket absolut gab", (p) => <span className="fjv-fast">{ellers(p.abs_gap, (v) => `${tal(v)} kr.`)}</span>, "abs_gap"],
    // Fund D: kørslens frosne varmelast og solprofil hører til grundlaget.
    ["Varmelast", (p) => tidsseriekildeTekst("varmelast", p.varmelast), "varmelast"],
    ["Solprofil", (p) => tidsseriekildeTekst("solprofil", p.solprofil), "solprofil"],
    ["Værkets revision", (p) => ellers(p.vaerk_revision, (v) => `r${v}`), "vaerk_revision"],
    ["Balancemarked", (p) => (p.med_balancering == null ? "ukendt" : p.med_balancering ? "med" : "uden"), "med_balancering"],
    ["Beregningsmiljø", (p) => <span className="fjv-a-svag">{p.miljoe ?? "ukendt"}</span>, "miljoe"],
];

export function Sammenlignelighed({ a, b }: { a: Pakke; b: Pakke }) {
    const af = sammenlignelighed(a.profil, b.profil);
    const status = sammenlignelighedStatus(af);
    const adv = af.filter((x) => x.alvor === "advarsel"), ukendt = af.filter((x) => x.alvor === "ukendt");
    const noter = af.filter((x) => x.alvor === "note");
    const afv = new Map(af.map((x) => [x.felt as string, x]));
    // En afvigelse med sin egen `grund` (varmelast, solprofil) siges som en hel sætning; resten opremses.
    const liste = (xs: typeof af) => xs.filter((x) => !x.grund).map((x) => x.navn.toLowerCase()).join(", ");
    const grunde = (xs: typeof af) => xs.flatMap((x) => (x.grund ? [` ${x.grund}`] : [])).join("");
    // Varmelast eller solprofil, der er forskellig UDEN at være en afvigelse (fund D) — og hvorfor (tredje
    // rettelsesrunde, P2-4): scenariets eget valg, en serie ingen af kørslerne brugte, eller samme fil i to former.
    // Før hed alle tre "valgt i scenariet".
    const forhold = (f: "varmelast" | "solprofil") => (afv.has(f) ? "afviger" : tidsserieforhold(a.profil[f], b.profil[f]));
    const felter = ["varmelast", "solprofil"] as const;
    const navnAf = (fs: readonly ("varmelast" | "solprofil")[]) => fs.map((f) => (f === "varmelast" ? "Varmelasten" : "Solprofilen")).join(" og ");
    const eget = felter.filter((f) => forhold(f) === "valg"), ubrugte = felter.filter((f) => forhold(f) === "ubrugt"), sammeFil = felter.filter((f) => forhold(f) === "samme_fil");
    // Gennemgangens fund 4: en ukendt værksrevision er (stadig) kun en note — men så må teksten ikke påstå "samme
    // værksrevision". Den siges for sig, også når den er ukendt på BEGGE sider (da er der ingen note at vise).
    const revUkendt = a.profil.vaerk_revision == null || b.profil.vaerk_revision == null;
    const andreNoter = noter.filter((x) => !(revUkendt && x.felt === "vaerk_revision"));
    const budskab = status === "ja"
        ? `Direkte sammenlignelige: samme værk${revUkendt ? "" : " og værksrevision"}, periode, opløsning, data, modelversion og ønsket gab${andreNoter.length ? ` (forskelle: ${liste(andreNoter)})` : ""}.`
            + (revUkendt ? " Værkets revision kendes ikke for begge kørsler, så det er ikke bekræftet, at værket var det samme." : "")
            + (eget.length ? ` ${navnAf(eget)} er forskellig, men valgt i scenariet: det er parrets ændring.` : "")
            + (ubrugte.length ? ` ${navnAf(ubrugte)} er forskellig, men ingen af kørslerne bruger den (regnemotorens registrering), så den indgår ikke i dommen.` : "")
            + (sammeFil.length ? ` ${navnAf(sammeFil)} er samme fil i begge kørsler: modelrepoets egen fil og den samme fil gemt som tidsserie.` : "")
        : status === "nej"
            ? `Ikke direkte sammenlignelige${liste(adv) ? `: ${liste(adv)} afviger` : ""}.${grunde(adv)} Differensen blander flere effekter.`
            : `Kan ikke afgøres${liste(ukendt) ? `: ${liste(ukendt)} kendes ikke for begge kørsler` : ""}.${grunde(ukendt)}`;
    return (
        <Kort titel="Kan de to kørsler sammenlignes?" afgraensning="differensmetoden" budskab={budskab}
            handling={status === "ja" ? <Maerke tone="ok">Sammenlignelige</Maerke>
                : status === "nej" ? <Maerke tone="advarsel">{adv.length} afvigelse{adv.length > 1 ? "r" : ""}</Maerke>
                    : <Maerke tone="advarsel">Kan ikke afgøres</Maerke>}
            fod="Kun det, scenariet ændrer, må være forskelligt (differensmetoden). Kør begge i samme miljø og med stramt gab: Spor A blev målt 28 kr. forskellig mellem 2 og 8 kerner.">
            <Tabel stablet rækker={PROFILFELTER} nøgle={(r) => r[0]} kolonner={[
                { navn: "Felt", vis: (r) => r[0] },
                // Ved en afvigelse vises afvigelsens egne tekster: de er fulde, når den korte visning er ens.
                { navn: "Reference", vis: (r) => (afv.get(r[2])?.alvor === "note" || !afv.get(r[2]) ? r[1](a.profil) : afv.get(r[2])!.a) },
                { navn: "Scenarie", vis: (r) => (afv.get(r[2])?.alvor === "note" || !afv.get(r[2]) ? r[1](b.profil) : afv.get(r[2])!.b) },
                {
                    navn: "Ens?", vis: (r) => {
                        const s = afv.get(r[2])?.alvor;
                        if (!s && (eget as readonly string[]).includes(r[2])) return <Maerke>scenariets valg</Maerke>;
                        return !s ? <Maerke tone="ok">ens</Maerke> : s === "advarsel" ? <Maerke tone="advarsel">afviger</Maerke>
                            : s === "ukendt" ? <Maerke tone="advarsel">ukendt</Maerke> : <Maerke>forskellig</Maerke>;
                    },
                },
            ]} />
        </Kort>
    );
}

// ---------------------------------------------------------------- Δ objektiv

/** Tolerancens mærke — ét sted, så svarkortet og Δ-kortet aldrig siger noget forskelligt. */
function ToleranceMaerke({ d }: { d: NonNullable<ReturnType<typeof difference>> }) {
    return {
        nul: <Maerke>Ingen forskel</Maerke>,
        inden: <Maerke tone="advarsel">Inden for solverens tolerance</Maerke>,
        lig: <Maerke tone="advarsel">Præcis på tolerancen</Maerke>,
        ukendt: <Maerke tone="advarsel">Tolerance ukendt</Maerke>,
        // Neutralt (runde 17, A8): mærket siger kun, at forskellen kan skelnes fra nul. Som grønt mærke stod det
        // lige under et rødt "+23,5 t.kr." og læstes som en godkendelse af scenariet.
        stoerre: <Maerke>Større end tolerancen</Maerke>,
    }[toleranceKlasse(d)];
}

/**
 * Svaret øverst på sammenligningssiden (runde 17, trin 7; designgennemgangens fund 1): før var det største tal på siden
 * scenariets NIVEAU (24 px), mens differensen stod i 12,5 px, og anbefalingen kom først ved y ≈ 1190.
 *
 * Kortet viser Δ driftsomkostning med samme regler som Δ-kortet nedenfor (virkningsfarve kun uden for tolerancen, samme
 * tolerancemærke, samme relative ændring) og anbefalingens mærke og sætning (anbefaling.ts › vurder). Kan parret ikke
 * sammenlignes direkte, er der INTET svar: da står grunden øverst på siden, og tallene vises neutralt i deres egne kort.
 */
export function Svarkort({ a, b, anbefaling }: { a: Pakke; b: Pakke; anbefaling?: { maerke: string; tone: "ok" | "fejl" | "neutral" | "advarsel"; saetning: string } }) {
    const d = difference(a.k, b.k);
    if (!d || sammenlignelighedsDom(a.profil, b.profil).status !== "ja") return null;
    const rel = relativAfvigelse(a.k.objektiv_dkk, b.k.objektiv_dkk);
    return (
        <section className="fjv-kort fjv-a-svar" data-layout="kort" aria-label="Svaret">
            <div className="fjv-a-svar-delta">
                <p className="fjv-a-svar-navn">Δ driftsomkostning · ΔRef</p>
                <div className="fjv-a-svar-linje">
                    <span className="fjv-a-svar-tal">{d.indenForTolerance ? <span className="fjv-a-svag">{medFortegn(d.delta / 1000, (v) => dec(v, 1))}</span> : <DeltaTal v={d.delta} polaritet={-1} />}</span>
                    <span className="fjv-a-svar-enhed">t.kr.</span>
                    <ToleranceMaerke d={d} />
                    {rel != null && <Maerke>{`${medFortegn(rel * 100, (v) => dec(v, 2))} %`}</Maerke>}
                </div>
            </div>
            {anbefaling && (
                <div className="fjv-a-svar-anbefaling">
                    <Maerke tone={anbefaling.tone}>{anbefaling.maerke}</Maerke>
                    <p className="fjv-a-svar-saetning">{anbefaling.saetning}</p>
                </div>
            )}
        </section>
    );
}

/** `udenTal`: svarkortet øverst på siden bærer tallet og tolerancemærket; kortet viser da kun det præcise (trin 7). */
export function DeltaObjektiv({ a, b, udenTal = false }: { a: Pakke; b: Pakke; udenTal?: boolean }) {
    const d = difference(a.k, b.k);
    // Samme regel som KPI-kortet: fortegnsbærende reference, N/A ved Ref ≤ 0 (Codex K7 F4).
    const rel = relativAfvigelse(a.k.objektiv_dkk, b.k.objektiv_dkk);
    // Runde 15 (mail 1): uden direkte sammenlignelighed er tallet forskellen mellem to forskellige regnestykker. Det
    // vises uden virkningsfarve, uden "Større end tolerancen" (grønt) og uden "koster X kr. mindre end referencen".
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    if (dom.status === "ukendt") {
        // Fund E: ingen afledt Δ ved en ukendt dom (før: tallet stod der stadig, under et advarselsmærke). De to
        // driftsomkostninger står hver for sig med deres egen periode; mærket er neutralt — det er ikke en afvisning.
        return (
            <Kort titel="Driftsomkostning" afgraensning="reference og scenarie side om side i t.kr., uden differens"
                budskab={`${dom.tekst} Der regnes derfor ingen differens.`}
                handling={<Maerke>Kan ikke afgøres</Maerke>}
                fod="Differensmetoden kræver, at kun det, scenariet ændrer, er forskelligt. Så længe grundlaget ikke kendes for begge kørsler, vises de to driftsomkostninger hver for sig med deres egen periode.">
                <Fakta par={[
                    ["Reference", `${tkr(objektiv(a))} t.kr. · ${periodeTekst(a.profil.periode_start, a.profil.periode_slut)}`],
                    ["Scenarie", `${tkr(objektiv(b))} t.kr. · ${periodeTekst(b.profil.periode_start, b.profil.periode_slut)}`],
                ]} />
            </Kort>
        );
    }
    if (dom.status !== "ja") {
        return (
            <Kort titel="Δ driftsomkostning" afgraensning="scenarie − reference i t.kr., ikke en differens efter differensmetoden"
                budskab={`${dom.tekst} ${ikkeEtResultat(dom)}`}
                handling={<Maerke tone="advarsel">Ikke sammenlignelige</Maerke>}
                fod="Differensmetoden kræver, at kun det, scenariet ændrer, er forskelligt. Tallet er de to driftsomkostninger trukket fra hinanden og kan hverken læses som en besparelse eller en meromkostning.">
                {d && <>
                    <div className="fjv-a-helt"><span className="fjv-a-svag">{medFortegn(d.delta / 1000, (v) => dec(v, 1))}</span><small>t.kr. (ikke sammenlignelige)</small></div>
                    <Fakta par={[["Præcist", `${medFortegn(d.delta)} kr.`]]} />
                </>}
            </Kort>
        );
    }
    return (
        <Kort titel="Δ driftsomkostning" afgraensning="ΔRef = scenarie − reference, t.kr." budskab={d ? differenceTekst(d) : "Mindst én af kørslerne mangler et objektiv."}
            fod="Differens i omkostning, ikke indtægt. Hvert objektiv kan kun være for højt (højst sit gab over det bedst mulige), så det sande Δ ligger i [Δ − scenariets gab; Δ + referencens gab]. |Δ| under summen af de to gab kan ikke skelnes fra nul.">
            {d && <>
                {!udenTal && <>
                    <div className="fjv-a-helt">{d.indenForTolerance ? <span className="fjv-a-svag">{medFortegn(d.delta / 1000, (v) => dec(v, 1))}</span> : <DeltaTal v={d.delta} polaritet={-1} />}<small>t.kr. ΔRef</small></div>
                    <div className="fjv-a-raekke"><ToleranceMaerke d={d} /></div>
                </>}
                <Fakta par={[
                    ["Præcist", `${medFortegn(d.delta)} kr.`],
                    ["Tolerance", d.tolerance === null ? "ukendt" : `${toleranceKr(d.tolerance)} (summen af de to gab)`],
                    ["Sandt Δ", intervalTekst(d)?.replace(/^Det sande Δ (ligger |er )/, "") ?? "ukendt"],
                    ["Relativt", rel == null ? "N/A" : `${medFortegn(rel * 100, (v) => dec(v, 2))} %`],
                ]} />
            </>}
        </Kort>
    );
}

/** Det præcise objektiv (Koersel.objektiv_dkk); manifestets afrundede tal kun som nødløsning (viden/anbefalingsregler.json). */
const objektiv = (p: Pakke): number | null => p.k.objektiv_dkk ?? p.samlet.objektiv_dkk ?? null;

/** KPI-kort (spec k1): driftsomkostning, CO₂, elforbrug og — med balancemarked — balanceindtægt netto. */
export function Noegletal({ a, b }: { a: Pakke; b: Pakke }) {
    const sa = a.samlet, sb = b.samlet;
    const heltal = { factor: 1, prefix: "", decimals: 0 };
    const el = energiSkala([sa.el_forbrug_mwh, sb.el_forbrug_mwh], ENERGI_TABEL);
    // Runde 15 (mail 1): et par, der ikke er direkte sammenligneligt, får ingen godt/dårligt-farve — alle ΔRef er neutrale.
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    const pol = (p: number) => (dom.status === "ja" ? p : 0);
    // Fund 4E: er udledningen ikke opgjort i en af kørslerne (fossil enhed med emissionsfaktor 0), vises intet CO₂-tal
    // og intet ΔRef — hverken "0 t" eller en ændring, der kun kommer fra de enheder, modellen talte med.
    const co2a = co2Opgoerelse(a.input ?? [], sa), co2b = co2Opgoerelse(b.input ?? [], sb);
    const co2Opgjort = co2a.opgjort && co2b.opgjort;
    // Den side, grunden læses af: en sikker mangel ("ikke opgjort") går forud for en ukendt (gennemgangens fund 8).
    const co2Mangel = [co2b, co2a].find((x) => x.status === "ikke_opgjort") ?? [co2b, co2a].find((x) => !x.opgjort);
    const tal_: Noegletal[] = [
        {
            navn: "Driftsomkostning", enhed: "t.kr.", ref: objektiv(a), scen: objektiv(b), skala: TKR, polaritet: pol(-1),
            definition: "Objektivet: brændsel, el, tariffer, afgifter, D&V og starter minus elsalg og balanceindtægt, hele perioden.",
        },
        co2Opgjort
            ? { navn: "CO₂-udledning", enhed: "t", ref: sa.co2_ton, scen: sb.co2_ton, skala: heltal, polaritet: pol(-1) }
            : { navn: "CO₂-udledning", enhed: `t: ${co2Mangel ? co2Etiket(co2Mangel) : "ikke opgjort"}`, ref: null, scen: null, skala: heltal, polaritet: 0, definition: co2Mangel?.grund ?? undefined },
        {
            // Kortets tal har højst 4 heltalscifre (IBCS.md §3): GWh, når et helårs elforbrug ellers får 5 cifre.
            navn: "Elforbrug", enhed: `${el.enhed} el`, ref: sa.el_forbrug_mwh, scen: sb.el_forbrug_mwh, skala: el.skala, polaritet: 0,
            definition: "El til varmepumper og elkedler. Neutral: virkningen står i driftsomkostningen.",
        },
        ...(sa.balance || sb.balance ? [{ navn: "Balanceindtægt netto", enhed: "t.kr.", ref: sa.balance?.i_alt.netto ?? null, scen: sb.balance?.i_alt.netto ?? null, skala: TKR, polaritet: pol(1), relativ: false }] : []),
    ];
    const co2Fod_ = co2Opgjort ? "" : ` CO₂-udledning: ${co2Mangel?.grund} (appens egen antagelse).`;
    if (dom.status === "ukendt") {
        // Fund E: begge værdier, hver i sin kolonne med kørslens egen periode — intet ΔRef og intet ΔRef%.
        const rk: (readonly [string, string, string])[] = [
            ["Driftsomkostning (t.kr.)", tkr(objektiv(a)), tkr(objektiv(b))],
            co2Opgjort ? ["CO₂-udledning (t)", ellers(sa.co2_ton, tal), ellers(sb.co2_ton, tal)] : ["CO₂-udledning", co2Etiket(co2a), co2Etiket(co2b)],
            [`Elforbrug (${el.enhed} el)`, ellers(sa.el_forbrug_mwh, (v) => formatValue(v, el.skala)), ellers(sb.el_forbrug_mwh, (v) => formatValue(v, el.skala))],
            ...(sa.balance || sb.balance ? [["Balanceindtægt netto (t.kr.)", tkr(sa.balance?.i_alt.netto), tkr(sb.balance?.i_alt.netto)] as const] : []),
        ];
        return (
            <Kort titel="Nøgletal" afgraensning="reference og scenarie side om side" budskab={`${dom.tekst} ${ikkeEtResultat(dom)}`}
                fod={`${UDEN_DELTA}${co2Fod_}`}>
                <Tabel rækker={rk} nøgle={(r) => r[0]} kolonner={[
                    { navn: "Nøgletal", vis: (r) => r[0] },
                    { navn: medPeriode("Reference", a), vis: (r) => r[1], tal: true },
                    { navn: medPeriode("Scenarie", b), vis: (r) => r[2], tal: true },
                ]} />
            </Kort>
        );
    }
    const d = difference(a.k, b.k);
    const co2 = !co2Opgjort ? (co2Mangel?.status === "ukendt" ? "; CO₂-udledningen kan ikke afgøres" : "; CO₂-udledningen er ikke opgjort") : sa.co2_ton != null && sb.co2_ton != null ? `; CO₂ ${medFortegn(sb.co2_ton - sa.co2_ton)} t` : "";
    const co2Fod = co2Opgjort ? "" : ` CO₂-udledning: ${co2Mangel?.grund} (appens egen antagelse).`;
    const budskab = dom.status !== "ja" ? `${dom.tekst} ${ikkeEtResultat(dom)}`
        : d
            ? `Scenariet koster ${tkr(Math.abs(d.delta))} t.kr. ${d.delta > 0 ? "mere" : d.delta < 0 ? "mindre" : "det samme"} end referencen${co2}.`
            : "Mindst én af kørslerne mangler et objektiv.";
    return (
        <Kort titel="Nøgletal" afgraensning="Scen med ΔRef og ΔRef%" budskab={budskab}
            fod={dom.status === "ja"
                ? `Værdien er scenariets; ΔRef = scenarie − reference. Grøn = bedre, rød = dårligere, blå = neutral; et ΔRef, der afrundes til 0, har ingen farve. ΔRef% er N/A, når referencen er 0.${co2Fod}`
                : `Værdien er scenariets; ΔRef = scenarie − reference. Alle ΔRef er neutrale (blå): ${dom.status === "nej" ? "kørslerne er ikke direkte sammenlignelige" : "det kan ikke afgøres, om kørslerne kan sammenlignes"}, så et ΔRef er hverken bedre eller dårligere. ΔRef% er N/A, når referencen er 0.${co2Fod}`}>
            <NoegletalKort tal={tal_} fremhaev={dom.status === "ja" ? "Driftsomkostning" : undefined} />
        </Kort>
    );
}

/** Vandfaldet (spec v1): hvad forklarer ΔRef på driftsomkostningen. */
export function Vandfald({ a, b }: { a: Pakke; b: Pakke }) {
    const legacy = [a, b].some((p) => (p.samlet.balance != null) && balanceMetode(p.input) === "legacy");
    const bro = omkostningsBro(a.samlet, b.samlet, objektiv(a), objektiv(b), legacy);
    const største = bro ? [...bro.steps].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0] : undefined;
    // Runde 15 (mail 1): trinene er neutrale, når parret ikke er direkte sammenligneligt (rød/grøn ville være en dom).
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    if (dom.status === "ukendt") {
        // Fund E: vandfaldet deler et ΔRef op i poster. Uden et ΔRef er der intet at dele op — og intet "op = dyrere".
        return (
            <Kort titel="Hvad forklarer forskellen i driftsomkostning" afgraensning="vises ikke"
                budskab={`${dom.tekst} Der regnes ingen differens, så der er ingen poster at vise.`}
                fod="Vandfaldet deler en differens i driftsomkostning op i poster. De to kørslers egne tal står i kortet Nøgletal." />
        );
    }
    const budskab = !bro || !største ? "Mindst én af kørslerne mangler et objektiv."
        : dom.status !== "ja" ? `${dom.tekst} Posterne viser, hvor de to driftsomkostninger er forskellige, ikke hvad scenariet koster eller sparer.`
            : `Største post: ${største.label.charAt(0).toLowerCase()}${største.label.slice(1)} ${medFortegn(største.delta / 1000, (v) => dec(v, 1))} t.kr.`;
    return (
        <Kort titel="Hvad forklarer Δ driftsomkostning" afgraensning={`${bro ? vandfaldSkala(bro).enhed : "t.kr."}, Ref → Scen`} budskab={budskab}
            // Gennemgangens fund 4: fodnoten følger dommen — "rød" kun, når trinene faktisk er farvet.
            fod={`${dom.status === "ja" ? "Trinene er i omkostningsfortegn (op = dyrere = rød)." : "Trinene er i omkostningsfortegn (op = dyrere) og neutrale: kørslerne er ikke direkte sammenlignelige, så et trin er hverken godt eller dårligt."} Elsalg og balanceindtægt er indtægter, så mindre salg tæller som en omkostning. 'Brændsel, CO₂-kvoter, D&V, start m.m.' er resten: ΔRef minus de poster, kørslerne gemmer hver for sig: brændsel og CO₂-kvoter gemmes ikke pr. kørsel (de indgår i modellens objektiv, src/model.py:93-110). Ved balanceringsmetoden legacy er modellens brutto = netto; den sparede tarif og afgift står da i resten. Mangler en post i den ene kørsel, fordeles den ikke: den står i resten med navn og '(ukendt)'.`}>
            {bro && <OmkostningsVandfald bro={bro} neutral={dom.status !== "ja"} />}
        </Kort>
    );
}

function ToKoersler({ a, b }: { a: Pakke; b: Pakke }) {
    const rk = [["Reference", a], ["Scenarie", b]] as const;
    const ga = absolutGab(a.k), gb = absolutGab(b.k);
    return (
        <Kort titel="De to kørsler" afgraensning="driftsomkostning og usikkerhed"
            budskab={`Opnået gab: reference ${gabTekst(ga)}, scenarie ${gabTekst(gb)}.`}>
            <Tabel rækker={rk} nøgle={(r) => r[0]} kolonner={[
                { navn: "Rolle", vis: (r) => r[0] },
                { navn: "Kørsel", vis: (r) => <KoerselLink id={r[1].k.id}>{r[1].scenarie?.navn ?? r[1].k.id.slice(0, 8)}</KoerselLink> },
                // Samme kilde som nøgletalskortet: det præcise objektiv, manifestets afrundede tal kun som nødløsning (mail 2).
                { navn: "Driftsomkostning (t.kr.)", vis: (r) => tkr(objektiv(r[1])), tal: true },
                { navn: "Højst for højt (t.kr.)", vis: (r) => { const g = absolutGab(r[1].k); return g.kr === null ? "ukendt" : tkr(g.kr); }, tal: true },
                { navn: "Status", vis: (r) => r[1].k.solve_status ?? "–" },
            ]} />
        </Kort>
    );
}

// ---------------------------------------------------------------- hvad ændrede sig

export function InputForskel({ a, b }: { a: Pakke; b: Pakke }) {
    // E10 (break-ui): mangler en kørsel sit frosne input, blev hver værdi i den anden en "forskel" — 238 rækker med
    // "Modelversion (frosset): undefin" og "Periodens slut: undefined". Tilstanden bør ikke opstå (arbejderen skriver
    // inputtet), men gør den det, er den ÉN tilstand, ikke en tabel.
    const uden = [!a.input?.length ? "Referencen" : null, !b.input?.length ? "Scenariet" : null].filter((x): x is string => x !== null);
    if (uden.length) {
        return (
            <Kort titel="Hvad blev ændret" afgraensning="frosset input, reference → scenarie"
                budskab={`${uden.join(" og ")} har intet frosset input, så det kan ikke vises, hvad der blev ændret.`}
                fod="Det frosne input skrives, når kørslen bestilles. En kørsel uden er fra før det blev gemt, eller dens input er ikke læst.">
                <Tom>Ingen sammenligning af input.</Tom>
            </Kort>
        );
    }
    const diff = inputDiff(a.input, b.input);
    const tanke = diff.some((x) => /^storage\.[^.]+\.enabled$/.test(x.sti));
    const budskab = diff.length === 0 ? "Det frosne input er ens. Forskelle i resultatet er solverstøj eller miljø."
        : `${diff.length} værdi${diff.length > 1 ? "er" : ""} afviger: ${diff.slice(0, 2).map((x) => aendringTekst(x.sti, x.a, x.b).replace(/^./, (c) => c.toLowerCase())).join("; ")}${diff.length > 2 ? " …" : ""}.`;
    return (
        <Kort titel="Hvad blev ændret" afgraensning="frosset input, reference → scenarie" budskab={budskab}
            fod={tanke ? forbehold("ved sammenligning med og uden tank") : "Sammenlignet på det effektive input (værkets værdier overskrevet af kørslens ændringer)."}>
            <Tabel rækker={diff} nøgle={(x) => x.sti} tom="Ingen forskelle." kolonner={[
                { navn: "Ændring", vis: (x) => aendringTekst(x.sti, x.a, x.b) },
                { navn: "Sti", vis: (x) => <span className="fjv-a-tag">{x.sti}</span> },
                { navn: "Reference", vis: (x) => <span className="fjv-a-tag">{x.a ?? "—"}</span> },
                { navn: "Scenarie", vis: (x) => <span className="fjv-a-tag">{x.b ?? "—"}</span> },
            ]} />
        </Kort>
    );
}

export function Produktion({ a, b }: { a: Pakke; b: Pakke }) {
    const v = produktionsvarians(a.samlet.enheder, b.samlet.enheder);
    const kendt = v.filter(kendtDelta);   // Codex K9 F1: en ukendt Δ indgår hverken i budskab eller fremhævning
    const ned = [...kendt].sort((x, y) => x.delta - y.delta)[0], op = [...kendt].sort((x, y) => y.delta - x.delta)[0];
    const dele = [op && op.delta > 0.5 ? `${op.navn} producerer ${energi(op.delta)} mere` : "", ned && ned.delta < -0.5 ? `${ned.navn} ${energi(-ned.delta)} mindre` : ""].filter(Boolean);
    const budskab = dele.length === 0 ? "Enhedsfordelingen er den samme i begge kørsler." : `I scenariet ${dele.join(" og ")}.`;
    const ea = new Map(a.samlet.enheder.map((e) => [e.navn, e])), eb = new Map(b.samlet.enheder.map((e) => [e.navn, e]));
    const rækker = [...v].sort(varianseOrden);
    const fremhaev = [...kendt].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0];
    const andelDelta = (x: (typeof v)[number]) => {
        const pa = ea.get(x.navn)?.andel_pct, pb = eb.get(x.navn)?.andel_pct;
        return pa == null || pb == null ? null : pb - pa;
    };
    const PP = { factor: 1, prefix: "", decimals: 1 };
    // Fund E: kortet spørger dommen. Kun et direkte sammenligneligt par får farvevalget (Retning/Heatmap); før farvede
    // det et ΔRef grønt eller rødt efter fortegn, også når parret ikke kunne sammenlignes.
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    const valgt = useVisning("delta"), saet = useFarvesaet();
    const vis = dom.status === "ja" ? valgt : "ingen";
    const maks = useHeatMaks("Δpp·andel", skalaMaks(rækker.map(andelDelta)));
    const art = { slags: "delta", polaritet: 0, saet } as const;
    if (dom.status === "ukendt") {
        const E = energiSkala(rækker.flatMap((x) => [x.a, x.b]), ENERGI_TABEL);
        return (
            <Kort titel="Varmeproduktion pr. enhed" afgraensning={`hele perioden · Ref og Scen, ${E.enhed}`}
                budskab={`${dom.tekst} Produktionen i de to kørsler står side om side.`}
                fod={`${UDEN_DELTA} Andel er enhedens del af kørslens egen varmeproduktion. Andel og driftstimer hører til samme kørsel og periode som kolonnen med samme rolle.`}>
                <Tabel rækker={rækker} nøgle={(x) => x.navn} kolonner={[
                    { navn: "Enhed", vis: (x) => x.navn },
                    // P3-2: niveaukolonnerne bærer kørslens EGEN periode — "Ref" og "Scen" alene siger ikke, at de kan være to perioder.
                    { navn: `${medPeriode("Ref", a)} (${E.enhed})`, vis: (x) => ellers(x.a, (z) => formatValue(z, E.skala)), tal: true },
                    { navn: `${medPeriode("Scen", b)} (${E.enhed})`, vis: (x) => ellers(x.b, (z) => formatValue(z, E.skala)), tal: true },
                    { navn: "Andel Ref", vis: (x) => ellers(ea.get(x.navn)?.andel_pct, (z) => `${dec(z, 1)} %`), tal: true },
                    { navn: "Andel Scen", vis: (x) => ellers(eb.get(x.navn)?.andel_pct, (z) => `${dec(z, 1)} %`), tal: true },
                    { navn: "Driftstimer Ref", vis: (x) => ellers(ea.get(x.navn)?.driftstimer, tal), tal: true },
                    { navn: "Driftstimer Scen", vis: (x) => ellers(eb.get(x.navn)?.driftstimer, tal), tal: true },
                ]} />
            </Kort>
        );
    }
    // Farvevalget gælder hele kortet (runde 11): under Retning og Heatmap tegner grafen ΔRef og ΔRef% i farvesættets
    // pol (ét trin); under Ingen er de neutrale (blå) som i IBCS. Tabellens legende nævner kun trinene — farverne står én gang.
    const legende = vis === "heatmap" ? forklaring(vis, art, [["", maks, `${dec(maks, 1)} pp`]]) : "";
    const farver = dom.status !== "ja" ? NEUTRAL_NEJ : vis === "ingen"
        ? "Afvigelserne er neutrale (blå): at en enhed producerer mere, er hverken godt eller skidt: virkningen står i Δ driftsomkostning."
        : `Farvevalget gælder hele kortet. ${FARVENAVNE[saet][0]}; virkningen står i Δ driftsomkostning. ${vis === "heatmap" ? "Grafen har ét trin (søjlens længde er størrelsen); tabellens celler har fem." : "Graf og tabeltal har samme farve for samme fortegn."}`;
    return (
        <Kort titel="Varmeproduktion pr. enhed" afgraensning="hele perioden · Ref og Scen, ΔRef, ΔRef%" budskab={budskab}
            handling={dom.status === "ja" ? <FarveValg slags="delta" /> : undefined}
            fod={`Ref = omrids (reference), Scen = fyldt (scenarie), ΔRef = scenarie − reference på samme skala; ΔRef% med én decimal, N/A når referencen er 0. ${farver} Tabellen viser andel og driftstimer, som grafen ikke viser.${legende ? ` Tabellens ΔRef andel: ${legende.replace(/^[^;]*; jo/, "jo")}` : ""}`}>
            <ProduktionMod varians={v} fremhaev={fremhaev && Math.abs(fremhaev.delta) > 0.5 ? fremhaev.navn : undefined}
                farve={vis === "ingen" ? undefined : (x) => grafFarve(vis, art, x)} />
            <Tabel rækker={rækker} nøgle={(x) => x.navn} kolonner={[
                { navn: "Enhed", vis: (x) => x.navn },
                { navn: "Andel Ref", vis: (x) => ellers(ea.get(x.navn)?.andel_pct, (z) => `${dec(z, 1)} %`), tal: true },
                { navn: "Andel Scen", vis: (x) => ellers(eb.get(x.navn)?.andel_pct, (z) => `${dec(z, 1)} %`), tal: true },
                {
                    navn: "ΔRef andel (pp)", tal: true,
                    farve: (x) => farvning(vis, andelDelta(x), art, maks, PP),
                    vis: (x) => {
                        const dd = andelDelta(x);
                        return dd == null ? "–" : <DeltaTal v={dd} polaritet={0} skala={PP} arv={farverTeksten(vis, art)} />;
                    },
                },
                { navn: "Driftstimer Ref", vis: (x) => ellers(ea.get(x.navn)?.driftstimer, tal), tal: true },
                { navn: "Driftstimer Scen", vis: (x) => ellers(eb.get(x.navn)?.driftstimer, tal), tal: true },
            ]} />
        </Kort>
    );
}

export function MaanedDelta({ a, b }: { a: Pakke; b: Pakke }) {
    const ta = a.maaneder, tb = b.maaneder;
    const måneder = [...new Set([...ta.maaneder, ...tb.maaneder])].sort();
    const enheder = [...new Set([...ta.objekter("produktion_gwh"), ...tb.objekter("produktion_gwh")])];
    // Rækkerne i samme rækkefølge som grafen ovenfor (scenariets produktion, største først).
    enheder.sort((x, y) => (tb.periode(y, "produktion_gwh") ?? 0) - (tb.periode(x, "produktion_gwh") ?? 0) || x.localeCompare(y));
    // Codex K9 F1: en enhed, kørslen ikke har, og en måned uden for kørslens periode er fraværende (undefined) og
    // tæller 0 over for en kendt værdi. En manglende måling for en enhed, kørslen HAR, er ukendt (null): så er Δ ukendt.
    const måling = (t: typeof ta, m: string, e: string | null, felt: string): number | null | undefined => {
        if ((m !== "periode" && !t.maaneder.includes(m)) || (e !== null && !t.objekter(felt).includes(e))) return undefined;
        return m === "periode" ? t.periode(e, felt) : t.vaerdi(m, e, felt);
    };
    // MWh som resten af siden (GWh × 1.000): én enhed for varmeproduktion på hele siden.
    const d = (m: string, e: string | null) => {
        const felt = e === null ? "varmebehov_gwh" : "produktion_gwh";
        const va = måling(ta, m, e, felt), vb = måling(tb, m, e, felt);
        return va === null || vb === null || (va === undefined && vb === undefined) ? null : ((vb ?? 0) - (va ?? 0)) * 1000;
    };
    const kolonner = [...måneder, "periode"];
    // Ét præfiks for hele tabellen (måneder og 'Hele perioden') og budskabet, højst 4 heltalscifre (IBCS.md §3): GWh,
    // når MWh ellers får 5 cifre — samme regel som graferne (energiSkala).
    const E = energiSkala(kolonner.flatMap((m) => [...enheder, null].map((e) => d(m, e))), ENERGI_TABEL);
    const en = (v: number) => `${formatValue(v, E.skala)} ${E.enhed}`;
    const flyt = måneder.map((m) => [m, enheder.reduce((sum, e) => sum + Math.abs(d(m, e) ?? 0), 0) / 2] as const).sort((x, y) => y[1] - x[1]);
    const budskab = måneder.length === 0 ? "Ingen månedstal."
        : flyt[0][1] < 0.5 ? "Ingen produktion flytter mellem enhederne i nogen måned."
            : `Mest flytning i ${maanedKort(flyt[0][0])}: ${en(flyt[0][1])} skifter enhed.`;
    // Heatmap (IBCS.md §8): én skala for månedscellerne og én for 'Hele perioden' (delt med lagertabellens ΔMWh), så
    // totalen ikke vasker månederne ud. Varmebehovet står i samme MWh og deler månedernes skala.
    const rækker = [...enheder, VARMEBEHOV];
    const celle = (m: string, e: string) => d(m, e === VARMEBEHOV ? null : e);
    // Fund E: kortet spørger dommen (se Produktion).
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    const valgt = useVisning("delta"), saet = useFarvesaet();
    const vis = dom.status === "ja" ? valgt : "ingen";
    const maksM = useHeatMaks("ΔMWh·måned", skalaMaks(måneder.flatMap((m) => rækker.map((e) => celle(m, e)))));
    const maksP = useHeatMaks("ΔMWh·periode", skalaMaks(rækker.map((e) => celle("periode", e))));
    const art = { slags: "delta", polaritet: 0, saet } as const;
    const legende = forklaring(vis, art, [["månederne", maksM, en(maksM)], ["hele perioden", maksP, en(maksP)]]);
    if (dom.status === "ukendt") {
        // Hele kortet er et ΔRef pr. måned; uden det henvises til niveauet (sammensætningen i Ref og Scen) ovenfor.
        return (
            <Kort titel="Måned for måned" afgraensning="varmeproduktion pr. enhed og måned, uden differens"
                budskab={`${dom.tekst} Der regnes ingen differens pr. måned; sammensætningen pr. måned i de to kørsler står i kortet ovenfor.`} />
        );
    }
    return (
        <Kort titel="Måned for måned" afgraensning={`ΔRef = Scen − Ref, varmeproduktion i ${E.enhed} pr. enhed og måned`} budskab={budskab}
            handling={dom.status === "ja" ? <FarveValg slags="delta" /> : undefined}
            fod={`ΔRef = scenarie − reference${vis === "ingen" ? ", neutral (blå)" : ""}. ${dom.status === "nej" ? `${NEUTRAL_NEJ} ` : ""}${legende ? `${legende} ` : ""}'Hele perioden' er differensen mellem de to kørslers periode-rækker (regnet på de fulde tidsserier), ikke summen af månederne.`}>
            <Tabel rækker={rækker} nøgle={(e) => e} kolonner={[
                { navn: "Enhed", vis: (e) => (e === VARMEBEHOV ? <span className="fjv-a-svag">Varmebehov</span> : e) },
                ...kolonner.map((m) => ({
                    navn: m === "periode" ? "Hele perioden" : maanedKort(m), tal: true,
                    farve: (e: string) => farvning(vis, celle(m, e), art, m === "periode" ? maksP : maksM, E.skala),
                    vis: (e: string) => {
                        const t = <DeltaTal v={celle(m, e)} polaritet={0} skala={E.skala} arv={farverTeksten(vis, art)} />;
                        return m === "periode" ? <strong>{t}</strong> : t;
                    },
                })),
            ]} />
        </Kort>
    );
}

/** Rækkenøgle for varmebehovet i månedstabellen (kan ikke kollidere med et enhedsnavn: modellens navne er [a-z0-9_]). */
const VARMEBEHOV = "Varmebehov ";

export function BalanceDelta({ a, b }: { a: Pakke; b: Pakke }) {
    const ba = a.samlet.balance, bb = b.samlet.balance;
    const rk = ba || bb ? balanceDelta(ba, bb, balanceKolonner([a.k.model_commit, b.k.model_commit])) : [];   // K7-F2
    // Heatmap: 'I alt'-rækkerne har deres egen skala, så summen ikke vasker produkterne ud (IBCS.md §8). Balanceindtægt:
    // op = godt (polaritet +1): farvesættets godt/dårligt (grøn/blå = godt, rød = dårligt; Neutral: temaets god/dårlig). Hooks før den tidlige retur.
    // Fund E: kortet spørger dommen (se Produktion).
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    const valgt = useVisning("delta"), saet = useFarvesaet();
    const vis = dom.status === "ja" ? valgt : "ingen";
    const maksP = useHeatMaks("Δt.kr.·balance", skalaMaks(rk.filter((r) => r.marked !== "I alt").map((r) => r.delta)));
    const maksI = useHeatMaks("Δt.kr.·balance i alt", skalaMaks(rk.filter((r) => r.marked === "I alt").map((r) => r.delta)));
    if (!ba && !bb) {
        return <Kort titel="Balancemarked" afgraensning="aFRR og mFRR" budskab="Ingen af kørslerne er regnet med balancemarked." />;
    }
    const forskel = balanceForskel(a, b);
    const dNetto = ba?.i_alt.netto != null && bb?.i_alt.netto != null ? bb.i_alt.netto - ba.i_alt.netto : null;
    const sporer = [...new Set([...(ba ? [spor(a.input)] : []), ...(bb ? [spor(b.input)] : [])])];
    if (dom.status === "ukendt") {
        // Fund E: egen tekst for MANGLENDE grundlag. Før: "kørslerne afviger også i modelversion" om en modelversion,
        // der ikke kendes — og en "balancemarkedets værdi"-lignende omkostningsforskel i samme sætning.
        const kun = ba && !bb ? "Kun referencen er regnet med balancemarked. " : bb && !ba ? "Kun scenariet er regnet med balancemarked. " : "";
        return (
            <Kort titel="Balancemarked" afgraensning="pr. marked og produkt, t.kr." budskab={`${kun}${dom.tekst} Balancetallene står side om side, uden differens.`}
                fod={<>{forbehold("altid ved balancetal")} {sporer.includes("A") ? SPOR_A_FORBEHOLD : ""} {sporer.includes("B") ? SPOR_B_FORBEHOLD : ""} Netto og brutto lægges aldrig sammen. {UDEN_DELTA}</>}>
                <div className="fjv-a-raekke">{sporer.map((s) => <SporMaerke key={s} spor={s} />)}</div>
                <Tabel rækker={rk} nøgle={(r) => `${r.marked}|${r.felt}`} kolonner={[
                    { navn: "Marked", vis: (r) => (r.marked === "I alt" ? <strong>I alt</strong> : r.marked) },
                    { navn: "Produkt", vis: (r) => r.etiket },
                    { navn: `${medPeriode("Ref", a)} (t.kr.)`, vis: (r) => tkr(r.a), tal: true },      // P3-2: hver sin periode
                    { navn: `${medPeriode("Scen", b)} (t.kr.)`, vis: (r) => tkr(r.b), tal: true },
                ]} />
            </Kort>
        );
    }
    // Ved "nej": kun det, der FAKTISK afviger, kaldes en afvigelse — et felt, der ikke kendes, er ikke forskelligt.
    const ukendteNavne = new Set(dom.afvigelser.filter((x) => x.alvor === "ukendt").map((x) => x.navn));
    const afvigende = forskel?.type === "blandet" ? forskel.grunde.filter((g) => !ukendteNavne.has(g)) : [];
    const hvem = (m: "a" | "b") => (m === "b" ? "scenariet" : "referencen");
    // Codex K3-N3: "balancemarkedets værdi" kun når balanceringen er den eneste forskel.
    const grund = (g: string) => (g.includes(".") ? (() => { const f = feltInfo(g); return `${f.etiket.toLowerCase()}${f.objekt ? ` (${f.objekt})` : ""}`; })() : g.toLowerCase());
    const budskab = forskel?.type === "vaerdi"
        ? `Kun ${hvem(forskel.med)} har balancemarked, og det er den eneste forskel. Balancemarkedets værdi: ${tkr(forskel.vaerdi)} t.kr.; se Δ driftsomkostning; indtægten nedenfor er ikke værdien.`
        : forskel?.type === "blandet"
            ? `Kun ${hvem(forskel.med)} har balancemarked, men kørslerne afviger også i ${afvigende.slice(0, 3).map(grund).join(", ")}${afvigende.length > 3 ? " med flere" : ""}. Δ driftsomkostning (${medFortegn((forskel.med === "b" ? -forskel.vaerdi : forskel.vaerdi) / 1000, (v) => dec(v, 1))} t.kr.) er en samlet omkostningsforskel med flere ændringer, ikke balancemarkedets værdi.`
            : dNetto !== null ? `ΔRef balanceindtægt netto ${medFortegn(dNetto / 1000, (v) => dec(v, 1))} t.kr.` : "Balancetallene kan ikke stilles op mod hinanden.";
    // Runde 15 (mail 1): ingen godt/dårligt-farve på balancetallene, når parret ikke er direkte sammenligneligt.
    const polaritet = dom.status === "ja" ? 1 : 0;
    const art = { slags: "delta", polaritet, saet } as const;
    const legende = forklaring(vis, art, [["markederne", maksP, `${tkr(maksP)} t.kr.`], ["I alt", maksI, `${tkr(maksI)} t.kr.`]]);
    return (
        <Kort titel="Balancemarked" afgraensning="pr. marked og produkt, t.kr." budskab={budskab}
            handling={dom.status === "ja" && rk.some((r) => r.delta != null) ? <FarveValg slags="delta" /> : undefined}
            fod={<>{forbehold("altid ved balancetal")} {sporer.includes("A") ? SPOR_A_FORBEHOLD : ""} {sporer.includes("B") ? SPOR_B_FORBEHOLD : ""} Netto og brutto lægges aldrig sammen. Δ vises kun, når begge kørsler har tallet.{dom.status === "nej" ? ` ${NEUTRAL_NEJ}` : ""}{legende ? ` ΔRef: ${legende.charAt(0).toLowerCase()}${legende.slice(1)}` : ""}</>}>
            <div className="fjv-a-raekke">{sporer.map((s) => <SporMaerke key={s} spor={s} />)}</div>
            <Tabel rækker={rk} nøgle={(r) => `${r.marked}|${r.felt}`} kolonner={[
                { navn: "Marked", vis: (r) => (r.marked === "I alt" ? <strong>I alt</strong> : r.marked) },
                { navn: "Produkt", vis: (r) => r.etiket },
                { navn: "Ref (t.kr.)", vis: (r) => tkr(r.a), tal: true },
                { navn: "Scen (t.kr.)", vis: (r) => tkr(r.b), tal: true },
                {
                    navn: "ΔRef", tal: true, farve: (r) => farvning(vis, r.delta, art, r.marked === "I alt" ? maksI : maksP, TKR),
                    vis: (r) => <DeltaTal v={r.delta} polaritet={polaritet} arv={farverTeksten(vis, art)} />,
                },
            ]} />
        </Kort>
    );
}

export function LagerDelta({ a, b }: { a: Pakke; b: Pakke }) {
    const navne = [...new Set([...a.samlet.lagre.map((l) => l.navn), ...b.samlet.lagre.map((l) => l.navn)])].sort();
    const la = new Map(a.samlet.lagre.map((l) => [l.navn, l])), lb = new Map(b.samlet.lagre.map((l) => [l.navn, l]));
    const kunA = navne.filter((n) => la.has(n) && !lb.has(n)), kunB = navne.filter((n) => lb.has(n) && !la.has(n));
    const budskab = navne.length === 0 ? "Ingen af kørslerne har aktive lagre."
        : kunA.length ? `Scenariet kører uden ${kunA.join(" og ")}.` : kunB.length ? `Scenariet har ${kunB.join(" og ")}, som referencen ikke har.`
            : "Samme lagre i begge kørsler.";
    // Codex K9 F1: et lager, kørslen ikke har ("slået fra"), tæller 0; en ukendt afladning for et lager, den har, gør Δ ukendt.
    const afladet = (m: typeof la, n: string) => (m.has(n) ? m.get(n)!.afladet_mwh : 0);
    const dl = (n: string) => { const x = afladet(la, n), y = afladet(lb, n); return x == null || y == null ? null : y - x; };
    // Runde 15 (iagttagelse 3.7): med flere lagre er fordelingen mellem dem ikke entydig, så tabellen får en sumrække
    // ("Alle lagre") og forbeholdet. Summen er ukendt, hvis ét lagers tal er ukendt — aldrig "resten".
    const flere = a.samlet.lagre.length > 1 || b.samlet.lagre.length > 1;
    const sum = (m: typeof la) => { let s = 0; for (const l of m.values()) { if (l.afladet_mwh == null) return null; s += l.afladet_mwh; } return s; };
    const sa = sum(la), sb = sum(lb), sd = sa == null || sb == null ? null : sb - sa;
    const ALLE = "Alle lagre ";   // rækkenøgle; kan ikke kollidere med et lagernavn (modellens navne er [a-z0-9_])
    const rækker = flere ? [...navne, ALLE] : navne;
    // Ét præfiks for tabellen, højst 4 heltalscifre (IBCS.md §3): et helårs afladning er > 10.000 MWh.
    const E = energiSkala([...navne.flatMap((n) => [la.get(n)?.afladet_mwh, lb.get(n)?.afladet_mwh, dl(n)]), ...(flere ? [sa, sb, sd] : [])], ENERGI_TABEL);
    const en = (v: number) => formatValue(v, E.skala);
    // Samme MWh-skala som månedstabellens 'Hele perioden' (begge er periodens ΔRef i MWh; IBCS.md §8).
    // Fund E: kortet spørger dommen (se Produktion).
    const dom = sammenlignelighedsDom(a.profil, b.profil);
    const valgt = useVisning("delta"), saet = useFarvesaet();
    const vis = dom.status === "ja" ? valgt : "ingen";
    const maks = useHeatMaks("ΔMWh·periode", skalaMaks(navne.map(dl)));
    const art = { slags: "delta", polaritet: 0, saet } as const;
    const legende = forklaring(vis, art, [["", maks, `${en(maks)} ${E.enhed}, samme skala som månedstabellens 'Hele perioden'`]]);
    return (
        <Kort titel="Lager" afgraensning={`afladet energi, ${E.enhed}`} budskab={dom.status === "ukendt" ? `${budskab} ${dom.tekst}` : budskab}
            handling={dom.status === "ja" && navne.length ? <FarveValg slags="delta" /> : undefined}
            fod={`${dom.status === "ukendt" ? `${UDEN_DELTA} ` : dom.status === "nej" ? `${NEUTRAL_NEJ} ` : ""}${kunA.length || kunB.length ? forbehold("ved sammenligning med og uden tank") : "Niveau ved start er indholdet efter modellens første interval (før modelversion eef950a: låst til startindholdet, med ubundet lagerbalance)."}${flere ? ` ${FLERE_LAGRE_FORBEHOLD}` : ""}${legende ? ` ΔRef: ${legende.charAt(0).toLowerCase()}${legende.slice(1)}` : ""}`}>
            <Tabel rækker={rækker} nøgle={(n) => n} tom="Ingen lagre." kolonner={[
                { navn: "Lager", vis: (n) => (n === ALLE ? <strong>Alle lagre</strong> : n) },
                // P3-2: ved en ukendt dom bærer niveaukolonnerne kørslens egen periode.
                { navn: `${dom.status === "ukendt" ? medPeriode("Ref", a) : "Ref"} (${E.enhed})`, vis: (n) => (n === ALLE ? <strong>{ellers(sa, en)}</strong> : la.has(n) ? ellers(la.get(n)!.afladet_mwh, en) : "slået fra"), tal: true },
                { navn: `${dom.status === "ukendt" ? medPeriode("Scen", b) : "Scen"} (${E.enhed})`, vis: (n) => (n === ALLE ? <strong>{ellers(sb, en)}</strong> : lb.has(n) ? ellers(lb.get(n)!.afladet_mwh, en) : "slået fra"), tal: true },
                // Fund E: intet ΔRef ved en ukendt dom — kun de to kørslers egne tal.
                ...(dom.status === "ukendt" ? [] : [{
                    navn: "ΔRef", tal: true, farve: (n: string) => farvning(vis, n === ALLE ? null : dl(n), art, maks, E.skala),
                    vis: (n: string) => (n === ALLE ? <strong><DeltaTal v={sd} polaritet={0} skala={E.skala} /></strong> : <DeltaTal v={dl(n)} polaritet={0} skala={E.skala} arv={farverTeksten(vis, art)} />),
                }]),
            ]} />
        </Kort>
    );
}
