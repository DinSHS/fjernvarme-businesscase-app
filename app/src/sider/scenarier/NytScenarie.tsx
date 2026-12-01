//-----------------------------------------------------------------------
// Nyt scenarie fra et spørgsmål (#/scenarier/nyt[/<værkskode>]).
//
// Værk -> knap (fra viden/knapper.json; kun knapper hvis kraever_stier findes
// i værket) -> appen foreslår BÅDE reference og scenarie med samme periode,
// datakilde og stramt gab -> bekræft -> begge oprettes og bestilles. Findes
// der en sammenlignelig referencekørsel af samme værksrevision, genbruges den.
//-----------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import { DataTilstand, Gitter, Kort, Knap, LinkKnap, Maerke, Side, Tabel, Tom } from "@/components/layout";
import { useKoersler, useKoerselInput, useKoerselStatusAf, useMotor, useScenarier, useVaerker } from "@/lib/data/hooks";
import { læsÉn } from "@/lib/data/laes";
import { bestilKoersel, gemScenarieAendringer, opdaterScenarie, opretScenarie } from "@/lib/data/skriv";
import { erAktiv } from "@/lib/data/koersel-status";
import { opdaterAlt } from "@/lib/data/opdatering";
import { visVaerdi } from "@/lib/data/vaerdi";
import { tal, tidspunkt } from "@/lib/format";
import { periodeTekst as fællesPeriode } from "../analyser/fmt";
import { kvitter } from "@/lib/kvittering";
import { koerselskilde, modelKoersel, type Modelkoersel } from "@/lib/modelspejl";
import { rutehref } from "@/lib/rute";
import { GRAENSER } from "../../../rayfin/data/fjv.constants";
import type { Koersel } from "../../../rayfin/data/Koersel";
import type { OmraadeProps } from "../typer";
import { Felt, Fundliste } from "./faelles";
import { Forloeb } from "./forloeb";
import { enhedAf, gabProcent, rodKode, stiEtiket, useBlade, useVaerketsTidsserier } from "./hjaelp";
import {
    aktivSerie, anvendVarmelast, UDFYLDNING, UDFYLDNING_KILDE, læsVarmelast, maalteMuligheder, standardVarmelastvalg, maaltVarmelastMulig, tjekSolprofil, tjekVarmelast, valgFraNøgle, valgNøgle, varmelastMuligheder, varmelastTekst,
    type TidsserieInfo, type Varmelastvalg,
} from "./varmelast";
import {
    bygPar, forventetFrosset, forventetInput, forventetVarighed, frosset, knapStatus, pinsAf, pinsPasser, knapStyrerBalancering, knapStyrerVarmelast,
    datoTilFelt, feltfejl, feltTilDato, sammeKort, STRAMT_GAB, tjekPeriode, tjekÆndringer, varighedTekst, visningsnavn, værdifelter,
    type Blade, type Forslag, type Fund, type Pins, type Scenariefelter,
    kortNavn,
} from "./logik";
import { parRaekker, somIdagOgÆndret } from "./forslag-logik";
import { saetningFørKørsel } from "./historie";
import { regnetFør, svarTekst } from "./regnet-foer";
import { useKortFrossenProfil } from "@/lib/data/frossen-profil";
import { Spoergsmaalsliste } from "./Spoergsmaalsliste";
import { gemSidsteVaerk, læsSidsteVaerk } from "./sidste-vaerk";
import { periodeFelter, periodeFraRute, type Periodevalg } from "./nyt-rute";
import { opretOgBestilPar, parKvittering, parTekster } from "./par";
import { formPaaAdresse, glemParbestilling, huskAdresse, paraftryk, parbestilling, parplads, saetParbestilling, useParbestilling, type Parbestilling } from "./parbestilling";
import type { Knap as KnapT } from "./viden";
import { ANBEFALET_GAB, FASTE_VINDUER, KNAPPER, SPOERGSMAAL_VISNING } from "./viden.data";

const MAKS_KANDIDATER = 6;
const INGEN_SERIER: readonly TidsserieInfo[] = [];

/** Periodefelterne for siden: egne datoer står i dansk form i felterne og læses her (S8). */
function sidensPeriode(p: Periodevalg): { start: string | null; slut: string | null } {
    if (p.type === "egen") return { start: feltTilDato(p.start) || null, slut: feltTilDato(p.slut) || null };
    return periodeFelter(p);
}

/** Startperioden fra ruten (#/scenarier/nyt/<værk>/<knap>/<periode>, K4-F8); egne datoer vises i dansk form. */
function startPeriode(seg: string | undefined): { valg: Periodevalg; ugyldig?: string } {
    const r = periodeFraRute(seg);
    return r.valg.type === "egen" ? { ...r, valg: { type: "egen", start: datoTilFelt(r.valg.start), slut: datoTilFelt(r.valg.slut) } } : r;
}

/** Effektiv `balancing.activation.settle` for en side: ændringen, ellers værkets. */
function settleRealized(f: Forslag, blade: Blade): boolean {
    const æ = f.aendringer.find((a) => a.type === "set" && a.sti === "balancing.activation.settle");
    return (æ?.vaerdi_json ?? blade.get("balancing.activation.settle")) === '"realized"';
}

/**
 * Perioden i resuméet og Periode-rækken i samme form som scenarieoversigten og Kørsler ("5. jan.–16. jan. 2026 (12 døgn)").
 * Før "05-01-2026 – 16-01-2026" midt i en dansk sætning (slutgennemgangen); felterne, der redigeres, beholder dd-mm-åååå.
 */
function periodeTekst(start: string | undefined, slut: string | undefined, doegn: number | undefined): string {
    if (!start || !slut) return "–";
    return `${fællesPeriode(start, slut)}${doegn ? ` (${Math.round(doegn)} døgn)` : ""}`;
}

/**
 * Find en eksisterende referencekørsel med præcis det frosne input, referencen ville få.
 * Et fast antal hook-kald (MAKS_KANDIDATER), så hook-reglerne holder.
 */
