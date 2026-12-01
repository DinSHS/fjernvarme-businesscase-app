//-----------------------------------------------------------------------
// #/konfiguration/<kode>/eksport — værket som udfyldt værksark (runde 12).
// Arket bygges i browseren (begge udgaver, intet Fabric-job), og listen
// "ikke med i arket" vises, FØR arket hentes. Aldrig tavst tab.
//
// Runde 14: det, modelrepoets skabelon ikke kan bære (tændt ved start,
// tankens startfyldning, balancemarkedet, nettilslutning …), står nu i
// appens egne faner Start og drift, Balancemarked og Øvrige felter.
// Kortet siger, at fanerne er appens egne (modelscriptet læser dem ikke),
// hvad der er med i dem, og hvad der stadig ikke er med.
//-----------------------------------------------------------------------

import { useMemo, type MouseEvent } from "react";
import { useHent } from "@/lib/data/hooks";
import { rutehref } from "@/lib/rute";
import { Gitter, Knap, Kort, Maerke } from "@/components/layout";
import { dkFri, visFelt } from "../vis";
import type { Eksport } from "./eksporter";
import type { Tab } from "./kort";
import { BALANCEMARKED, FINDES_IKKE, LAES_FOERST, OEVRIGE, START_OG_DRIFT } from "./lag";
import { gruppe, tabEtiket } from "./visning";
import type { Vaerkhoved } from "./hent";
import { oenskUploadFokus } from "../uploadFokus";

/** Eksporten — lazy-loadet, så xlsx-koden (fflate) og skabelonen kun hentes af den, der eksporterer. */
async function lavEksport(v: Vaerkhoved): Promise<Eksport> {
    const [{ eksporter }, { hentEksportkilde, hentSkabelon }] = await Promise.all([import("./eksporter"), import("./hent")]);
    return eksporter(await hentEksportkilde(v), await hentSkabelon());
}

/** Et almindeligt klik beder Værker om at sætte fokus på upload-kortet; ny fane eller ny side (ctrl, midterknap) gør ikke. */
function tilUpload(ev: MouseEvent<HTMLAnchorElement>) {
    if (ev.button === 0 && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !ev.altKey) oenskUploadFokus(rutehref("konfiguration"));
}

/**
 * Grunden til, at en tidsserie ikke er helt med, skrevet med dansk tusindtalsadskiller. Begynder den med de timer, linjen
 * lige har nævnt, står de ikke to gange ("6.624 timer er ikke med: de ligger uden for …").
 */
function serieGrund(grund: string, udenfor: number): string {
    if (udenfor && grund.startsWith(`${udenfor} timer `)) return `de ${grund.slice(`${udenfor} timer `.length)}`;
    return grund.replace(/^\d+/, (d) => dkFri(Number(d), 0));
}

