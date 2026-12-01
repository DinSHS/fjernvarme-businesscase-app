//-----------------------------------------------------------------------
// Spørgsmålene på *Nyt scenarie* som én radiogruppe (runde 17, del G, trin 4; UX-gennemgangens fund 6, 7 og 11;
// leads afgørelser G1 og G2).
//
//   *Mest brugt*   står altid åbent øverst (tank, balancemarked, enhed).
//   Grupperne      hver øvrig gruppe er en fold (knap med aria-expanded), lukket som standard, med antal i overskriften.
//                  Gruppen med det valgte spørgsmål er åben, også når siden åbnes via et link med spørgsmålet i adressen.
//   Kan ikke       spørgsmål, værket ikke har det, der kræves til, står i en lukket fold nederst med grunden i almindeligt
//                  sprog. Før stod de `disabled` midt mellem de mulige (kunne ikke nås med tastaturet).
//   Tastaturet     ét tabstop (det valgte, ellers det første synlige); piletasterne flytter valget (WAI-ARIA radiogruppe).
//
// *Mest brugt*, gruppernes navne og de korte forklaringer er appens egne (viden/spoergsmaal_visning.json, egen
// antagelse). Modelrepoets forklaring og kilde står uændret i forslaget under *Grundlag og antagelser*.
//
// Et søgefelt bygges ikke nu: med 16 spørgsmål og alle folder lukkede står listen i ét vindue ved 1440 px (R8 i
// skaermbilleder/layout.mjs). Det kommer, når der er mere end ca. 25 spørgsmål.
//
// `forslag` tegnes lige efter det valgte spørgsmål: DOM-rækkefølgen er telefonens (trin 5; fund 1: på telefon lå
// »Bekræft og kør« 2.581 px under det valgte spørgsmål). Fra 1100 px er listen et gitter (scenarier.css): grupperne og
// punkterne er `display: contents`, spørgsmålene står i spalte 1, og forslagets plads spænder over alle rækker i spalte 2
// med `contain: size`, så et højt forslag ikke strækker spørgsmålenes rækker og flytter dem (fund 2: 880 px ved 1440 px).
// Kortet klæber i pladsen; er det højere end listen, giver listens min-height (--fs-forslag-h) plads til det.
//-----------------------------------------------------------------------

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { rutehref } from "@/lib/rute";
import type { Knap } from "./viden";
import { SPOERGSMAAL_VISNING as V } from "./viden.data";

export type Spoergsmaal = { k: Knap; st: { mulig: boolean } };

const IKKE = "__kan_ikke";

function grundTekst(id: string, vaerkNavn: string): string {
    return (V.kan_ikke[id] ?? "{vaerk} har ikke det, spørgsmålet kræver.").replaceAll("{vaerk}", vaerkNavn);
}