export function useGenbrugeligReference(
    kandidater: readonly Koersel[], forventet: ReadonlyMap<string, string> | undefined, pins: Pins | undefined, pinsHentes: boolean,
): { fundet?: Koersel; pins?: Pins; søger: boolean } {
    const k = kandidater.slice(0, MAKS_KANDIDATER);
    const i0 = useKoerselInput(k[0]?.id), i1 = useKoerselInput(k[1]?.id), i2 = useKoerselInput(k[2]?.id);
    const i3 = useKoerselInput(k[3]?.id), i4 = useKoerselInput(k[4]?.id), i5 = useKoerselInput(k[5]?.id);
    const input = [i0, i1, i2, i3, i4, i5];
    if (!forventet) return { søger: false };
    // Genbrug udsættes, til Motorens pins kendes; kendes de ikke (fejl/tom), genbruges intet.
    if (pinsHentes) return { søger: true };
    if (!pins) return { søger: false };
    let søger = false;
    for (let i = 0; i < k.length; i++) {
        const d = input[i].data;
        // Runde 18: en kandidat, hvis input ikke kunne læses, kan ikke genbruges. Før talte den som "henter stadig", og
        // "Leder efter en referencekørsel …" blev stående med Bekræft deaktiveret.
        if (!d && input[i].fejl) continue;
        if (!d) { søger = true; continue; }
        if (!sammeKort(forventet, frosset(d))) continue;
        // Samme model- og df-data-SHA som en ny kørsel ville få; begge skal kendes (K3-N4, §6b).
        const p = pinsAf(d, k[i]);
        if (!pinsPasser(pins, p)) continue;
        return { fundet: k[i], pins: p, søger: false };
    }
    return { søger };
}