export function EksportKort({ vaerk }: { vaerk: Vaerkhoved }) {
    // Samme nøgle = samme værk og revision; en ny revision eller "Opdatér" bygger arket igen.
    const h = useHent(`eksport:${vaerk.id}:${vaerk.revision}`, () => lavEksport(vaerk));
    const e = h.data;
    const fejl = h.fejl?.message;

    const grupper = useMemo(() => {
        const m = new Map<string, Tab[]>();
        for (const t of e?.plan.ikkeMed ?? []) m.set(gruppe(t.sti), [...(m.get(gruppe(t.sti)) ?? []), t]);
        return [...m.entries()];
    }, [e]);

    const hent = () => {
        if (!e) return;
        const url = URL.createObjectURL(new Blob([e.bytes as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
        const a = document.createElement("a");
        a.href = url; a.download = e.filnavn;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
    };

    if (fejl) {
        return (
            <Gitter>
                <Kort titel="Eksportér værksark" afgraensning={`${vaerk.kode} · revision ${vaerk.revision}`}
                    budskab="Værket kan ikke eksporteres til værksarket."
                    fod="Skabelonen er modelrepoets vaerksdata_skabelon.xlsx ved den pinnede commit; arket skal kunne læses af scripts/vaerksark_til_yaml.py uændret. Appens egne faner (Start og drift, Balancemarked, Øvrige felter) læses af appen, ikke af modelscriptet; Læs først er kun vejledning.">
                    <p className="kf-svar" data-tone="fejl" role="alert">{fejl}</p>
                </Kort>
            </Gitter>
        );
    }
    const p = e?.plan;
    const n = p?.ikkeMed.length ?? 0;
    const serier = p?.serier ?? [];
    const lag = p?.lagantal ?? {};
    return (
        <Gitter>
            <Kort titel="Eksportér værksark" afgraensning={`${vaerk.kode} · revision ${vaerk.revision}`}
                // Slutgennemgangen (CLS): budskabet har sin plads, knappen står spærret, og listen har et skelet, mens arket
                // bygges. Før kom liste og knap først med planen og skubbede fodnoten 274 px ned.
                budskab={<span className="fjv-budskab-plads">{!p ? "Arket bygges …" : n === 0
                    ? "Hele værket står i værksarket: modelrepoets faner og appens egne faner har hvert felt."
                    : `${n} ${n === 1 ? "felt er" : "felter er"} ikke med i arket. Se listen, før du henter arket. Resten af værket står i modelrepoets faner og i appens egne.`}</span>}
                handling={
                    <div className="kf-handlinger">
                        {e ? <Knap onClick={hent}>Hent {e.filnavn}</Knap> : <Knap disabled title="Arket bygges">Hent værksark</Knap>}
                        {/* Runde 20 (designplanen 3.5.2): rundturen eksport → Excel → upload havde ingen vej tilbage ved knappen.
                            Linket har knappens skriftstørrelse (stille knap), så det ikke står større end knapteksten. */}
                        <a className="fjv-knap fjv-linkknap" data-variant="stille" href={rutehref("konfiguration")} onClick={tilUpload}>Upload rettet ark</a>
                    </div>
                }
                fod={<>Arket er modelrepoets <span className="fjv-mono">vaerksdata_skabelon.xlsx</span> (ved den pinnede commit) udfyldt med værket; vejledning, dropdowns og formatering i dens faner er skabelonens. De tre faner <em>{START_OG_DRIFT}</em>, <em>{BALANCEMARKED}</em> og <em>{OEVRIGE}</em> er <strong>appens egne (egen antagelse)</strong>: modelrepoets script læser dem ikke; appen læser dem ved upload og lægger værdierne oven på scriptets læsning. Kører du scriptet selv på arket, får du derfor en case uden dem. I appens faner betyder en tom celle, at appen ikke rører feltet (modelscriptets værdi); {FINDES_IKKE} betyder, at feltet ikke sættes. Ret arket i Excel, og <a className="fjv-lnk" href={rutehref("konfiguration")} onClick={tilUpload}>upload det rettede ark</a> i kortet Upload værksark på siden Værker. Appen genkender det og gemmer dine ændringer som revision {vaerk.revision + 1} af {vaerk.navn}. Uploades det som et nyt værk, får værket hele indholdet, også appens faner. Felterne på listen "ikke med i arket" beholder deres værdi ved genupload.</>}>
                {!p && (
                    <div className="fjv-skelet-raekker" role="status" aria-busy="true" aria-label="Henter data">
                        {Array.from({ length: 6 }, (_, i) => <div key={i} className="fjv-skelet" />)}
                    </div>
                )}
                {/* Det, der er med, er en almindelig punktliste; kun afvigelserne (ikke med, tom, syntese, bemærk) har et mærke. */}
                {p && (
                    <ul className="kf-fund" aria-label="Indhold i arket">
                        <li data-med=""><span>Modelrepoets faner: anlæg (også slåede-fra enheder), tanke, varmepumpernes målepunkter, priser, eltarif, DMI-område og priszone.</span></li>
                        <li data-fane={LAES_FOERST} data-med=""><span><strong>{LAES_FOERST}</strong> (appens egen fane, forrest): værkets navn og revision, hvad fanerne og farverne betyder, og {p.lagafvigelser.length === 0 ? "at modellens faner her viser det, modellen bruger" : `${dkFri(p.lagafvigelser.length, 0)} ${p.lagafvigelser.length === 1 ? "sted" : "steder"}, hvor modellens faner IKKE viser det, modellen bruger`}.</span></li>
                        <li data-fane={START_OG_DRIFT} data-med=""><span><strong>{START_OG_DRIFT}</strong> (appens egen fane): {dkFri(lag[START_OG_DRIFT] ?? 0, 0)} felter: i drift, tændt ved start, start/stop-logik, CO₂-faktor, idriftsættelsesår og noter pr. enhed; indhold ved start, varmetab og slut-som-start pr. tank.</span></li>
                        <li data-fane={BALANCEMARKED} data-med={(lag[BALANCEMARKED] ?? 0) > 0 ? "" : undefined}>{(lag[BALANCEMARKED] ?? 0) > 0 ? null : <Maerke>tom</Maerke>}<span><strong>{BALANCEMARKED}</strong> (appens egen fane): {(lag[BALANCEMARKED] ?? 0) > 0 ? `${dkFri(lag[BALANCEMARKED], 0)} felter: metode, budstrategi, lofter i alt og pr. enhed og marked, reservationsregler og enhedernes budfelter.` : "værket har intet balancemarked; fanen står klar til at blive udfyldt."}</span></li>
                        <li data-fane={OEVRIGE} data-med=""><span><strong>{OEVRIGE}</strong> (appens egen fane): {dkFri(lag[OEVRIGE] ?? 0, 0)} felter, som hverken modelrepoets faner eller de to andre har, hvert med sti, værdi og forklaring fra feltkataloget.</span></li>
                        {serier.map((s) => (
                            <li key={s.rolle} data-med={s.med && !s.udenfor ? "" : undefined}>
                                {s.med && !s.udenfor ? null : <Maerke tone="advarsel">{s.med ? "delvis" : "ikke med"}</Maerke>}
                                <span>{s.rolle === "varmelast" ? "Målt varmelast (Timedata)" : "Målt solvarme (arket Solvarme)"}: {dkFri(s.med, 0)} timer{s.udenfor ? `; ${dkFri(s.udenfor, 0)} timer er ikke med` : ""}{s.grund ? `: ${serieGrund(s.grund, s.udenfor)}` : ""}.</span>
                            </li>
                        ))}
                        {!serier.some((s) => s.rolle === "varmelast") && <li><Maerke>syntese</Maerke><span>Ingen aktiv målt varmelast: Timedata er tom, og årsproduktionen (B3) er sat, så modelscriptet skalerer samme varmelastparametre som værket har, hvis de er Andebys × en faktor.</span></li>}
                        {p.noter.map((x) => <li key={x}><Maerke tone="advarsel">bemærk</Maerke><span>{x}</span></li>)}
                        {p.udfyldes.length > 0 && (
                            <li>
                                <Maerke tone="advarsel">udfyldes</Maerke>
                                <details className="fjv-fold" data-vaegt="let">
                                    <summary>{dkFri(p.udfyldes.length, 0)} {p.udfyldes.length === 1 ? "time" : "timer"} i solprofilen, som modelscriptet selv udfylder ved upload som nyt værk</summary>
                                    <div className="fjv-tabelrul"><table className="fjv-tabel" data-layout="tabel" aria-label="Timer, modelscriptet udfylder">
                                        <thead><tr><th>Time (UTC, start)</th><th className="fjv-h">MW, som scriptet skriver</th><th>Hvordan</th></tr></thead>
                                        <tbody>
                                            {p.udfyldes.map((u) => (
                                                <tr key={u.ms}>
                                                    <td className="fjv-fast">{new Date(u.ms).toISOString().slice(0, 16).replace("T", " ")}</td>
                                                    <td className="fjv-h">{u.v.toFixed(6).replace(".", ",")}</td>
                                                    <td>{u.hvordan === "nat" ? "nattetime i enden: 0" : "lineært mellem nabotimerne"}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table></div>
                                </details>
                            </li>
                        )}
                    </ul>
                )}
            </Kort>
            {p && p.lagafvigelser.length > 0 && (
                <Kort titel="Her bruger modellen ikke det, modellens faner viser" afgraensning={`${p.lagafvigelser.length} ${p.lagafvigelser.length === 1 ? "sted" : "steder"} · står også i fanen Læs først`}
                    budskab="Retter du en af disse celler i modellens faner, gælder rettelsen; ellers gælder cellen til højre."
                    fod="Regnet af forskellen mellem modelscriptets læsning af modellens faner og det værk, appen gemmer ved upload.">
                    <div className="fjv-tabelrul"><table className="fjv-tabel" data-layout="tabel" aria-label="Hvor modellens faner ikke viser det, modellen bruger">
                        <thead><tr><th>Hvor</th><th>Hvad der gælder i stedet</th><th>Cellen, der gælder</th></tr></thead>
                        <tbody>{p.lagafvigelser.map((x) => <tr key={x.hvor}><td>{x.hvor}</td><td>{x.hvad}</td><td><span className="fjv-mono fjv-fast">{x.celle}</span></td></tr>)}</tbody>
                    </table></div>
                </Kort>
            )}
            {p && n > 0 && (
                <Kort titel="Ikke med i arket" afgraensning={`${n} ${n === 1 ? "felt" : "felter"} i ${grupper.length} ${grupper.length === 1 ? "gruppe" : "grupper"}`}
                    budskab="Værkets værdi til venstre; til højre det, et nyt værk får ved upload af arket. Ved genupload som revision røres disse felter ikke."
                    fod="Listen er regnet i browseren ud fra modelscriptets egne regler og appens faner; gaten uploader eksporten af hvert værk i kataloget som et nyt værk gennem importens egen kode og kræver, at listen er præcis forskellen (viden/vaerktoej/tjek_eksport_rundtur.py).">
                    <div className="kf-ikke-med">
                        {grupper.map(([g, liste]) => (
                            <details key={g} className="fjv-fold" data-vaegt="let" open={grupper.length <= 6}>
                                <summary><span><strong>{g}</strong> · {liste.length} {liste.length === 1 ? "felt" : "felter"}{liste[0].grund ? `: ${liste[0].grund}` : ""}</span></summary>
                                <div className="fjv-tabelrul"><table className="fjv-tabel" data-layout="tabel">
                                    <thead><tr><th>Felt</th><th>Værket</th><th>Nyt værk fra arket</th></tr></thead>
                                    <tbody>
                                        {liste.map((t) => (
                                            <tr key={t.sti}>
                                                <td>{tabEtiket(t.sti)} <span className="kf-sti">{t.sti}</span></td>
                                                <td>{t.værk === null ? "–" : visFelt(t.værk)}</td>
                                                <td>{t.script === null ? "ikke med" : visFelt(t.script)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table></div>
                            </details>
                        ))}
                    </div>
                </Kort>
            )}
        </Gitter>
    );
}