export function Spoergsmaalsliste({ statusser, vaerk, valgtId, onVælg, forslag }: {
    statusser: readonly Spoergsmaal[];
    vaerk: { navn: string; kode: string };
    valgtId: string | undefined;
    /** `pil`: valgt med piletasterne (fokus bliver i listen); `tryk`: klik, mellemrum eller Enter. */
    onVælg: (id: string, hvordan: "pil" | "tryk") => void;
    forslag?: ReactNode;
}) {
    const mulige = statusser.filter((x) => x.st.mulig);
    const mest = V.mest_brugt.map((id) => mulige.find((x) => x.k.id === id)).filter((x): x is Spoergsmaal => !!x);
    const øvrige = mulige.filter((x) => !V.mest_brugt.includes(x.k.id));
    // Grupperne i visningens rækkefølge; en gruppe, visningen ikke kender, kommer bagefter i knappernes rækkefølge.
    const rækkefølge = [...V.grupper.map((g) => g.gruppe), ...øvrige.map((x) => x.k.gruppe).filter((g) => !V.grupper.some((v) => v.gruppe === g))];
    const grupper = [...new Set(rækkefølge)]
        .map((g) => ({ gruppe: g, navn: V.grupper.find((v) => v.gruppe === g)?.navn ?? g, xs: øvrige.filter((x) => x.k.gruppe === g) }))
        .filter((g) => g.xs.length > 0);
    const ikke = statusser.filter((x) => !x.st.mulig);
    const valgtGruppe = grupper.find((g) => g.xs.some((x) => x.k.id === valgtId))?.gruppe;

    // De åbne folder. Et nyt valg i en lukket gruppe (et link, mens siden er åben) åbner den — justeret under tegningen,
    // som React anbefaler for tilstand, der følger en prop, så der ikke tegnes én gang med gruppen lukket.
    const [åbne, setÅbne] = useState<ReadonlySet<string>>(() => new Set(valgtGruppe ? [valgtGruppe] : []));
    const [forrigeValg, setForrigeValg] = useState(valgtId);
    if (valgtId !== forrigeValg) {
        setForrigeValg(valgtId);
        if (valgtGruppe && !åbne.has(valgtGruppe)) setÅbne(new Set([...åbne, valgtGruppe]));
    }
    // Den senest åbnede fold (del H, P3.3): dens første spørgsmål er også et tabstop, så Tab fra foldknappen går ind i de
    // spørgsmål, den åbnede. Før havde de alle tabindex -1 (gruppens ene tabstop lå på det valgte), og Tab sprang dem over.
    const [senest, setSenest] = useState<string | undefined>();
    const skift = (g: string) => { const n = new Set(åbne); if (n.has(g)) n.delete(g); else { n.add(g); setSenest(g); } setÅbne(n); };

    const synlige = [...mest, ...grupper.filter((g) => åbne.has(g.gruppe)).flatMap((g) => g.xs)];
    const tabstop = synlige.some((x) => x.k.id === valgtId) ? valgtId : synlige[0]?.k.id;
    const foldensFørste = (g: string | undefined) => (g && åbne.has(g) ? grupper.find((x) => x.gruppe === g)?.xs[0]?.k.id : undefined);
    const ekstraTabstop = foldensFørste(senest);
    const radioer = useRef(new Map<string, HTMLButtonElement>());
    // Gitterets rækker i spalte 1 (fra 1100 px): forslagets plads spænder over dem alle.
    const rækker = (mest.length ? 1 + mest.length : 0)
        + grupper.reduce((s, g) => s + 1 + (åbne.has(g.gruppe) ? g.xs.length : 0), 0)
        + (ikke.length ? 1 + (åbne.has(IKKE) ? 1 : 0) : 0);
    // Forslagets højde som listens mindstehøjde: pladsen bidrager ikke til rækkerne (contain: size), så uden den ville et
    // forslag, der er højere end listen, gå ud over det, der står under listen.
    const liste = useRef<HTMLDivElement>(null);
    const harForslag = forslag !== undefined;
    useEffect(() => {
        const g = liste.current, f = g?.querySelector<HTMLElement>(".fs-forslag");
        if (!g || !f || typeof ResizeObserver === "undefined") return;
        const ro = new ResizeObserver(() => g.style.setProperty("--fs-forslag-h", `${Math.ceil(f.getBoundingClientRect().height)}px`));
        ro.observe(f);
        return () => { ro.disconnect(); g.style.removeProperty("--fs-forslag-h"); };
    }, [valgtId, harForslag]);
    const tast = (e: KeyboardEvent, id: string) => {
        const ids = synlige.map((x) => x.k.id);
        const i = ids.indexOf(id), n = ids.length;
        const j = e.key === "ArrowDown" || e.key === "ArrowRight" ? (i + 1) % n
            : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (i - 1 + n) % n
                : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
        if (j < 0) return;
        e.preventDefault();
        onVælg(ids[j], "pil");
        radioer.current.get(ids[j])?.focus();
    };

    const radio = ({ k }: Spoergsmaal) => (
        <div key={k.id} className="fs-spm-punkt">
            <button type="button" role="radio" className="fs-spm-radio" aria-checked={k.id === valgtId}
                tabIndex={k.id === tabstop || k.id === ekstraTabstop ? 0 : -1}
                ref={(el) => { if (el) radioer.current.set(k.id, el); else radioer.current.delete(k.id); }}
                onClick={() => onVælg(k.id, "tryk")} onKeyDown={(e) => tast(e, k.id)}>
                <span className="fs-spm-rund" aria-hidden="true" />
                <strong>{k.spoergsmaal}</strong>
                <span className="fs-spm-forkl">{V.korte[k.id] ?? k.forklaring}</span>
            </button>
            {k.id === valgtId && forslag && <div className="fs-forslag-plads" style={{ gridRow: `1 / span ${Math.max(1, rækker)}` }}>{forslag}</div>}
        </div>
    );
    const fold = (id: string, overskrift: string, indhold: ReactNode) => {
        // Folden med det valgte spørgsmål er låst åben (del H, P3.4): lukket fjernede den både radioen og forslaget, mens
        // live-regionen stadig sagde "Forslaget står ved spørgsmålet". Knappen er aria-disabled og siger hvorfor.
        const låst = id === valgtGruppe;
        const åben = åbne.has(id) || låst;
        return (
            <div key={id} className="fs-spm-gruppe" data-fold={id === IKKE ? "ikke" : "gruppe"}>
                <button type="button" className="fs-spm-fold" aria-expanded={åben} aria-controls={`fs-spm-${id}`}
                    aria-disabled={låst || undefined} aria-describedby={låst ? `fs-spm-${id}-laast` : undefined}
                    onClick={() => { if (!låst) skift(id); }}
                    onKeyDown={(e) => {
                        // Pil ned fra en åben fold går til dens første spørgsmål (del H, P3.3).
                        // Slås op i DOM'en fra knappen (ikke i radio-referencerne: React Compiler læser dem som tegning).
                        const første = e.currentTarget.parentElement?.querySelector<HTMLElement>('[role="radio"]');
                        if (e.key === "ArrowDown" && første) { e.preventDefault(); første.focus(); }
                    }}>
                    <ChevronRight size={14} strokeWidth={2} className="fjv-chevron" aria-hidden="true" />
                    {overskrift}
                    {låst && <span className="fs-spm-laast" id={`fs-spm-${id}-laast`} aria-hidden="true">åben: det valgte spørgsmål står her</span>}
                </button>
                {åben && <div id={`fs-spm-${id}`} className="fs-spm-indhold">{indhold}</div>}
            </div>
        );
    };

    return (
        <div className="fs-spm" role="radiogroup" aria-label={`Spørgsmål til ${vaerk.navn}`} ref={liste}>
            {mest.length > 0 && (
                <div className="fs-spm-gruppe" role="group" aria-labelledby="fs-spm-mest">
                    <p className="fs-spm-navn" id="fs-spm-mest">Mest brugt</p>
                    {mest.map(radio)}
                </div>
            )}
            {grupper.map((g) => fold(g.gruppe, `${g.navn} (${g.xs.length})`, g.xs.map(radio)))}
            {ikke.length > 0 && fold(IKKE, `Kan ikke stilles til ${vaerk.navn} (${ikke.length})`, (
                <ul className="fs-spm-ikke">
                    {ikke.map(({ k }) => {
                        const fane = V.kan_ikke_fane[k.id];
                        return (
                            <li key={k.id}>
                                <strong>{k.spoergsmaal}</strong> {grundTekst(k.id, vaerk.navn)}
                                {fane && <> <a className="fjv-lnk" href={rutehref("konfiguration", vaerk.kode, fane)}>Åbn værkets {fane === "tidsserier" ? "tidsserier" : "balancemarked"}</a></>}
                            </li>
                        );
                    })}
                </ul>
            ))}
        </div>
    );
}
