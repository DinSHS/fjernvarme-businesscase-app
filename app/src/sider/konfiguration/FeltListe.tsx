//-----------------------------------------------------------------------
// Et afsnits felter som tabel: etiket, værdi, enhed.
// Avancerede felter og felter modellen ikke læser er skjult bag
// "Vis alle felter"; de sidste markeres "læses ikke af modellen".
//
// Runde 17, trin 8 (designgennemgangens fund 3, K1): listen vendte hierarkiet om — værdien stod 600–1050 px fra sin
// etiket, og fire af fem linjer pr. felt var sti, forklaring og kilde i lille skrift (68–77 % af siden). Nu står
// værdien VED etiketten (tabellen strækkes ikke til kortets bredde, konfiguration.css › .kf-felter), og sti, forklaring,
// kommentar og kilde ligger bag et fold pr. felt (ⓘ) — i en række for sig i fuld bredde, så værdikolonnen ikke flytter
// sig. I redigering er foldet åbent: forklaringen er det, man skriver efter. Fejl og advarsler foldes aldrig væk.
// Rollerne står udtrykkeligt: på telefon er hvert felt en blok (display: grid), og det fjerner ellers tabellens roller.
//
// Runde 20 (typografi): cellen viser kun den danske værdi ("Varmepumpe", "høj", "kr./MWh"); casens rå værdi står i
// foldet ved stien ("units.vp.type: heat_pump"), så den ikke forsvinder. En lukket fold (El: tidsintervallerne) er en
// rækkegruppe i SAMME tabel med en knap, ikke en tabel for sig: med to tabeller fik hver sine kolonnebredder, og
// værdikolonnen sprang, når folden blev åbnet.
//-----------------------------------------------------------------------

import { Fragment, useContext, useId, useState, type ReactNode } from "react";
import { Maerke } from "@/components/layout";
import type { VistBlad } from "./gruppering";
import type { Fund } from "./validering";
import type { Kladde, Udkast } from "./redigering";
import { FeltInput } from "./Felt";
import { visEnhed, visFelt, visFeltDansk } from "./vis";
import { feltnavn } from "./gruppering";
import { VaerdikildeKontekst } from "./modelrepo-logik";

export interface Redigering {
    aktiv: boolean;
    udkast: Udkast;
    sæt: (sti: string, k: Kladde | null) => void;
}

/** Et tal er det samme tal med to faste decimaler (kr./MWh): foldet gentager det ikke som "rå" værdi. */
const erTal = (json: string) => json.trim() !== "" && Number.isFinite(Number(json));

/** `samlet`: hele feltets gruppe er markeret [BEKRÆFT], og gruppens række bærer mærket. Rækken beholder ordet (det er
 *  modelrepoets markør), men som dæmpet tekst uden prik; 24 ens mærker under hinanden druknede de øvrige. */
export function FeltMaerker({ b, samlet = false }: { b: VistBlad; samlet?: boolean }) {
    return (
        <span className="kf-maerker">
            {b.bekraeft && (samlet ? <span className="kf-bekraeft">[BEKRÆFT]</span> : <Maerke tone="advarsel">[BEKRÆFT]</Maerke>)}
            {b.post && !b.post.laeses_af_koden && <Maerke tone="fejl">læses ikke af modellen</Maerke>}
            {b.post?.avanceret && b.post.laeses_af_koden && <Maerke>avanceret</Maerke>}
            {b.ukendt && <Maerke tone="advarsel">ikke i kataloget</Maerke>}
        </span>
    );
}

/** En del af felterne i en lukket fold under de øvrige, i samme tabel (El: tarifprofilens tidsintervaller). */
export interface FeltFold { med: (b: VistBlad) => boolean; titel: (antal: number, bekraeft: number) => string }

/** Antal felter i en fortløbende gruppe, og hvor mange af dem der er markeret [BEKRÆFT]. */
interface GruppeTal { i_alt: number; bekraeft: number }

