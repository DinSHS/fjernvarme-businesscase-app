//-----------------------------------------------------------------------
// "Sådan er en analyse sammensat" (brief 17 pkt. 3): værk → scenarie →
// periode → indstillinger → kørsel → sammenligning → anbefaling, med ét
// konkret eksempel regnet af data (demo-parret P1, ellers det første par).
// Sammenklappelig; valget huskes i localStorage (try/catch — siden virker uden).
//-----------------------------------------------------------------------

import { useState } from "react";
import { Maerke } from "@/components/layout";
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
 *
 * Slutgennemgangen: forklaringen er en fold på én linje, ikke et kort, og den står fra første billede. Lukket er
 * summary-teksten eksemplet (eller den generelle sætning, mens kørslerne hentes); proceslinjen vises først, når folden
 * åbnes. Uden et gemt valg er den lukket, også mens kørslerne hentes, og åbner kun i en tom installation. Før var
 * kortet tomt under hentningen og skubbede "Alle kørsler" 96 px ned, når kørslerne kom.
 */
export function SammensaetningForklaring({ eksempel, ingenKoersler }: { eksempel: { ref: ListeRaekke; scen: ListeRaekke } | null; ingenKoersler: boolean | undefined }) {
    const [gemt, setGemt] = useState(læsSkjult);
    const skjult = gemt ?? ingenKoersler !== true;
    const ek = eksempel ? eksempelTekster(eksempel.ref, eksempel.scen) : null;
    const spørgsmål = eksempel?.scen.spoergsmaal;
    const budskab = eksempel
        ? `Eksempel${spørgsmål ? ` ("${spørgsmål}")` : ""}: scenariet er ${deltaOrd(eksempel.scen.delta) ?? "–"} end referencen, og anbefalingen er "${eksempel.scen.vurdering?.maerke ?? "–"}".`
        : "En kørsel er et værk med scenariets ændringer, en periode og indstillinger; svaret er differensen mod en reference.";
    return (
        <details className="fjv-fold fjv-a-sammensat" data-vaegt="let" open={!skjult}
            onToggle={(e) => { const aaben = e.currentTarget.open; if (aaben === skjult) { gemSkjult(!aaben); setGemt(!aaben); } }}>
            <summary><span><span className="fjv-a-sammensat-titel">Sådan er en analyse sammensat.</span> {budskab}</span></summary>
            <div className="fjv-a-sammensat-indhold">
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
                    // Trinene skilles med → som i proceslinjen; · står inde i indstillingernes tekst. Summary har sagt "Eksempel".
                    <p className="fjv-a-proces-eks">
                        {TRIN.filter((t) => t.id !== "anbefaling").map((t) => ek[t.id]).join(" → ")}
                        {eksempel?.scen.vurdering && <> → <Maerke tone={eksempel.scen.vurdering.tone}>{ek.anbefaling}</Maerke></>}
                    </p>
                )}
                <p className="fjv-a-sammensat-fod">Teksterne bag ⓘ er fra ordlisten og "Sådan bruger du appen". Læs mere om <a className="fjv-lnk" href={DIFFERENSMETODEN_HREF}>differensmetoden</a> under Information,
                    eller se <a className="fjv-lnk" href="#/analyser/anbefalinger">alle anbefalinger</a>.</p>
            </div>
        </details>
    );
}
