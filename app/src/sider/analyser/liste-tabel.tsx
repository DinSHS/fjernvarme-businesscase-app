//-----------------------------------------------------------------------
// Kørselslistens tabel (brief 17): grupperet eller kronologisk, alle kolonner
// sorterbare (klik på overskriften), forklaring (ⓘ) pr. kolonne med link til
// ordlisten, "Flere kolonner" og et kort pr. kørsel på smal skærm.
//
// Egen komponent i området: fundamentets `Tabel` har ingen grupperækker og
// ingen klikbare overskrifter. Klasserne (`fjv-tabel`, data-layout="tabel")
// er fundamentets, så typografi og layout-tjek er de samme.
//-----------------------------------------------------------------------

import type { ReactNode } from "react";
import { roundsToZero } from "@/ibcs";
import { Maerke, StatusMaerke } from "@/components/layout";
import { tal, tidspunkt } from "@/lib/format";
import { absolutGab, koerselsVarighed, modtaget, type Koersel } from "./beregn";
import { gabPct, varighed } from "./fmt";
import { Hjaelp } from "@/components/layout/Hjaelp";
import { ANKRE, KOLONNE_FORKLARING, ordHref } from "./liste-tekster";
import { KOLONNER, type Kol } from "./liste-visning";
import { deltaOrd, OPRINDELSE_ETIKET, type Gruppe, type ListeRaekke, type Sortering } from "./sammensaetning";
import { DeltaTal, TKR, tkr } from "./ibcs-grafer";
import { TidsgraenseMaerke } from "./dele";


const stop = (e: React.MouseEvent) => e.stopPropagation();

/**
 * Kørselslinkets tilgængelige navn: scenariets navn, værket og perioden (Codex-review af runde 16). Linkets synlige
 * tekst er kun navnet, og parflowet giver alle par af samme spørgsmål samme navne — i en skærmlæsers linkliste stod
 * samme spørgsmål for januar og juni som to ens links. Den synlige tekst står først i navnet (WCAG 2.5.3).
 */
const linknavn = (r: ListeRaekke) => `${r.scenarie?.navn ?? r.side.navn} (${r.side.vaerkNavn}, ${r.periode.datoer})`;

/**
 * `indryk`: dybden i familiens træ vises kun, når rækkerne står i træets rækkefølge. `grupperet`: gruppens overskrift og
 * kolonnen Periode siger værk og periode, så de står ikke en tredje gang under navnet (slutgennemgangen, runde 20).
 */
function Navn({ r, indryk, grupperet }: { r: ListeRaekke; indryk: boolean; grupperet: boolean }) {
    const d = indryk ? r.dybde : 0;
    return (
        <div className="fjv-a-kl-navn" data-dybde={d || undefined} style={{ marginLeft: d ? `${(d - 1) * 12}px` : undefined }}>
            {/* Runde 16 (UX-gennemgangen 3.3): rækken kunne kun åbnes med musen (onClick på <tr>). Navnet er nu et link
                til kørslen — et fokusstop, som Enter åbner, og som en skærmlæser læser som et link. `stop`: linket
                navigerer selv, så rækkens klik ikke åbner én gang til. */}
            <a className="fjv-lnk fjv-a-kl-titel" href={`#/analyser/${r.k.id}`} onClick={stop} aria-label={linknavn(r)}>{r.scenarie?.navn ?? r.side.navn}</a>
            {r.spoergsmaal && <span className="fjv-a-kl-spm">{r.spoergsmaal}</span>}
            {/* Fund 3.3: parflowet giver alle par af samme spørgsmål samme navn — perioden skelner dem, lige ved navnet. */}
            {!grupperet && <span className="fjv-a-kl-lille fjv-a-svag">{r.side.vaerkNavn} · {r.periode.datoer}</span>}
        </div>
    );
}

/**
 * Kolonnen "Oprindelse". Eksporteret til test (information/r15c_loesning.spec.tsx). Oprindelsen er almindelig tekst; kun
 * røgtesten er et mærke, fordi den er en advarsel (slutgennemgangen: "Bestilt i appen" stod som grå pille i hver række).
 */
