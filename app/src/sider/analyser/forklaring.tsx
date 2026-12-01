//-----------------------------------------------------------------------
// "Sådan er en analyse sammensat" (brief 17 pkt. 3): værk → scenarie →
// periode → indstillinger → kørsel → sammenligning → anbefaling, med ét
// konkret eksempel regnet af data (demo-parret P1, ellers det første par).
// Sammenklappelig; valget huskes i localStorage (try/catch — siden virker uden).
//-----------------------------------------------------------------------

import { useState } from "react";
import { Knap, Kort, Maerke } from "@/components/layout";
import { Hjaelp } from "@/components/layout/Hjaelp";
import { DIFFERENSMETODEN_HREF, TRIN } from "./liste-tekster";
import { eksempelTekster } from "./liste-visning";
import { deltaOrd, type ListeRaekke } from "./sammensaetning";

const NØGLE = "fjv.analyser.forklaring.skjult";

/** Det gemte valg: sand = skjult, falsk = vist, undefined = intet valg endnu (så afgør antallet af kørsler). */
function læsSkjult(): boolean | undefined {
    try {
        const v = window.localStorage.getItem(NØGLE);
        return v === "1" ? true : v === "0" ? false : undefined;
    } catch { return undefined; }
}
function gemSkjult(v: boolean): void {
    try { window.localStorage.setItem(NØGLE, v ? "1" : "0"); } catch { /* privat vindue o.l.: valget huskes bare ikke */ }
}

/**
 * Runde 20 (designplanen 3.2.2): trinene er en vandret proceslinje, ikke syv ens kasser. Alle syv titler har samme
 * udtryk; teksten og linket til ordlisten eller differensmetoden står bag ⓘ. Eksemplet er én linje under linjen.
 * Uden kørsler er forklaringen åben; ellers lukket, til brugeren åbner den. ingenKoersler er undefined, mens kørslerne
 * hentes: uden et gemt valg tegnes kortet så først, når svaret er kommet. Før stod det lukket under hentningen og
 * sprang op, når listen kom tilbage tom, så "Alle kørsler" rykkede ned.
 */
export function SammensaetningForklaring({ eksempel, ingenKoersler }: { eksempel: { ref: ListeRaekke; scen: ListeRaekke } | null; ingenKoersler: boolean | undefined }) {
    const [gemt, setGemt] = useState(læsSkjult);
    if (gemt === undefined && ingenKoersler === undefined) return null;
    const skjult = gemt ?? !ingenKoersler;
    const skift = () => { gemSkjult(!skjult); setGemt(!skjult); };
    const ek = eksempel ? eksempelTekster(eksempel.ref, eksempel.scen) : null;
    const spørgsmål = eksempel?.scen.spoergsmaal;
    const budskab = eksempel
        ? `Eksempel${spørgsmål ? ` ("${spørgsmål}")` : ""}: scenariet er ${deltaOrd(eksempel.scen.delta) ?? "–"} end referencen, og anbefalingen er "${eksempel.scen.vurdering?.maerke ?? "–"}".`
        : "En kørsel er et værk med scenariets ændringer, en periode og indstillinger; svaret er differensen mod en reference.";
    return (
        <Kort titel="Sådan er en analyse sammensat" afgraensning={eksempel ? "med et eksempel fra demo-kørslerne" : undefined} budskab={budskab}
            handling={<Knap variant="sekundaer" onClick={skift} title={skjult ? "Vis forklaringen" : "Skjul forklaringen (valget huskes)"}>{skjult ? "Vis forklaring" : "Skjul"}</Knap>}
            fod={skjult ? undefined : <>Teksterne bag ⓘ er fra ordlisten og "Sådan bruger du appen". Læs mere om <a className="fjv-lnk" href={DIFFERENSMETODEN_HREF}>differensmetoden</a> under Information,
                eller se <a className="fjv-lnk" href="#/analyser/anbefalinger">alle anbefalinger</a>.</>}>
            {!skjult && <>
                <ol className="fjv-a-proces" aria-label="Trinene i en analyse">
                    {TRIN.map((t, i) => (
                        <li key={t.id} data-trin={t.id}>
                            <span className="fjv-nr" aria-hidden="true">{i + 1}</span>
                            <span className="fjv-a-proces-titel">{t.titel}</span>
                            <Hjaelp navn={`Forklaring: ${t.titel}`}>
                                {t.tekst}
                                {t.href && <> <a className="fjv-lnk" href={t.href}>{t.href === DIFFERENSMETODEN_HREF ? "Læs mere om differensmetoden" : "Læs mere i ordlisten"}</a></>}
                            </Hjaelp>
                        </li>
                    ))}
                </ol>
                {ek && (
                    // Trinene skilles med → som i proceslinjen; · står inde i indstillingernes tekst. Budskabet har sagt "Eksempel".
                    <p className="fjv-a-proces-eks">
                        {TRIN.filter((t) => t.id !== "anbefaling").map((t) => ek[t.id]).join(" → ")}
                        {eksempel?.scen.vurdering && <> → <Maerke tone={eksempel.scen.vurdering.tone}>{ek.anbefaling}</Maerke></>}
                    </p>
                )}
            </>}
        </Kort>
    );
}