export default function NytScenarie({ sti, gåTil, bruger }: OmraadeProps) {
    const vaerker = useVaerker();
    // Bestillingen (nøgle, fremskridt, status) bor uden for komponenten (parbestilling.ts): ruten er sidens nøgle, så
    // Tilbage og Frem monterer siden på ny — og en bestilling undervejs skal stadig spærre knappen og bruge samme nøgle.
    // Blev der bestilt fra denne adresse, begynder formularen, som den stod, da bestillingen blev sendt.
    const plads = parplads(bruger, sti);
    const [husket] = useState(() => formPaaAdresse(plads));
    const [vaerkKode, setVaerkKode] = useState<string | undefined>(husket ? husket.vaerkKode : sti[1]);
    // Uden værk i adressen: sidst brugte værk, ellers det første (del G, trin 3; fund 4: det første blev valgt stille).
    const [sidste] = useState(læsSidsteVaerk);
    const vaerk = vaerker.data?.find((v) => v.kode === vaerkKode)
        ?? (vaerkKode ? undefined : vaerker.data?.find((v) => v.kode === sidste) ?? vaerker.data?.[0]);
    const vaerkkodeNu = vaerk?.kode;
    useEffect(() => { if (vaerkkodeNu) gemSidsteVaerk(vaerkkodeNu); }, [vaerkkodeNu]);
    const { blade, ...parametre } = useBlade(vaerk?.id);
    const rod = rodKode(vaerk, vaerker.data);
    const vaerkKoersler = useKoersler({ vaerkId: vaerk?.id });
    const iKø = useKoersler({ status: ["koe"] });
    // De pins en ny kørsel får fryses fra Motor (KONTRAKT §6c) — derfor er det dem, en reference skal matche (K3-N4).
    const motor = useMotor();
    const motorPins: Pins | undefined = motor.data ? { model: motor.data.model_commit, data: motor.data.data_commit } : undefined;
    const motorUkendt = motor.data === undefined && !motor.fejl;

    const [knapId, setKnapId] = useState<string | undefined>(husket ? husket.knapId : sti[2]);
    const [valgt, setValgt] = useState<Record<string, string>>(husket?.valgt ?? {});
    const [værdier, setVærdier] = useState<Record<string, string>>(husket?.værdier ?? {});
    const [rutePeriode] = useState(() => startPeriode(sti[3]));
    const [periode, setPeriode] = useState<Periodevalg>(husket?.periode ?? rutePeriode.valg);
    /** Brugerens valg; undefined = modelrepoets kørsel af casen (runde 8: modelrepoet er standarden). */
    const [medBal, setMedBal] = useState<boolean | undefined>(husket?.medBal);
    /** Varmelast for begge kørsler (nøgle fra varmelast.ts; "" = standarden: aktiv serie eller syntetisk). */
    const [varmelast, setVarmelast] = useState<string>(husket?.varmelast ?? "");
    /** "Målt varmelast"-knappens målte serie/fil for scenariet ("" = den første mulighed). */
    const [maalt, setMaalt] = useState<string>(husket?.maalt ?? "");
    const ts = useVaerketsTidsserier(vaerk?.id);
    const serier = ts.data ?? INGEN_SERIER;
    /** Uden serierne kendes "værkets aktive" ikke, og en syntetisk side kunne fryse den aktive serie — vent. */
    const serierHentes = !!vaerk && ts.data === undefined && !ts.fejl;
    // "Målt varmelast" kan også bruge værkets egne gyldige tidsserier (§6d), ikke kun repoets filer.
    const statusser = useMemo(() => (blade ? KNAPPER.map((k) => {
        const st = knapStatus(k, blade, rod);
        if (k.id !== "maalt_varmelast") return { k, st };
        const mulig = maaltVarmelastMulig(k, serier, rod);
        return { k, st: { ...st, mulig, grund: mulig ? undefined : st.grund, valg: [] } };
    }) : undefined), [blade, rod, serier]);
    const valgtKnap = statusser?.find((x) => x.k.id === knapId && x.st.mulig);
    const knap: KnapT | undefined = valgtKnap?.k;

    // Valg: brugerens, hvis det stadig er en mulighed; ellers den første.
    const valgEff = useMemo(() => Object.fromEntries((valgtKnap?.st.valg ?? []).map((v) =>
        [v.pladsholder, v.muligheder.includes(valgt[v.pladsholder]) ? valgt[v.pladsholder] : v.muligheder[0]])), [valgtKnap, valgt]);
    const felter = useMemo(() => (knap && blade ? værdifelter(knap, blade, valgEff) : []), [knap, blade, valgEff]);
    const værdierEff = useMemo(() => Object.fromEntries(felter.map((f) => [f.pladsholder, værdier[f.pladsholder] ?? f.standard])), [felter, værdier]);

    const fællesMul = varmelastMuligheder(serier, rod);
    // Standarden følger modelrepoets kørsel af casen (balancemarked og målt varmelast), medmindre værket har sin egen
    // aktive tidsserie (et bevidst valg på værket) eller brugeren vælger andet.
    const mk = modelKoersel(rod);
    const medBalEff = medBal ?? mk?.med_balancering ?? false;
    const standardVarmelast = standardVarmelastvalg(mk, serier, fællesMul);
    const fællesValg = varmelast ? valgFraNøgle(varmelast) : standardVarmelast;
    const maaltMul = maalteMuligheder(serier, rod);
    const maaltValg = valgFraNøgle(maalt && maaltMul.some((x) => x.nøgle === maalt) ? maalt : maaltMul[0]?.nøgle ?? "syntetisk");
    const par = useMemo((): { par?: { reference: Forslag; scenarie: Forslag }; aftryk?: string; fejl?: string } => {
        if (!knap || !blade) return {};
        try {
            const p = bygPar(knap, blade, valgEff, værdierEff, medBalEff);
            // Varmelasten sættes eksplicit på begge sider (§6d): "målt varmelast" = syntetisk reference mod målt
            // scenarie; alle andre knapper = samme valg på begge sider, så kun knappen er forskellig.
            if (knap.id === "maalt_varmelast") anvendVarmelast(p, { type: "syntetisk" }, maaltValg, serier);
            else anvendVarmelast(p, fællesValg, fællesValg, serier);
            return { par: p, aftryk: paraftryk(p) };
        } catch (e) {
            return { fejl: e instanceof Error ? e.message : String(e) };
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- valgene er afledt af varmelast/maalt/serier, som står her
    }, [knap, blade, valgEff, værdierEff, medBalEff, varmelast, maalt, serier]);

    const pf = sidensPeriode(periode);
    const fælles = { periode_start: pf.start, periode_slut: pf.slut, ...STRAMT_GAB, tidsgraense_s: null };
    const enMedBal = !!par.par && (par.par.reference.felter.med_balancering || par.par.scenarie.felter.med_balancering);
    // Profilernes dækning på hver sides EFFEKTIVE profil (del H, P3.8).
    const profilsider = par.par ? [par.par.reference, par.par.scenarie].map((x) => ({ ændringer: x.aendringer, serier })) : undefined;
    const periodeSvar = blade ? tjekPeriode(pf.start, pf.slut, blade, { medBalancering: enMedBal, sider: profilsider }) : undefined;

    // Bestillingens plads er dens INDHOLD (del E, P2.1) — ikke adressen og ikke denne tegning af siden: samme bruger,
    // værk, spørgsmål, opløste periode og opsætning er samme bestilling, hvordan man end kom hertil.
    // Én klientnøgle pr. brugerhandling og ét fremskridt pr. par: "Prøv igen" fortsætter — også efter Tilbage og Frem.
    // Nøglen sættes sammen her af rene tekster (forslagenes aftryk regnes sammen med parret): et funktionskald med
    // værket og forslagene som argumenter får React Compiler til at opgive komponentens øvrige memoisering.
    const indhold = par.par && vaerk && knap ? `${bruger ?? ""}\n${vaerk.id}\n${knap.id}\n${pf.start}\n${pf.slut}\n${par.aftryk}` : undefined;
    const { skridt, fejl, færdig, sender, påbegyndt } = useParbestilling(indhold);
    /**
     * Et nyt valg med et andet indhold er et nyt par (en anden plads i lageret). Et tryk, der intet ændrer (det allerede
     * valgte spørgsmål), glemmer kun et FÆRDIGT par, så det samme kan bestilles igen. En bestilling undervejs og et
     * uafklaret eller fejlet forsøg glemmes aldrig: næste bekræftelse sender samme nøgle som *Prøv igen*. Del F (Codex
     * P2.1): gentrykket glemte et uafklaret forsøg (503 efter at referencen var oprettet), og en ny bekræftelse gav tre
     * scenarier, tre bestillinger og tre kørsler.
     */
    const nyt = () => { const b = parbestilling(indhold); if (indhold !== undefined && b.færdig && !b.sender) glemParbestilling(indhold); };
    // Et færdigt par vises, til indholdet eller siden forlades: derefter kan samme par bestilles igen (som før, hvor
    // svaret forsvandt med komponenten). Et par, der blev færdigt, mens siden var forladt, vises ved næste besøg.
    useEffect(() => () => { const b = parbestilling(indhold); if (indhold !== undefined && b.færdig && !b.sender) glemParbestilling(indhold); }, [indhold]);

    // Et klik på et spørgsmål flytter fokus til forslagets overskrift (del G, trin 5); piletasterne lader det blive i listen.
    // Overskriften rulles kun frem, hvis den ikke ses: ellers ville et valg flytte spørgsmålet (R8 i layout.mjs).
    const [fokus, setFokus] = useState(0);
    // Hvordan spørgsmålet sidst blev valgt (runde 20): kun et tryk toner forslaget ind; piletasterne skifter det stille.
    const [valgtVed, setValgtVed] = useState<"pil" | "tryk" | undefined>();
    useEffect(() => {
        if (!fokus) return;
        const h = document.getElementById("fs-forslag-titel");
        if (!h) return;
        h.focus({ preventScroll: true });
        const r = h.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) h.scrollIntoView?.({ block: "nearest" });
    }, [fokus]);

    const fund: Fund[] = [];
    // Et tomt værdifelt er en manglende oplysning, ikke en fejl: knappen er spærret (intet par), men intet lyser rødt.
    const tomtFelt = felter.some((f) => !(værdierEff[f.pladsholder] ?? "").trim());
    if (par.fejl) fund.push({ niveau: tomtFelt ? "advarsel" : "fejl", tekst: par.fejl });
    if (rutePeriode.ugyldig) fund.push({ niveau: "advarsel", tekst: rutePeriode.ugyldig });
    if (ts.fejl) fund.push({ niveau: "advarsel", tekst: `Værkets tidsserier kunne ikke hentes (${ts.fejl.message}); varmelast kan kun være syntetisk eller en af repoets filer.` });
    if (par.par && blade) {
        const tjekket = new Set<string>();
        for (const side of [par.par.reference, par.par.scenarie]) {
            // Fund 3.2: også solprofilens dækning tjekkes her — før et scenarie eller en bestilling er oprettet.
            for (const f of [...tjekVarmelast(læsVarmelast(side.aendringer, side.felter.heat_csv, serier), serier, { start: pf.start, slut: pf.slut }, blade),
                ...tjekSolprofil(side.aendringer, side.felter.heat_csv, serier, { start: pf.start, slut: pf.slut }, blade)]) {
                if (!tjekket.has(f.tekst)) { tjekket.add(f.tekst); fund.push(f); }
            }
        }
    }
    if (periodeSvar) fund.push(...periodeSvar.fund);
    if (par.par && blade) {
        for (const [navn, s] of [["Referencen", par.par.reference], ["Scenariet", par.par.scenarie]] as const) {
            for (const f of tjekÆndringer(s.aendringer, blade)) fund.push({ ...f, tekst: `${navn}: ${f.tekst}` });
        }
    }
    // Del H, P2.1: genmonteres siden på bestillingens formular, men koden peger nu på et andet værk, må knappen ikke sende.
    // (Vælger brugeren selv et værk, er det en ny formular.)
    const andetVaerk = !!husket?.vaerkId && !!vaerk && vaerk.id !== husket.vaerkId && vaerkKode === husket.vaerkKode;
    if (andetVaerk) fund.push({ niveau: "fejl", tekst: `Bestillingen fra denne side gjaldt et andet værk med koden "${vaerkKode}". Vælg værket igen, før du bestiller.` });
    const blokeret = fund.some((f) => f.niveau === "fejl");

    // Genbrug: samme værksrevision, ikke fejlet/annulleret, samme ønskede gab (hvis kendt).
    const kandidater = useMemo(() => (vaerkKoersler.data ?? []).filter((k) =>
        k.vaerk_revision === vaerk?.revision && (k.status === "faerdig" || erAktiv(k.status))
        && (k.oensket_rel_gap == null || k.oensket_rel_gap === STRAMT_GAB.mip_rel_gap)
        && (k.oensket_abs_gap == null || k.oensket_abs_gap === STRAMT_GAB.mip_abs_gap)), [vaerkKoersler.data, vaerk?.revision]);
    const forventetRef = par.par && blade && !blokeret
        ? forventetFrosset(par.par.reference.aendringer, { ...fælles, ...par.par.reference.felter } as Scenariefelter, blade, serier)
        : undefined;
    const genbrug = useGenbrugeligReference(kandidater, forventetRef, motorPins, motorUkendt);
    // *Regnet før* (del G, trin 7; fund 8): et færdigt par med præcis det frosne input, siden vil fryse, på begge sider.
    // De færdige kandidaters korte frosne profil hentes i én forespørgsel (som oversigten), kun når der er et par at holde
    // dem op mod. Reglen står i regnet-foer.ts.
    const forventetScen = par.par && blade && !blokeret
        ? forventetFrosset(par.par.scenarie.aendringer, { ...fælles, ...par.par.scenarie.felter } as Scenariefelter, blade, serier)
        : undefined;
    const færdigeIds = useMemo(() => kandidater.filter((k) => k.status === "faerdig").map((k) => k.id), [kandidater]);
    const profiler = useKortFrossenProfil(forventetRef ? færdigeIds : undefined);
    const vaerkScenarier = useScenarier(vaerk?.id, true);
    // Kun med KENDTE tidsserier (del H, P2.2): mens de hentes eller ikke kan læses, regnes de her som en tom liste, og
    // forventningen (fx syntetisk varmelast) kunne matche et gammelt par på et andet datagrundlag end det, siden bestiller.
    const serierKendt = ts.data !== undefined && !ts.fejl;
    const regnet = serierKendt ? regnetFør({ kandidater, profiler: profiler.data, forventetRef, forventetScen, pins: motorPins, scenarier: vaerkScenarier.data }) : undefined;

    const egneIKø = (iKø.data ?? []).filter((k) => k.bestilt_af === bruger).length;
    const pladser = GRAENSER.ventendePrBruger - egneIKø;
    const behov = genbrug.fundet ? 1 : 2;

    const varighed = (f: Forslag) => (periodeSvar?.doegn && blade
        ? varighedTekst(forventetVarighed({ rodKode: rod, doegn: periodeSvar.doegn, medBalancering: f.felter.med_balancering, settleRealized: settleRealized(f, blade) }))
        : "–");

    const bekræft = async () => {
        if (!knap || !par.par || !vaerk || indhold === undefined) return;
        const nu = parbestilling(indhold);
        // Spærringen læses af lageret, ikke af denne tegning: et kald undervejs fra en tidligere montering af siden tæller.
        if (nu.sender) return;
        const nøgle = nu.nøgle ?? crypto.randomUUID();
        const tilstand = nu.nøgle ? nu.tilstand : {};
        // Svaret hører til NØGLEN: har brugeren valgt noget nyt imens (et nyt par), må et sent svar ikke skrive i det.
        const saet = (ændring: Partial<Parbestilling>) => { if (parbestilling(indhold).nøgle === nøgle) saetParbestilling(indhold, ændring); };
        saetParbestilling(indhold, { nøgle, tilstand, sender: true, fejl: undefined, form: { vaerkKode: vaerk.kode, vaerkId: vaerk.id, knapId, valgt, værdier, periode, medBal, varmelast, maalt } });
        huskAdresse(plads, indhold);
        try {
            const svar = await opretOgBestilPar({
                vaerkId: vaerk.id, spørgsmål: knap.spoergsmaal, forklaring: knap.forklaring, fælles,
                reference: par.par.reference, scenarie: par.par.scenarie,
                genbrug: genbrug.fundet && !tilstand.refScenarieId ? { scenarie_id: genbrug.fundet.scenarie_id, koersel_id: genbrug.fundet.id, pins: genbrug.pins } : undefined,
            }, bruger, nøgle, tilstand, {
                opretScenarie, gemScenarieAendringer, bestilKoersel,
                // Efter bestilling: hvilke pins fik scenariet faktisk frosset (startBestilling skriver dem på Koersel)?
                frosnePins: async (id) => { const k = await læsÉn("Koersel", id); return { model: k?.model_commit, data: k?.data_commit }; },
                sætReference: async (id, ref) => { await opdaterScenarie(id, { reference_scenarie_id: ref }); },
                // Fund 3.2: et scenarie, parret selv oprettede, og hvis bestilling blev afvist, skal ikke stå tilbage som "ikke kørt".
                arkivérScenarie: async (id) => { await opdaterScenarie(id, { arkiveret: true }); },
            }, (tekst) => saet({ skridt: tekst }));
            if (svar.ok) {
                saet({ færdig: { ...svar.tilstand } });
                // Runde 17: knappen står under folden; kvitteringen ses, hvor end brugeren står, og fører til scenariet.
                const scenarieId = svar.tilstand.scenScenarieId;
                kvitter({ ...parKvittering(svar.tilstand, knap.spoergsmaal, vaerk.navn), handling: scenarieId ? { navn: "Følg kørslerne", klik: () => gåTil(`scenarier/${scenarieId}`) } : undefined });
            }
            else saet({ fejl: svar.afvist });
            opdaterAlt();
        } catch (e) {
            saet({ fejl: e instanceof Error ? e.message : String(e) });
        } finally {
            saet({ påbegyndt: !!tilstand.refScenarieId, sender: false, skridt: undefined });
        }
    };

    // Forløbet efter bestilling: de to kørslers egen status, slået op på deres ID (del E, P2.3). Før kom rækkerne fra
    // værkets kørselsliste; fejlede det ene opslag, eller var listen tom, blev der aldrig spurgt, og begge stod »I kø«.
    const refKoerselId = færdig?.refKoerselId, scenKoerselId = færdig?.scenKoerselId;
    const bestilte = useMemo(() => [refKoerselId, scenKoerselId].filter((id): id is string => !!id), [refKoerselId, scenKoerselId]);
    const levende = useKoerselStatusAf(bestilte);
    const statusAf = (id: string | undefined) => (id ? levende.get(id)?.status : undefined);
    // Fund 3.6: teksterne siger, hvad der faktisk bestilles — også efter bestillingen (da kendes det af tilstanden).
    const tekster = parTekster(færdig ? !!færdig.refGenbrugt : !!genbrug.fundet, !færdig && !!genbrug.fundet && genbrug.fundet.status !== "faerdig");
    // Runde 17, S1: uden værk hentes der aldrig parametre (hooks.ts: nøgle null = hent ikke), så "henter" og "intet at
    // hente" må skilles ad her. To tilfælde: installationen har ingen værker, eller linket peger på en kode, der ikke findes.
    const ingenVaerker = vaerker.data?.length === 0;
    const ukendtKode = vaerker.data && !vaerk && vaerkKode ? vaerkKode : undefined;
    const budskab = ingenVaerker ? "Der er ingen værker endnu, så der er intet at stille et spørgsmål til."
        : ukendtKode ? `Der er intet værk med koden "${ukendtKode}". Vælg et værk.`
        // Runde 20 (CLS): budskabet står, mens værkerne hentes, så listen ikke glider ned, når de kommer.
        : !vaerker.data ? (vaerker.fejl ? "Værkerne kunne ikke hentes." : "Henter værkerne …")
        : !vaerk ? undefined
        // Driftens sprog (del G, trin 6; fund 5): før "reference og scenarie regnes med samme periode og gab, så kun knappen er
        // forskellig" — knap er appens interne ord for spørgsmålet.
        : "Vælg et spørgsmål. Værket regnes to gange: som i dag og med én ændring. Forskellen er svaret.";

    // Forslaget (del G, trin 5; fund 1–3): ÉT kort lige efter det valgte spørgsmål — DOM-rækkefølgen er telefonens, og fra
    // 1100 px lægger listens gitter det i højre spalte (Spoergsmaalsliste.tsx). Før: tre spalter og en trinlinje med fire
    // trin for én beslutning; på telefon lå »Bekræft og kør« 2.581 px under det valgte spørgsmål.
    // Trin 6 (fund 5): i driftens sprog. Først det, der afgør bestillingen — Som i dag / Ændret, tid og kørsler, knappen —
    // og så to folder: *Justér* (periode, balancemarked, varmelast) og *Grundlag og antagelser* (modelrepoets forklaring og
    // kilde, gabet som egen antagelse, forskellene felt for felt). Spørgsmålets egne valg (hvilken enhed, ny værdi) står
    // før knappen: uden dem er der intet par.
    const sider = par.par && blade ? somIdagOgÆndret(parRaekker(par.par, blade, serier, mk, standardVarmelast)) : undefined;
    const kørsler = par.par && periodeSvar?.doegn
        ? genbrug.fundet
            ? `1 ny kørsel (scenariet); referencen genbruges fra ${tidspunkt(genbrug.fundet.bestilt)} (${genbrug.fundet.status === "faerdig" ? "færdig" : genbrug.fundet.status === "koe" ? "i kø" : "i gang"})`
            : "2 nye kørsler, referencen først"
        : "–";
    // Resuméet over knappen (runde 19, designplanen punkt 16): periode, antal nye kørsler og tid pr. kørsel på én linje, så
    // bestillingen kan læses uden at gå til listen under knappen. "Skift periode" åbner Justér-folden og flytter fokus til
    // periodevalget (en knap, ikke et link: hash-ruterne ville læse et anker som en adresse).
    const resumé = par.par && periodeSvar?.doegn
        ? `${periodeTekst(periodeSvar.start, periodeSvar.slut, periodeSvar.doegn)} · ${genbrug.fundet ? "1 ny kørsel" : "2 nye kørsler"} · ${varighed(par.par.scenarie)} pr. kørsel (appens skøn)`
        : undefined;
    const justér = useRef<HTMLDetailsElement>(null);
    const skiftPeriode = () => {
        const d = justér.current;
        if (!d) return;
        d.open = true;
        const felt = d.querySelector<HTMLElement>("#fs-periode-valg");
        felt?.focus();
        // Kan feltet ikke tage fokus i samme øjeblik, som folden åbner (en browser, der endnu ikke har låst indholdet op),
        // prøves igen i næste billede, så fokus ikke bliver på knappen.
        if (felt && document.activeElement !== felt) requestAnimationFrame(() => felt.focus());
    };
    // Knappens advarsler i driftssprog (del I, I2): appens gengivelse, én pr. advarsel i knapper.json (byg_viden.py tjekker).
    const advarslerDrift = (knap && SPOERGSMAAL_VISNING.advarsler[knap.id]) ?? [];
    const forslagNode = knap && blade && vaerk ? (
        <section className="fs-forslag fjv-kort" data-layout="kort" data-ind={valgtVed === "tryk" ? "tryk" : undefined} aria-labelledby="fs-forslag-titel">
            <div className="fjv-kort-hoved">
                <div className="fjv-kort-titelblok">
                    <h2 className="fjv-kort-titel" data-layout="kort-titel" id="fs-forslag-titel" tabIndex={-1}>{knap.spoergsmaal}</h2>
                    <p className="fjv-kort-budskab" data-layout="kort-budskab">{par.par ? parSaetning(par.par, fælles, blade, vaerk.navn, serier) : par.fejl}</p>
                </div>
            </div>
            <div className="fjv-kort-indhold">
                {(færdig || genbrug.søger) && <p className="fs-tekst">{færdig ? tekster.bestilt : "Leder efter en referencekørsel, der kan genbruges…"}</p>}
                {/* Regnet før (trin 7): modellens differens for et færdigt par med præcis samme frosne input — ikke genberegnet. */}
                {regnet && !færdig && (
                    <p className="fs-svar-foer" role="status">
                        {/* Et beløb kun ved en entydig dom (del H, P2.4); ellers hvorfor svaret er usikkert. */}
                        {regnet.sikker ? <>
                            Samme spørgsmål er regnet {tidspunkt(regnet.scen.afsluttet ?? regnet.scen.bestilt)} med præcis samme input på begge
                            sider (periode, data og modelversion): <b>{svarTekst(regnet.diff, knap.id)}</b> i perioden.
                        </> : <>Regnet før, men svaret er usikkert ({regnet.grund}).</>}
                    </p>
                )}
                {/* Knappens advarsler ved påstanden om, hvad der ændres, og før hovedknappen (del H, P3.9): for indtægtsmetoden
                    skifter aktiveringsmodellen også på nogle værker — det lå i den lukkede fold efter knappen. I driftssprog
                    (del I, I2; UXNS-5): før stod `run_case.py:661-668` lige før knappen. Den tekniske tekst (knapper.json, efter modelrepoet) står i folden
                    Grundlag og antagelser. */}
                {advarslerDrift.length ? (
                    <div className="fs-blok fs-vaerd-at-vide">
                        <span className="fs-overskrift">Værd at vide om ændringen</span>
                        <Fundliste fund={advarslerDrift.map((a) => ({ niveau: "advarsel" as const, tekst: a }))} />
                    </div>
                ) : null}
                {/* Spørgsmålets egne valg (hvilken enhed, ny værdi): uden dem er der intet par. */}
                {(valgtKnap!.st.valg.length > 0 || felter.length > 0 || knap.id === "maalt_varmelast") && (
                    <div className="fs-felter">
                        {valgtKnap!.st.valg.map((v) => (
                            <Felt key={v.pladsholder} etiket={v.etiket}>
                                <select className="fjv-felt" value={valgEff[v.pladsholder]}
                                    onChange={(e) => { setValgt({ ...valgt, [v.pladsholder]: e.target.value }); nyt(); }}>
                                    {v.muligheder.map((m) => <option key={m} value={m}>{visningsnavn(v.pladsholder, m)}</option>)}
                                </select>
                            </Felt>
                        ))}
                        {felter.map((f) => (
                            <Felt key={f.pladsholder} etiket={`${f.pladsholder.startsWith("<") ? stort(f.pladsholder.replace(/[<>]/g, "")) : "Ny værdi"} · ${stiEtiket(f.sti)}`}
                                hjælp={`Værket: ${visVaerdi(f.vaerk_json)}${enhedAf(f.sti) ? ` ${enhedAf(f.sti)}` : ""}`}>
                                <input className="fjv-felt" inputMode="decimal" value={værdierEff[f.pladsholder] ?? ""}
                                    aria-invalid={!!par.fejl && !tomtFelt}
                                    onChange={(e) => { setVærdier({ ...værdier, [f.pladsholder]: e.target.value }); nyt(); }} />
                            </Felt>
                        ))}
                        {knap.id === "maalt_varmelast" && (
                            <Felt etiket="Målt varmelast (scenariet)" hjælp="Referencen regnes med den syntetiske varmelast.">
                                <select className="fjv-felt" value={valgNøgle(maaltValg)} onChange={(e) => { setMaalt(e.target.value); nyt(); }}>
                                    {maaltMul.map((x) => <option key={x.nøgle} value={x.nøgle}>{x.etiket}</option>)}
                                </select>
                            </Felt>
                        )}
                    </div>
                )}
                {/* Det, der spærrer knappen, står ved knappen; advarslerne står efter detaljerne. */}
                <Fundliste fund={fund.filter((f) => f.niveau === "fejl")} />
                {/* Handlingen lige efter sætningen og svaret (del H, P3.5; H7): ved 320 × 568 lå Se svaret 753 px og Bekræft og kør
                    623 px under spørgsmålet, efter Som i dag/Ændret og detaljelisten. */}
                {/* En flexrække, ikke knappen inline i et afsnit: knappen er højere end fodnoteteksten og gjorde linjen ujævn. */}
                {!færdig && resumé && (
                    <div className="fs-resume">
                        <span className="fs-lille">{resumé}</span>
                        <Knap variant="stille" onClick={skiftPeriode}>Skift periode</Knap>
                    </div>
                )}
                {!færdig && (
                    <div className="fs-raekke">
                        {/* Er spørgsmålet regnet før med et entydigt svar, er svaret hovedhandlingen; at bestille det samme igen er
                            sekundært. Er svaret usikkert (del H, P2.4), er Regn igen hovedknappen og sammenligningen sekundær. */}
                        {regnet?.sikker && <LinkKnap href={rutehref("analyser", "sammenlign", regnet.ref.id, regnet.scen.id)} variant="primaer">Se svaret</LinkKnap>}
                        <Knap variant={regnet?.sikker ? "sekundaer" : undefined} onClick={bekræft} disabled={sender || blokeret || !par.par || !bruger || genbrug.søger || serierHentes}
                            title={serierHentes ? "Henter værkets tidsserier: varmelasten afhænger af dem" : undefined}>
                            {sender ? (skridt ?? "Arbejder…") : fejl && påbegyndt ? "Prøv igen" : regnet ? "Regn igen" : tekster.knap}
                        </Knap>
                        {regnet && !regnet.sikker && <LinkKnap href={rutehref("analyser", "sammenlign", regnet.ref.id, regnet.scen.id)} variant="sekundaer">Se sammenligningen</LinkKnap>}
                    </div>
                )}
                {!færdig && <p className="fs-lille">{tekster.fod}</p>}
                {fejl && <p className="fjv-tilstand" data-tone="fejl" role="alert">{fejl}</p>}
                {sider && (
                    <div className="fs-to">
                        <div className="fs-side" role="group" aria-label="Som i dag (reference)">
                            <span className="fs-side-navn">Som i dag <small>(reference)</small></span>
                            <span>{sider.somIdag}</span>
                        </div>
                        <div className="fs-side" data-side="aendret" role="group" aria-label="Ændret (scenarie)">
                            <span className="fs-side-navn">Ændret <small>(scenarie)</small></span>
                            <span>{sider.ændret}</span>
                        </div>
                    </div>
                )}
                <dl className="fs-dl">
                    <dt>Periode</dt><dd>{periodeTekst(periodeSvar?.start, periodeSvar?.slut, periodeSvar?.doegn)}</dd>
                    {/* Linjerne om, hvad der VIL blive bestilt, hører til før bestillingen: bagefter regnes "genbrug" om
                        (den nye reference er nu selv en kandidat), og de ville beskrive et andet par. Forløbet nedenfor tager over. */}
                    {/* Tid og antal kørsler står i resuméet over knappen (runde 19); her kun genbrugets detalje, som resuméet
                        ikke har plads til. */}
                    {!færdig && <>
                    {!resumé && <><dt>Tid</dt><dd>{par.par ? `${varighed(par.par.scenarie)} pr. kørsel (appens skøn)` : "–"}</dd></>}
                    {(!resumé || genbrug.fundet) && <><dt>Kørsler</dt><dd>{kørsler}</dd></>}
                    {!knapStyrerBalancering(knap) && <><dt>Balancemarked</dt><dd>{medBalEff ? "med" : "uden"}{medBal === undefined ? (mk ? ", som modelrepoets kørsel af casen" : " (egen antagelse: modelrepoet har ingen kørsel af værket)") : ""}</dd></>}
                    {!knapStyrerVarmelast(knap) && <><dt>Varmelast</dt><dd>{varmelastTekst(fællesValg, serier)}</dd></>}
                    <dt>Dine pladser i køen</dt><dd>{pladser} af {GRAENSER.ventendePrBruger} ledige; parret bruger {behov}</dd>
                    </>}
                </dl>
                {pladser < behov && !færdig && <Fundliste fund={[{ niveau: "advarsel", tekst: "Du har ikke plads nok i køen til parret; vent, til en af dine kørsler er startet. Ellers afvises den sidste bestilling." }]} />}
                <Fundliste fund={fund.filter((f) => f.niveau !== "fejl")} />
                {færdig && (
                    <div className="fs-blok">
                        <div className="fs-raekke">
                            <Maerke tone="ok">Bestilt</Maerke>
                            {færdig.refGenbrugt && <Maerke>Reference genbrugt</Maerke>}
                            {færdig.pinsUdskiftet && <Maerke tone="advarsel">Ny reference: df-data skiftede under bestillingen</Maerke>}
                        </div>
                        {/* Forløbet (trin 9): de to kørslers vej gennem køen. En genbrugt reference er allerede regnet. */}
                        {!færdig.refGenbrugt && <Forloeb navn="Reference" status={statusAf(færdig.refKoerselId)} />}
                        <Forloeb navn="Scenarie" status={statusAf(færdig.scenKoerselId)} />
                        {færdig.refKoerselId && færdig.scenKoerselId && statusAf(færdig.refKoerselId) === "faerdig" && statusAf(færdig.scenKoerselId) === "faerdig" && (
                            <div><LinkKnap href={rutehref("analyser", "sammenlign", færdig.refKoerselId, færdig.scenKoerselId)} variant="primaer">Se sammenligningen</LinkKnap></div>
                        )}
                        <a className="fjv-lnk" href={rutehref("scenarier", færdig.scenScenarieId!)}>Følg scenariet</a>
                        <a className="fjv-lnk" href={rutehref("scenarier", færdig.refScenarieId!)}>Se referencen</a>
                    </div>
                )}
                {/* Åben fra start, når perioden er egen eller linkets periode ikke kunne læses: så står fejlen ved feltet. */}
                <details className="fs-fold fjv-fold" data-glid ref={justér} open={periode.type === "egen" || !!rutePeriode.ugyldig}>
                    <summary>Justér periode, balancemarked og varmelast</summary>
                    <p className="fs-lille">Standard: {knapStyrerVarmelast(knap) || !aktivSerie(serier) ? koerselskilde(rod) : "værkets aktive tidsserie."}</p>
                    <div className="fs-felter">
                        <Felt etiket="Periode" hjælp={periode.type === "vindue" ? FASTE_VINDUER[periode.i].note : periode.type === "vaerk" ? "Værkets egen time-blok." : "Datoerne er inklusive."}>
                            <select id="fs-periode-valg" className="fjv-felt" value={periode.type === "vindue" ? `v${periode.i}` : periode.type}
                                onChange={(e) => {
                                    const x = e.target.value;
                                    setPeriode(x === "vaerk" ? { type: "vaerk" } : x === "egen" ? { type: "egen", start: datoTilFelt(pf.start), slut: datoTilFelt(pf.slut) } : { type: "vindue", i: Number(x.slice(1)) });
                                    nyt();
                                }}>
                                {FASTE_VINDUER.map((v, i) => <option key={v.navn} value={`v${i}`}>{v.navn}</option>)}
                                <option value="vaerk">Værkets periode</option>
                                <option value="egen">Egen periode</option>
                            </select>
                        </Felt>
                        {periode.type === "egen" && (
                            <>
                                <Felt etiket="Fra og med" hjælp="dd-mm-åååå"><input className="fjv-felt" inputMode="numeric" placeholder="dd-mm-åååå" value={periode.start} onChange={(e) => { setPeriode({ ...periode, start: e.target.value }); nyt(); }} {...feltfejl(fund, "periode_start")} /></Felt>
                                <Felt etiket="Til og med" hjælp="dd-mm-åååå"><input className="fjv-felt" inputMode="numeric" placeholder="dd-mm-åååå" value={periode.slut} onChange={(e) => { setPeriode({ ...periode, slut: e.target.value }); nyt(); }} {...feltfejl(fund, "periode_slut")} /></Felt>
                            </>
                        )}
                        {!knapStyrerBalancering(knap) && (
                            <Felt etiket="Balancemarked (begge kørsler)" hjælp="aFRR og mFRR. Kun el-forbrugende enheder byder.">
                                <label className="fs-afkryds">
                                    <input type="checkbox" checked={medBalEff} onChange={(e) => { setMedBal(e.target.checked); nyt(); }} /> Med balancering
                                </label>
                            </Felt>
                        )}
                        {!knapStyrerVarmelast(knap) && fællesMul.length > 1 && (
                            <Felt etiket="Varmelast (begge kørsler)" hjælp="Værkets tidsserier uploades under Konfiguration → Tidsserier.">
                                <select className="fjv-felt" value={valgNøgle(fællesValg)} onChange={(e) => { setVarmelast(e.target.value); nyt(); }}>
                                    {fællesMul.map((x) => <option key={x.nøgle} value={x.nøgle}>{x.etiket}</option>)}
                                </select>
                            </Felt>
                        )}
                    </div>
                </details>
                <details className="fs-fold fjv-fold" data-glid>
                    <summary>Grundlag og antagelser</summary>
                    <div className="fs-blok">
                        {/* Runde 20 (tekst 3.3.7): først tabellen over reference og scenarie, så forklaringen og advarslerne, og
                            kildelinjen sidst i dæmpet tekst. */}
                        {par.par && <Parforskel par={par.par} blade={blade} serier={serier} mk={mk} standardVarmelast={standardVarmelast} />}
                        <p className="fs-tekst"><span className="fs-overskrift">Modelrepoets forklaring</span> {knap.forklaring}</p>
                        {knap.advarsler?.length ? (
                            <div className="fs-tekst"><span className="fs-overskrift">Samme advarsler med modellens feltnavne</span>
                                <ul className="fs-lille">{knap.advarsler.map((a) => <li key={a}>{a}</li>)}</ul>
                            </div>
                        ) : null}
                        {fund.some((f) => f.tekst.includes(UDFYLDNING)) && <p className="fs-lille">{UDFYLDNING_KILDE}</p>}
                        <p className="fs-lille">Ét spørgsmål ad gangen: kombineres flere, kan bidragene ikke skilles ad (doc/KOERSEL.md). De korte forklaringer i listen og udvælgelsen Mest brugt er appens egne (egen antagelse).</p>
                        <p className="fs-lille">{`Kilde: ${knap.kilde}. Gab: ${gabProcent(STRAMT_GAB.mip_rel_gap)} (modelrepoet: --mip-gap 0.0002 til differenser, README.md:161) og højst ${tal(STRAMT_GAB.mip_abs_gap)} kr. Egen antagelse: ${ANBEFALET_GAB.egen_antagelse}`}</p>
                    </div>
                </details>
            </div>
        </section>
    ) : undefined;

    const skiftVaerk = (kode: string) => { setVaerkKode(kode); setKnapId(undefined); setMedBal(undefined); setVarmelast(""); nyt(); };

    return (
        <Side omraade="Scenarier" titel={vaerk ? `Hvad vil du vide om ${kortNavn(vaerk.navn)}?` : "Nyt scenarie fra et spørgsmål"} budskab={budskab && <span className="fjv-budskab-plads" data-plads="smal">{budskab}</span>}
            handlinger={<Knap variant="sekundaer" onClick={() => gåTil("scenarier")}>Tilbage til oversigten</Knap>}>
            {ingenVaerker ? (
                // Én tom-tilstand med en vej videre i stedet for et skelet, der aldrig forsvinder, og en tom liste at vælge i.
                <Gitter>
                    <Kort titel="Ingen værker endnu" budskab="Et scenarie stilles til et værk. Upload et værksark, eller opret et værk, under Konfiguration.">
                        <div><LinkKnap href={rutehref("konfiguration")} variant="primaer">Til Konfiguration</LinkKnap></div>
                    </Kort>
                </Gitter>
            ) : <>
            <div className="fs-nyt">
            {/* Værket er sidens kontekst (del G, trin 3; fund 4): før en tabel i øverste venstre hjørne, også efter valget.
                Et select med etiket, når der er noget at skifte imellem; med ét værk står det som tekst. */}
            <div className="fs-vaerk">
                <DataTilstand h={vaerker} højde={32}>
                    {(v) => (v.length > 1 || !vaerk ? (
                        <label className="fs-vaerk-valg">
                            <span>Værk</span>
                            <select className="fjv-felt" value={vaerk?.kode ?? ""} onChange={(e) => skiftVaerk(e.target.value)}>
                                {!vaerk && <option value="">Vælg et værk</option>}
                                {v.map((x) => <option key={x.id} value={x.kode}>{x.navn}</option>)}
                            </select>
                        </label>
                    ) : <><span>Værk</span><b>{vaerk.navn}</b></>)}
                </DataTilstand>
            </div>
            {/* Værkerne er hentet, men intet er valgt (linkets kode findes ikke): der er intet at vente på. */}
            {vaerker.data && !vaerk ? <Tom>Vælg et værk først.</Tom> : (
                <DataTilstand h={{ ...parametre, data: statusser }} højde={220}>
                    {(s) => vaerk && (<>
                        {/* Med piletasterne bliver fokus i listen; forslaget skifter stille — det siges her. */}
                        <p className="fs-skjult" aria-live="polite">{knap ? `Valgt: ${knap.spoergsmaal} Forslaget står ved spørgsmålet.` : ""}</p>
                        <Spoergsmaalsliste statusser={s} vaerk={vaerk} valgtId={knap?.id} forslag={forslagNode}
                            onVælg={(id, hvordan) => { if (hvordan === "tryk") setFokus((n) => n + 1); setValgtVed(hvordan); setKnapId(id); setValgt({}); setVærdier({}); nyt(); }} />
                    </>)}
                </DataTilstand>
            )}
            </div>
            </>}
        </Side>
    );
}