export function FeltListe({ blade, visAlle, red, fund = [], valg, gruppe, skjulEnkeltGrupper, navn = feltnavn, fold, tom = "Ingen felter i dette afsnit." }: {
    blade: readonly VistBlad[];
    visAlle: boolean;
    red: Redigering;
    fund?: readonly Fund[];
    /** Valgmuligheder for felter uden tilladte værdier i kataloget (fx tarifbånd). */
    valg?: (b: VistBlad) => readonly string[] | undefined;
    /** Overskrift som bladene grupperes under (fortløbende), fx "aFRR" eller enhedens navn. */
    gruppe?: (b: VistBlad) => string;
    /** Skjul gruppeoverskriften over en gruppe med ét felt, når feltets eget navn bærer gruppens navn (Priser: "Halm" over
     *  "Halmpris" gentog blot feltnavnet). Et brændsel uden for kataloget står kun som "value" og beholder overskriften. */
    skjulEnkeltGrupper?: (b: VistBlad) => boolean;
    /** Feltets navn i cellen, når gruppens overskrift allerede siger resten (El: "kl. 06-21" under sæson og dagtype).
     *  ⓘ's etiket bruger altid det fulde navn, så en skærmlæser kan skelne rækkerne. */
    navn?: (b: VistBlad) => string;
    fold?: FeltFold;
    tom?: string;
}) {
    const værdikilde = useContext(VaerdikildeKontekst);
    const id = useId();
    // Brugerens eget valg pr. felt (åben/lukket); uden et valg gælder udgangspunktet: lukket ved læsning, åbent ved
    // redigering. Del E (Codex P3.4): før huskedes kun "slået om i forhold til udgangspunktet", så en forklaring, der var
    // åbnet ved læsning, LUKKEDE ved Redigér — netop som den skulle bruges.
    const [valgt, setValgt] = useState<ReadonlyMap<string, boolean>>(new Map());
    const aaben = (sti: string) => valgt.get(sti) ?? red.aktiv;
    const skift = (sti: string) => setValgt((m) => new Map(m).set(sti, !(m.get(sti) ?? red.aktiv)));
    // Folden åbner ved Redigér (forklaringen er det, man skriver efter), og en fold med fejl eller advarsler står åben.
    // Brugerens eget valg gælder, indtil udgangspunktet skifter: et valg ved læsning lukker ikke folden ved Redigér.
    const [foldValg, setFoldValg] = useState<{ grund: boolean; aaben: boolean }>();
    const synlige = blade.filter((b) => visAlle || !b.skjult || red.udkast.has(b.sti) || fund.some((f) => f.sti === b.sti));
    if (synlige.length === 0) return <p className="fjv-tilstand">{tom}</p>;
    const iFold = fold ? synlige.filter(fold.med) : [];
    const udenFor = fold ? synlige.filter((b) => !fold.med(b)) : synlige;
    const foldGrund = red.aktiv || iFold.some((b) => fund.some((f) => f.sti === b.sti));
    const foldAaben = foldValg && foldValg.grund === foldGrund ? foldValg.aaben : foldGrund;
    const foldId = `${id}-fold`;

    /** Rækkerne for en del af listen; grupperne tælles inden for delen. */
    const rækker = (liste: readonly VistBlad[], del: string): ReactNode => {
        // Gruppeoverskrift ved hvert skift (beregnet før render, ikke ved at mutere under map).
        const grupper = liste.map((b) => gruppe?.(b));
        // Tal pr. fortløbende gruppe (samme afgrænsning som overskrifterne): er hele gruppen markeret [BEKRÆFT], står mærket
        // én gang i gruppens række i stedet for i hver række.
        const tilGruppe: GruppeTal[] = [];
        liste.forEach((b, i) => {
            const t = i === 0 || grupper[i] !== grupper[i - 1] ? { i_alt: 0, bekraeft: 0 } : tilGruppe[i - 1];
            t.i_alt += 1;
            if (b.bekraeft) t.bekraeft += 1;
            tilGruppe.push(t);
        });
        // Også en gruppe med ét felt (slutgennemgangen): før fik den den gule pille i rækken, mens gruppen lige over havde
        // den dæmpede tekst, så samme markering stod i to stile. Det gælder kun, når gruppens række vises.
        const samlet = (t: GruppeTal) => t.i_alt >= 1 && t.bekraeft === t.i_alt;
        return liste.map((b, i) => {
            const g = grupper[i], gt = tilGruppe[i];
            const vis = g !== undefined && (i === 0 || g !== grupper[i - 1]) && !(gt.i_alt === 1 && skjulEnkeltGrupper?.(b));
            const fælles = g !== undefined && samlet(gt) && !(gt.i_alt === 1 && skjulEnkeltGrupper?.(b));
            const overskrift: ReactNode = vis
                ? <tr className="kf-gruppe" role="row"><td role="cell" colSpan={3}><span className="kf-gruppetekst">{g}{fælles && <span className="kf-bekraeft-gruppe">{gt.i_alt === 1 ? " ([BEKRÆFT])" : ` (${gt.bekraeft} af ${gt.i_alt} [BEKRÆFT])`}</span>}</span></td></tr>
                : null;
            const k = red.udkast.get(b.sti);
            const egneFund = fund.filter((f) => f.sti === b.sti);
            const lang = b.vaerdi_json.length > 40;
            const vk = værdikilde(b.sti, b.vaerdi_json);
            const mereId = `${id}-mere-${del}${i}`, vist = aaben(b.sti);
            const dansk = visFeltDansk(b), rå = visFelt(b.vaerdi_json);
            return (
                <Fragment key={b.sti}>
                    {overskrift}
                    <tr className={k ? "kf-aendret" : undefined} data-sti={b.sti} role="row">
                        <td role="cell">
                            <span className="kf-feltnavn">{navn(b)}</span>
                            <button type="button" className="fjv-hjaelp kf-mere-knap" aria-expanded={vist} aria-controls={vist ? mereId : undefined}
                                aria-label={`Forklaring og kilde: ${feltnavn(b)}`} onClick={() => skift(b.sti)}><span aria-hidden="true">i</span></button>
                            <FeltMaerker b={b} samlet={fælles} />
                            {egneFund.map((f) => <div key={f.besked} className="kf-felt-fejl" data-alvor={f.alvor}>{f.alvor === "fejl" ? "Fejl" : "Advarsel"}: {f.besked}</div>)}
                        </td>
                        <td role="cell" className="fjv-h">
                            {red.aktiv
                                ? <FeltInput sti={b.sti} post={b.post} gammel={b.vaerdi_json} k={k} sæt={(x) => red.sæt(b.sti, x)} valg={valg?.(b)} />
                                : <span className="kf-vaerdi" data-lang={lang ? "true" : undefined}>{dansk}</span>}
                        </td>
                        <td role="cell">{visEnhed(b.post?.enhed)}</td>
                    </tr>
                    {vist && (
                        <tr className="kf-mere" id={mereId} role="row">
                            <td role="cell" colSpan={3}>
                                <div className="kf-sti">{dansk === rå || erTal(b.vaerdi_json) ? b.sti : `${b.sti}: ${rå}`}</div>
                                {b.post?.forklaring && <div className="kf-forklaring">{b.post.forklaring}</div>}
                                {b.kommentar && <div className="kf-kommentar" title="Kommentar fra kildefilen">{b.kommentar}</div>}
                                {b.post?.kilde && <div className="kf-kilde">Kilde: {b.post.kilde}</div>}
                                {vk && <div className="kf-kilde">{vk}</div>}
                            </td>
                        </tr>
                    )}
                </Fragment>
            );
        });
    };

    return (
        <div className="fjv-tabelrul">
            <table className="fjv-tabel kf-felter" data-layout="tabel" role="table">
                <thead role="rowgroup"><tr role="row"><th role="columnheader">Felt</th><th role="columnheader" className="fjv-h">Værdi</th><th role="columnheader">Enhed</th></tr></thead>
                {udenFor.length > 0 && <tbody role="rowgroup">{rækker(udenFor, "")}</tbody>}
                {fold && iFold.length > 0 && (
                    <>
                        <tbody role="rowgroup">
                            <tr className="kf-foldrad" role="row">
                                <td role="cell" colSpan={3}>
                                    <button type="button" className="kf-foldknap" aria-expanded={foldAaben} aria-controls={foldAaben ? foldId : undefined}
                                        onClick={() => setFoldValg({ grund: foldGrund, aaben: !foldAaben })}>
                                        {fold.titel(iFold.length, iFold.filter((b) => b.bekraeft).length)}
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                        {foldAaben && <tbody role="rowgroup" id={foldId} className="kf-foldraekker">{rækker(iFold, "f")}</tbody>}
                    </>
                )}
            </table>
        </div>
    );
}