export function OprindelseCelle({ r }: { r: ListeRaekke }) {
    const o = r.oprindelse;
    return (
        <div className="fjv-a-kl-stak">
            {o.type === "roegtest" ? <Maerke tone="advarsel">{o.etiket}</Maerke> : <span className="fjv-a-kl-oprindelse">{o.etiket}</span>}
            {/* P2-6: en README-reference, der blev kørt som teknisk prøve (probe-…), beholder røgtestmærket. */}
            {o.type !== "roegtest" && o.roegtest && <span title="Scenariet bærer et teknisk testnavn (probe-…): kørslen er en prøve af kørselsvejen, som også opfylder kravene til en README-reference."><Maerke tone="advarsel">{OPRINDELSE_ETIKET.roegtest}</Maerke></span>}
            {o.detalje && <span className="fjv-a-kl-lille fjv-a-svag" title={o.readme ? `README-referencetal: ${o.readme.navn} (${o.readme.vindue})` : undefined}>{o.detalje}</span>}
        </div>
    );
}

function Markeder({ r }: { r: ListeRaekke }) {
    const m = r.markeder;
    return (
        <div className="fjv-a-kl-stak">
            <span>{m.tekst}</span>
            {m.spor && <a className="fjv-a-kl-lille fjv-lnk" href={ordHref(m.spor === "A" ? ANKRE.sporA : ANKRE.sporB)} onClick={stop}
                title={m.spor === "A" ? "Spor A: en øvre grænse ved fri reservation" : "Spor B: med værkets faktiske reservation som loft"}>Spor {m.spor}</a>}
        </div>
    );
}

/** ΔRef i t.kr. med virkningsfarve (omkostning: op = dårligt) og ordet under, så kolonnen forbliver smal (IBCS.md §2–3). */
function Delta({ r }: { r: ListeRaekke }) {
    if (r.delta === null) return <span className="fjv-a-svag">–</span>;
    const ord = roundsToZero(r.delta, TKR) ? "samme" : r.delta > 0 ? "dyrere" : "billigere";
    return (
        <span className="fjv-a-kl-delta" title={deltaOrd(r.delta) ?? undefined}>
            <span><DeltaTal v={r.delta} polaritet={-1} /></span><span className="fjv-a-kl-lille fjv-a-svag">{ord}</span>
        </span>
    );
}

/** Rollen i grupperet visning, hvor gruppens overskrift siger resten. */
const KORT_ROLLE: Partial<Record<string, string>> = { reference: "Reference", scenarie: "Scenarie" };

/** Cellernes indhold pr. kolonne-id (kolonnernes navne og rækkefølge: `KOLONNER` i liste-visning.ts). */
const VIS: Record<string, (r: ListeRaekke, k: Koersel, indryk: boolean, grupperet: boolean) => ReactNode> = {
    spoergsmaal: (r, _k, indryk, grupperet) => <Navn r={r} indryk={indryk} grupperet={grupperet} />,
    aendringer: (r) => <span className="fjv-a-kl-aendr">{r.aendringer}</span>,
    // Grupperet siger gruppens overskrift, hvilket par det er; rollen er så kun "Reference" eller "Scenarie" (den fulde
    // tekst står i title og i kronologisk visning).
    rolle: (r, _k, _i, grupperet) => <span className={r.rolle.type === "gentagelse" ? "fjv-a-svag" : undefined}
        title={grupperet && KORT_ROLLE[r.rolle.type] ? r.rolle.tekst : undefined}>{grupperet ? KORT_ROLLE[r.rolle.type] ?? r.rolle.tekst : r.rolle.tekst}</span>,
    oprindelse: (r) => <OprindelseCelle r={r} />,
    periode: (r) => <div className="fjv-a-kl-stak"><span>{r.periode.laengde ?? "–"}</span><span className="fjv-a-kl-lille fjv-a-svag fjv-fast">{r.periode.datoer}</span></div>,
    markeder: (r) => <Markeder r={r} />,
    varmelast: (r) => (
        <div className="fjv-a-kl-stak" title={r.varmelast.sha256 ? `sha256 ${r.varmelast.sha256}` : r.varmelast.maalt ? undefined : "Regnet af udetemperaturen"}>
            <span>{r.varmelast.tekst}</span>
            {r.varmelast.navn && <span className="fjv-a-kl-lille fjv-a-svag fjv-a-kl-fil">{r.varmelast.navn}</span>}
        </div>
    ),
    objektiv: (_r, k) => <span title={k.objektiv_dkk == null ? undefined : `${tal(k.objektiv_dkk)} kr.`}>{tkr(k.objektiv_dkk)}</span>,
    delta: (r) => <Delta r={r} />,
    anbefaling: (r) => (r.vurdering ? <Maerke tone={r.vurdering.tone}>{r.vurdering.maerke}</Maerke> : <span className="fjv-a-svag">–</span>),
    status: (_r, k) => <div className="fjv-a-kl-stak"><StatusMaerke status={k.status} /><TidsgraenseMaerke k={k} /></div>,
    vaerk: (r) => r.side.vaerkNavn,
    modtaget: (_r, k) => tidspunkt(modtaget(k)),
    gab: (_r, k) => { const g = absolutGab(k); return k.opnaaet_gap != null ? gabPct(k.opnaaet_gap) : g.rel != null ? `≤ ${gabPct(g.rel)}` : "–"; },
    varighed: (_r, k) => { const v = koerselsVarighed(k); return v == null ? "–" : varighed(v); },
    bestilt_af: (_r, k) => `${k.bestilt_af}${k.kilde === "notebook" ? " · notebook" : ""}`,
};