/** Sætning 1 af parret, regnet af fv-analyse's generator på det input, de to kørsler vil få frosset (A2). */
function parSaetning(par: { reference: Forslag; scenarie: Forslag }, fælles: Pick<Scenariefelter, "periode_start" | "periode_slut" | "mip_rel_gap" | "mip_abs_gap" | "tidsgraense_s">, blade: Blade, vaerkNavn: string, serier: readonly TidsserieInfo[]): string {
    const input = (f: Forslag) => forventetInput(f.aendringer, { ...fælles, ...f.felter }, blade, serier);
    return saetningFørKørsel(input(par.reference), "referencen", input(par.scenarie), "scenariet", vaerkNavn, serier);
}

/** Tabel: hvad er forskelligt — værkets værdi, referencens og scenariets (under *Grundlag og antagelser*). */
export function Parforskel({ par, blade, serier, mk, standardVarmelast }: { par: { reference: Forslag; scenarie: Forslag }; blade: Blade; serier: readonly TidsserieInfo[]; mk: Modelkoersel | undefined; standardVarmelast: Varmelastvalg }) {
    const rækker = parRaekker(par, blade, serier, mk, standardVarmelast);
    return (
        <Tabel rækker={rækker} nøgle={(r) => r.hvad}
            kolonner={[
                { navn: "Hvad", vis: (r) => r.hvad },
                { navn: "Værket", vis: (r) => <span className="fs-gammel">{r.vaerk}</span> },
                { navn: "Reference", vis: (r) => <span className={(r.refAendret ?? (r.vaerk !== "–" && r.ref !== r.vaerk)) ? "fs-ny" : undefined}>{r.ref}</span> },
                { navn: "Scenarie", vis: (r) => <span className={r.scen !== r.ref ? "fs-ny" : undefined}>{r.scen}</span> },
            ]} />
    );
}

function stort(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
}
