//-----------------------------------------------------------------------
// Historie- og anbefalingskortet øverst på sammenligningssiden (brief 15 A/A2).
//-----------------------------------------------------------------------

import { useState } from "react";
import { Knap, Kort, Maerke } from "@/components/layout";
import { kvitter } from "@/lib/kvittering";
import { rutehref } from "@/lib/rute";
import { nytScenarieHref } from "../scenarier/nyt-rute";
import { tal } from "@/lib/format";
import { ANNUITET_HREF, ANNUITET_SKRIDT, HELAAR_DOEGN, type Par, type Vurdering } from "./anbefaling";
import { AARSTAL, KATEGORIER } from "./anbefaling.data";

/**
 * Næste skridt med link: "Kør helåret …" → Scenarier med værk og knap valgt. Forslaget om en længere tidsgrænse
 * (testrapportens afsnit 2a) linker til det scenarie, hvis tidsgrænse skal sættes op.
 */
export function NaesteSkridt({ skridt, vaerkKode, knap, tidsgraense }: { skridt: readonly string[]; vaerkKode: string | null; knap: string | null; tidsgraense?: Vurdering["tidsgraense"] }) {
    if (!skridt.length) return null;
    // Med helåret i ruten (del I, I3; UX-3.1j-B): uden periodesegmentet åbnede siden med standarden, vintervinduet.
    const href = vaerkKode ? nytScenarieHref(vaerkKode, knap ?? undefined, "helaar") : rutehref("scenarier");
    return (
        <ol className="fjv-a-liste">
            {skridt.map((s) => (
                <li key={s}>{s}{/^Kør helåret/.test(s) && <> — <a className="fjv-lnk" href={href}>Bestil helårskørsel</a></>}
                    {/* Runde 16, punkt 2a: før henviste skridtet til en fil i viden/, som brugeren ikke kan se. */}
                    {ANNUITET_SKRIDT.test(s) && <> — <a className="fjv-lnk" href={ANNUITET_HREF}>Se formlen</a></>}
                    {tidsgraense && s === tidsgraense.tekst && tidsgraense.scenarieIder.map((id, i) => (
                        <span key={id}> — <a className="fjv-lnk" href={rutehref("scenarier", id)}>Sæt tidsgrænsen på {tidsgraense.roller[i]}</a></span>
                    ))}</li>
            ))}
        </ol>
    );
}

/**
 * Kopiér tekst til udklipsholderen. Det lykkedes: en kvittering (runde 17 — før skiftede knappens tekst et øjeblik, og det
 * blev ikke læst op). Det mislykkedes (intet clipboard-API): beskeden bliver ved knappen, hvor brugeren kan markere teksten selv.
 */
export function KopierKnap({ tekst, etiket = "Kopiér som tekst" }: { tekst: string; etiket?: string }) {
    const [status, setStatus] = useState<"" | "fejl">("");
    const kopiér = async () => {
        try {
            await navigator.clipboard.writeText(tekst);
            setStatus("");
            kvitter({ titel: "Kopieret", tekst: "Teksten ligger i udklipsholderen." });
        } catch {
            setStatus("fejl");
            window.setTimeout(() => setStatus(""), 4000);
        }
    };
    return (
        <Knap variant="sekundaer" onClick={kopiér} title="Til en mail eller et bestyrelsesnotat">
            {status === "fejl" ? "Kunne ikke kopiere — markér teksten" : etiket}
        </Knap>
    );
}

/**
 * `koersler`: hvilke to kørsler teksten er regnet af, i klartekst (runde 15, mail 2) — de samme to, i de samme roller,
 * som sidens nøgletal. Kortet bytter aldrig selv roller: det gør siden, for alle kort på én gang (data.ts › sideRoller).
 */
export function HistorieKort({ par, historie, koersler }: { par: Par; historie: string; koersler: string }) {
    return (
        <Kort titel="Scenariet fortalt" afgraensning={`${par.scen.navn} mod ${par.ref.navn}`}
            budskab={historie}
            handling={<KopierKnap tekst={historie} />}
            fod={`${koersler} Det er de samme to kørsler som nøgletallene ovenfor. Regnet af de frosne input og resultaterne; tallene er afrundet efter appens anbefalingsregler.`} />
    );
}

export function AnbefalingKort({ v, vaerkKode, kopiTekst }: { v: Vurdering; vaerkKode: string | null; kopiTekst: string }) {
    return (
        <Kort titel="Anbefaling" afgraensning={`${v.maerke.toLowerCase()} — efter appens anbefalingsregler`}
            budskab={v.saetning}
            handling={<div className="fjv-a-raekke"><Maerke tone={v.tone}>{v.maerke}</Maerke><KopierKnap tekst={kopiTekst} etiket="Kopiér" /></div>}
            fod={<>{KATEGORIER[v.kategori]?.betydning}{v.investering ? ` ${v.investering}` : ""}</>}>
            <p className="fjv-brod"><strong>Begrundelse:</strong> {v.begrundelse}</p>
            {/* Fund 3.1 (den uafhængige test 18. november 2026): intet "skaleret til et år". Kortet siger, hvad beløbet gælder. */}
            {v.sammenlignelig && v.delta !== null && v.doegn !== null && (
                <p className="fjv-brod">{v.aarligt !== null
                    ? AARSTAL.tekst_helaar.replace("{doegn}", tal(v.doegn))
                    : AARSTAL.tekst_kortere.replace("{doegn}", tal(v.doegn)).replace("{helaar}", String(HELAAR_DOEGN))}</p>
            )}
            {v.forbehold.length > 0 && (
                <div className="fjv-brod"><strong>Forbehold</strong>
                    <ul className="fjv-a-liste">{v.forbehold.map((f) => <li key={f.id}>{f.tekst}</li>)}</ul>
                </div>
            )}
            {v.noter.length > 0 && (
                <div className="fjv-brod fjv-a-svag"><strong>Noter</strong>
                    <ul className="fjv-a-liste">{v.noter.map((f) => <li key={f.id}>{f.tekst}</li>)}</ul>
                </div>
            )}
            <div className="fjv-brod"><strong>Næste skridt</strong><NaesteSkridt skridt={v.naesteSkridt} vaerkKode={vaerkKode} knap={v.knap} tidsgraense={v.tidsgraense} /></div>
        </Kort>
    );
}