export interface TabelProps {
    grupper: readonly Gruppe[] | null;
    raekker: readonly ListeRaekke[];
    flere: boolean;
    sortering: Sortering | null;
    onSorter: (kolonne: string) => void;
    valgte: readonly string[];
    onVaelg: (id: string) => void;
    onAabn: (id: string) => void;
    /** Levende status pr. kørsels-id. */
    levende: ReadonlyMap<string, Koersel>;
}

function Overskrift({ k, sortering, onSorter }: { k: Kol; sortering: Sortering | null; onSorter: (k: string) => void }) {
    const aktiv = sortering?.kolonne === k.id;
    const f = KOLONNE_FORKLARING[k.id];
    return (
        <th className={k.tal ? "fjv-h" : undefined} aria-sort={aktiv ? (sortering!.retning === 1 ? "ascending" : "descending") : "none"} data-kolonne={k.id}>
            <span className="fjv-a-kl-th">
                <button type="button" className="fjv-a-kl-sort" onClick={() => onSorter(k.id)}
                    title={`Sortér efter ${k.navn.toLowerCase()}${aktiv ? (sortering!.retning === 1 ? " (faldende)" : " (stigende)") : ""}`}>
                    {k.navn}<span className="fjv-a-kl-pil" aria-hidden="true">{aktiv ? (sortering!.retning === 1 ? " ▲" : " ▼") : " ↕"}</span>
                </button>
                {/* Runde 17: forklaringen i en popover (før kun som title på et link — ulæselig på touch og tastatur). */}
                {f && <Hjaelp navn={`Forklaring: ${k.navn}`}><p>{f.tekst}</p>{f.href && <p><a href={f.href}>Læs mere i ordlisten</a></p>}</Hjaelp>}
            </span>
        </th>
    );
}

