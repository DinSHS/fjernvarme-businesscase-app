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
//-----------------------------------------------------------------------

import { Fragment, useContext, useId, useState, type ReactNode } from "react";
import { Maerke } from "@/components/layout";
import type { VistBlad } from "./gruppering";
import type { Fund } from "./validering";
import type { Kladde, Udkast } from "./redigering";
import { FeltInput } from "./Felt";
import { visFelt } from "./vis";
import { feltnavn } from "./gruppering";
import { BRAENDSEL, enhedstypeNavn } from "./katalog";
import { VaerdikildeKontekst } from "./modelrepo-logik";

export interface Redigering {
    aktiv: boolean;
    udkast: Udkast;
    sæt: (sti: string, k: Kladde | null) => void;
}

export function FeltMaerker({ b }: { b: VistBlad }) {
    return (
        <span className="kf-maerker">
            {b.bekraeft && <Maerke tone="advarsel">[BEKRÆFT]</Maerke>}
            {b.post && !b.post.laeses_af_koden && <Maerke tone="fejl">læses ikke af modellen</Maerke>}
            {b.post?.avanceret && b.post.laeses_af_koden && <Maerke>avanceret</Maerke>}
            {b.ukendt && <Maerke tone="advarsel">ikke i kataloget</Maerke>}
        </span>
    );
}

/** Visningsværdi med dansk navn for enhedstype og brændsel: "Varmepumpe (heat_pump)". */
function visFeltDansk(b: VistBlad): string {
    const v = visFelt(b.vaerdi_json);
    if (/^units\.[^.]+\.type$/.test(b.sti)) return `${enhedstypeNavn(v)} (${v})`;
    if (/^units\.[^.]+\.fuel$/.test(b.sti) && BRAENDSEL[v]) return `${BRAENDSEL[v]} (${v})`;
    return v;
}

export function FeltListe({ blade, visAlle, red, fund = [], valg, gruppe, tom = "Ingen felter i dette afsnit." }: {
    blade: readonly VistBlad[];
    visAlle: boolean;
    red: Redigering;
    fund?: readonly Fund[];
    /** Valgmuligheder for felter uden tilladte værdier i kataloget (fx tarifbånd). */
    valg?: (b: VistBlad) => readonly string[] | undefined;
    /** Overskrift som bladene grupperes under (fortløbende), fx "aFRR" eller enhedens navn. */
    gruppe?: (b: VistBlad) => string;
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
    const synlige = blade.filter((b) => visAlle || !b.skjult || red.udkast.has(b.sti) || fund.some((f) => f.sti === b.sti));
    if (synlige.length === 0) return <p className="fjv-tilstand">{tom}</p>;
    // Gruppeoverskrift ved hvert skift (beregnet før render, ikke ved at mutere under map).
    const grupper = synlige.map((b) => gruppe?.(b));
    return (
        <div className="fjv-tabelrul">
            <table className="fjv-tabel kf-felter" data-layout="tabel" role="table">
                <thead role="rowgroup"><tr role="row"><th role="columnheader">Felt</th><th role="columnheader" className="fjv-h">Værdi</th><th role="columnheader">Enhed</th></tr></thead>
                <tbody role="rowgroup">
                    {synlige.map((b, i) => {
                        const g = grupper[i];
                        const overskrift: ReactNode = g !== undefined && (i === 0 || g !== grupper[i - 1]) ? <tr className="kf-gruppe" role="row"><td role="cell" colSpan={3}>{g}</td></tr> : null;
                        const k = red.udkast.get(b.sti);
                        const egneFund = fund.filter((f) => f.sti === b.sti);
                        const lang = b.vaerdi_json.length > 40;
                        const vk = værdikilde(b.sti, b.vaerdi_json);
                        const mereId = `${id}-mere-${i}`, vist = aaben(b.sti);
                        return (
                            <Fragment key={b.sti}>
                                {overskrift}
                                <tr className={k ? "kf-aendret" : undefined} data-sti={b.sti} role="row">
                                    <td role="cell">
                                        <span className="kf-feltnavn">{feltnavn(b)}</span>
                                        <button type="button" className="fjv-hjaelp kf-mere-knap" aria-expanded={vist} aria-controls={vist ? mereId : undefined}
                                            aria-label={`Forklaring og kilde: ${feltnavn(b)}`} onClick={() => skift(b.sti)}><span aria-hidden="true">i</span></button>
                                        <FeltMaerker b={b} />
                                        {egneFund.map((f) => <div key={f.besked} className="kf-felt-fejl" data-alvor={f.alvor}>{f.alvor === "fejl" ? "Fejl" : "Advarsel"}: {f.besked}</div>)}
                                    </td>
                                    <td role="cell" className="fjv-h">
                                        {red.aktiv
                                            ? <FeltInput sti={b.sti} post={b.post} gammel={b.vaerdi_json} k={k} sæt={(x) => red.sæt(b.sti, x)} valg={valg?.(b)} />
                                            : <span className="kf-vaerdi" data-lang={lang ? "true" : undefined}>{visFeltDansk(b)}</span>}
                                    </td>
                                    <td role="cell">{b.post?.enhed ?? ""}</td>
                                </tr>
                                {vist && (
                                    <tr className="kf-mere" id={mereId} role="row">
                                        <td role="cell" colSpan={3}>
                                            <div className="kf-sti">{b.sti}</div>
                                            {b.post?.forklaring && <div className="kf-forklaring">{b.post.forklaring}</div>}
                                            {b.kommentar && <div className="kf-kommentar" title="Kommentar fra kildefilen">{b.kommentar}</div>}
                                            {b.post?.kilde && <div className="kf-kilde">Kilde: {b.post.kilde}</div>}
                                            {vk && <div className="kf-kilde">{vk}</div>}
                                        </td>
                                    </tr>
                                )}
                            </Fragment>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