export function KoerselTabel({ grupper, raekker, flere, sortering, onSorter, valgte, onVaelg, onAabn, levende }: TabelProps) {
    const kolonner = KOLONNER.filter((k) => flere || !k.flere);
    const indryk = !sortering || sortering.kolonne === "spoergsmaal";
    const n = kolonner.length + 1;
    const række = (r: ListeRaekke) => {
        const k = levende.get(r.k.id) ?? r.k;
        return (
            <tr key={r.k.id} data-valgbar="true" aria-selected={valgte.includes(r.k.id) ? true : undefined} onClick={() => onAabn(r.k.id)}
                data-rolle={r.rolle.type} data-oprindelse={r.oprindelse.type} title="Åbn kørslen">
                {/* Etiketten er klikmålet, 24 × 24 px (del E, B4); et klik på den åbner ikke kørslen (rækkens onClick). */}
                <td><label className="fjv-a-vaelg-maal" onClick={stop}><input type="checkbox" className="fjv-a-vaelg" aria-label="Vælg til sammenligning" checked={valgte.includes(r.k.id)}
                    onChange={() => onVaelg(r.k.id)} /></label></td>
                {kolonner.map((c) => <td key={c.id} className={c.tal ? "fjv-h" : undefined} data-kolonne={c.id}>{VIS[c.id](r, k, indryk, grupper !== null)}</td>)}
            </tr>
        );
    };
    const kort = (r: ListeRaekke) => {
        const k = levende.get(r.k.id) ?? r.k;
        return (
            <li key={r.k.id} className="fjv-a-kl-kort" data-rolle={r.rolle.type} data-oprindelse={r.oprindelse.type}
                aria-selected={valgte.includes(r.k.id) ? true : undefined}>
                <div className="fjv-a-kl-kort-top">
                    <label className="fjv-a-vaelg-maal"><input type="checkbox" className="fjv-a-vaelg" aria-label="Vælg til sammenligning" checked={valgte.includes(r.k.id)} onChange={() => onVaelg(r.k.id)} /></label>
                    <a className="fjv-lnk fjv-a-kl-kort-navn" href={`#/analyser/${r.k.id}`} aria-label={linknavn(r)}>{r.scenarie?.navn ?? r.side.navn}</a>
                </div>
                {r.spoergsmaal && <p className="fjv-a-kl-spm">{r.spoergsmaal}</p>}
                <div className="fjv-a-raekke">
                    <OprindelseCelle r={r} />
                    {r.vurdering && <Maerke tone={r.vurdering.tone}>{r.vurdering.maerke}</Maerke>}
                    <StatusMaerke status={k.status} />
                    <TidsgraenseMaerke k={k} />
                </div>
                <dl className="fjv-a-fakta fjv-a-kl-kort-fakta">
                    <dt>Ændringer</dt><dd>{r.aendringer}</dd>
                    <dt>Rolle</dt><dd>{r.rolle.tekst}</dd>
                    <dt>Indstillinger</dt><dd>{[r.periode.laengde ? `${r.periode.laengde} (${r.periode.datoer})` : r.periode.datoer, `${r.markeder.tekst}${r.markeder.spor ? ` · Spor ${r.markeder.spor}` : ""}`, `${r.varmelast.tekst.toLowerCase()} varmelast${r.varmelast.navn ? ` (${r.varmelast.navn})` : ""}`].join(" · ")}</dd>
                    <dt>Driftsomkostning</dt><dd className="fjv-a-tal">{k.objektiv_dkk == null ? "–" : `${tkr(k.objektiv_dkk)} t.kr.`}{r.delta !== null && <> · <DeltaTal v={r.delta} polaritet={-1} /> t.kr. ΔRef</>}</dd>
                </dl>
            </li>
        );
    };
    const gruppeHoved = (g: Gruppe) => (
        <span className="fjv-a-kl-gruppe-tekst">
            <span className="fjv-a-kl-gruppe-titel">{g.titel}</span>
            <span className="fjv-a-svag"> · {g.undertitel}</span>
        </span>
    );
    return (
        <>
            <div className="fjv-tabelrul fjv-a-kl-tabelrul">
                <table className="fjv-tabel fjv-a-kl" data-layout="tabel" data-flere={flere ? "true" : undefined}>
                    <thead>
                        <tr>
                            <th><span className="fjv-a-visuelt-skjult">Vælg</span></th>
                            {kolonner.map((k) => <Overskrift key={k.id} k={k} sortering={sortering} onSorter={onSorter} />)}
                        </tr>
                    </thead>
                    {grupper
                        ? grupper.map((g) => (
                            <tbody key={g.noegle} data-gruppe={g.type}>
                                <tr className="fjv-a-kl-gruppe"><th colSpan={n} scope="rowgroup">{gruppeHoved(g)}</th></tr>
                                {g.raekker.map(række)}
                            </tbody>
                        ))
                        : <tbody>{raekker.map(række)}</tbody>}
                </table>
            </div>
            <ul className="fjv-a-kl-kortliste" aria-label="Kørsler">
                {grupper
                    ? grupper.map((g) => [
                        <li key={`g-${g.noegle}`} className="fjv-a-kl-kort-gruppe">{gruppeHoved(g)}</li>,
                        ...g.raekker.map(kort),
                    ])
                    : raekker.map(kort)}
            </ul>
        </>
    );
}
