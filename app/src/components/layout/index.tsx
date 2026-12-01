//-----------------------------------------------------------------------
// Fælles layoutkomponenter. Alle sider bygges af disse — se AGENTS.md.
// Formen (størrelser, gitter) står i src/styles/layout.css; farverne er temaets
// tokens (src/styles/temaer/*.json, se app/TEMAER.md).
//-----------------------------------------------------------------------

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import type { Farvning } from "@/lib/tabelfarve";
import { CircleAlert, RefreshCw } from "lucide-react";
import type { Hentet } from "@/lib/data/hooks";
import { STATUS_TEKST, STATUS_TONE } from "@/lib/data/koersel-status";
import type { KoerselStatus } from "../../../rayfin/data/fjv.constants";
import { erUdelt } from "@/lib/format";
import { rydSidekontekst, saetSidekontekst } from "@/lib/sidekontekst";

// Temaet anvendes, så snart layoutet importeres (src/styles/tema.ts kører ved import).
export { TemaVaelger } from "./TemaVaelger";
export { Sidefod } from "./Sidefod";
export { FarveValg, HeatSkalaProvider, useFarvesaet, useHeatMaks, useVisning } from "./Tabelfarve";
export { MaalValg, useMaal } from "./Maalvalg";
export { Segment, type SegmentValg } from "./Segment";
// Kvitteringernes plads (henter først Sonner, når der er noget at vise). Hjaelp eksporteres IKKE herfra: den
// bruger base-ui og importeres direkte af de områder, der bruger den, så biblioteket ikke havner i startfilen.
export { Kvitteringer } from "./Kvitteringer";

/**
 * IBCS-titlen i tre linjer (UN 2.2, app/IBCS.md §4): hvem (værk + alle afgrænsninger), **hvad** (mål i fed + enhed),
 * hvornår (periode + scenarier). Rent beskrivende — vurderingen står i budskabet.
 */
export interface Titelblok { hvem: ReactNode; hvad: ReactNode; hvornaar: ReactNode }

/**
 * Sidens ramme: område-mærke, titel, budskab (én sætning), IBCS-titelblok, handlinger, indhold.
 * `meta` (runde 20): en linje i fodnotens størrelse under budskabet om, hvor sidens tal kommer fra (fx modelrepoet). Før
 * stod sådan en sætning i sit eget kort. `titelblok="plads"` holder titelblokkens højde tom, mens sidens data hentes.
 */
export function Side({ omraade, titel, budskab, meta, titelblok, handlinger, children }: {
    omraade: string; titel: string; budskab?: ReactNode; meta?: ReactNode; titelblok?: Titelblok | "plads"; handlinger?: ReactNode; children: ReactNode;
}) {
    // Skallens kontekstlinje viser, hvor man er (runde 17): siden melder sit område og sin titel (lib/sidekontekst.ts).
    useEffect(() => {
        const k = { omraade, titel };
        saetSidekontekst(k);
        return () => rydSidekontekst(k);
    }, [omraade, titel]);
    return (
        <section className="fjv-side" data-layout="side">
            <header className="fjv-side-hoved">
                <span className="fjv-side-omraade">{omraade}</span>
                <h1 className="fjv-side-titel">{titel}</h1>
                {budskab && <p className="fjv-side-budskab">{budskab}</p>}
                {meta && <p className="fjv-side-meta">{meta}</p>}
                {/* "plads": titelblokken holdes tom, mens data hentes, så knapperne under den ikke rykker, når den kommer. */}
                {titelblok === "plads" && <div className="fjv-titelblok" data-plads="" aria-hidden="true" />}
                {titelblok && titelblok !== "plads" && (
                    <div className="fjv-titelblok" data-layout="titelblok">
                        <span data-linje="hvem">{titelblok.hvem}</span>
                        <span data-linje="hvad">{titelblok.hvad}</span>
                        <span data-linje="hvornaar">{titelblok.hvornaar}</span>
                    </div>
                )}
                {handlinger && <div className="fjv-side-handlinger">{handlinger}</div>}
            </header>
            {children}
        </section>
    );
}

export type Gitterform = "12" | "8-4" | "4-8" | "6-6" | "4-4-4" | "3-3-3-3" | "3-9";

/**
 * Én række i 12-spalte-gitteret. Kortene i rækken bliver lige høje (layoutreglen R2, skaermbilleder/layout.mjs).
 *
 * `hoejde="egen"` er den udtrykkelige undtagelse (runde 17, trin 6; leads afgørelse): kortene får deres egen højde.
 * Brug den, hvor lige høje kort giver en stor tom flade — en indholdsliste ved siden af en lang tekst (målt: 283 px
 * strakt til 4.184 px). Mærket står i markup (data-hoejde), så R2 stadig fanger et utilsigtet ulige par.
 */
export function Gitter({ form = "12", hoejde, children }: { form?: Gitterform; hoejde?: "egen"; children: ReactNode }) {
    return <div className={`fjv-gitter${form === "12" ? "" : ` fjv-gitter-${form}`}`} data-hoejde={hoejde}>{children}</div>;
}

/**
 * Et kort med IBCS-titel i to linjer: linje 1 = hvad (+ afgrænsning), linje 2 =
 * budskabet regnet af data. Fodnoten står lige efter indholdet (runde 17, trin 6: i et strakt kort stod den før i
 * bunden, op til 1.700 px fra den tabel, den forklarer).
 *
 * `klaeb`: kortet bliver stående under kontekstlinjen ved rul (fra 900 px) — til en indholdsliste ved siden af en lang
 * tekst, i et gitter med `hoejde="egen"`.
 */
export function Kort({ titel, afgraensning, budskab, handling, fod, klaeb, children }: {
    titel: string; afgraensning?: string; budskab?: ReactNode; handling?: ReactNode; fod?: ReactNode; klaeb?: boolean; children?: ReactNode;
}) {
    return (
        <article className="fjv-kort" data-layout="kort" data-klaeb={klaeb ? "true" : undefined}>
            <div className="fjv-kort-hoved">
                <div className="fjv-kort-titelblok">
                    <h2 className="fjv-kort-titel" data-layout="kort-titel">
                        {titel}{afgraensning && <span className="fjv-afgraensning"> · {afgraensning}</span>}
                    </h2>
                    {budskab && <p className="fjv-kort-budskab" data-layout="kort-budskab">{budskab}</p>}
                </div>
                {handling}
            </div>
            {children && <div className="fjv-kort-indhold">{children}</div>}
            {fod && <div className="fjv-fod" data-layout="fodnote">{fod}</div>}
        </article>
    );
}

export interface Kolonne<T> {
    navn: string;
    vis: (r: T) => ReactNode;
    /** Højrestillet tal-kolonne. */
    tal?: boolean;
    /** Cellen deles ikke over to linjer (datoer, tidspunkter). Talkolonner er det altid. */
    fast?: boolean;
    /** Cellens farve efter tabellens farvevalg (src/lib/tabelfarve.ts); tom = som før. */
    farve?: (r: T) => Farvning;
}

/** Er viewporten en telefon (under 640 px, tabellernes brudpunkt)? Kun når `aktiv`; uden matchMedia (jsdom) nej. */
function useTelefon(aktiv: boolean): boolean {
    const mq = aktiv && typeof window !== "undefined" && typeof window.matchMedia === "function" ? "(max-width: 639px)" : null;
    const [smal, setSmal] = useState(() => (mq ? window.matchMedia(mq).matches : false));
    useEffect(() => {
        if (!mq) return;
        const m = window.matchMedia(mq);
        const l = () => setSmal(m.matches);
        m.addEventListener("change", l);
        l();
        return () => m.removeEventListener("change", l);
    }, [mq]);
    return smal;
}

/**
 * `stablet` (runde 17, trin 6): under 640 px bliver hver række til et lille kort med kolonnens navn foran hver værdi —
 * til tabeller, hvor dommen står i en af de sidste kolonner og før blev skåret af på telefon uden tegn på rul ("Ens?",
 * ΔRef, Status). Rollerne sættes da udtrykkeligt: `display: block` på tabellens dele fjerner dem ellers i nogle browsere.
 *
 * `linje` (runde 20): under 640 px står hver række som én linje i en liste i stedet for tabellen, til lister, hvor en
 * række kan siges i én sætning (værkerne). En valgbar linje er en knap. `linjeTillaeg` står ved siden af knappen og ikke
 * i den (et link i en knap er ugyldigt): værkslistens genvej "Til eksport" forsvandt ellers på telefon.
 */
export function Tabel<T>({ rækker, kolonner, nøgle, valgt, onVælg, tom = "Ingen rækker.", stablet, linje, linjeTillaeg }: {
    rækker: readonly T[]; kolonner: readonly Kolonne<T>[]; nøgle: (r: T) => string;
    valgt?: string; onVælg?: (r: T) => void; tom?: string; stablet?: boolean; linje?: (r: T) => ReactNode;
    linjeTillaeg?: (r: T) => ReactNode;
}) {
    const telefon = useTelefon(linje !== undefined);
    if (rækker.length === 0) return <Tom>{tom}</Tom>;
    if (linje && telefon) {
        return (
            <ul className="fjv-linjeliste" data-layout="tabel">
                {rækker.map((r) => {
                    const n = nøgle(r);
                    return (
                        <li key={n} data-noegle={n} data-tillaeg={linjeTillaeg ? "true" : undefined}>
                            {onVælg
                                ? <button type="button" className="fjv-linje" aria-current={valgt === n ? "true" : undefined} onClick={() => onVælg(r)}>{linje(r)}</button>
                                : <div className="fjv-linje">{linje(r)}</div>}
                            {linjeTillaeg && <span className="fjv-linje-tillaeg">{linjeTillaeg(r)}</span>}
                        </li>
                    );
                })}
            </ul>
        );
    }
    const rolle = <R extends string>(r: R): R | undefined => (stablet ? r : undefined);
    return (
        <div className="fjv-tabelrul">
            <table className="fjv-tabel" data-layout="tabel" data-stablet={stablet ? "true" : undefined} role={rolle("table")}>
                <thead role={rolle("rowgroup")}>
                    {/* Et hoved, der er et tal eller en dato ("jan. 2026"), brydes ikke — samme regel som cellerne (erUdelt); andre
                        hoveder må stå på to linjer (del E, B2). */}
                    <tr role={rolle("row")}>{kolonner.map((k) => <th key={k.navn} scope="col" role={rolle("columnheader")}
                        className={[k.tal && "fjv-h", erUdelt(k.navn) && "fjv-fast"].filter(Boolean).join(" ") || undefined}>{k.navn}</th>)}</tr>
                </thead>
                <tbody role={rolle("rowgroup")}>
                    {rækker.map((r) => {
                        const n = nøgle(r);
                        // En valgbar række kan også vælges med tastaturet (Tab, Enter/mellemrum) — ikke kun med musen.
                        return (
                            <tr key={n} role={rolle("row")} data-noegle={n} data-valgbar={onVælg ? "true" : undefined} aria-selected={valgt === n ? true : undefined}
                                tabIndex={onVælg ? 0 : undefined}
                                onClick={onVælg ? () => onVælg(r) : undefined}
                                onKeyDown={onVælg ? (e) => {
                                    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onVælg(r); }
                                } : undefined}>
                                {kolonner.map((k) => {
                                    const f = k.farve?.(r);
                                    return (
                                        <td key={k.navn} role={rolle("cell")} data-kolonne={stablet ? k.navn : undefined} className={k.tal ? "fjv-h" : k.fast ? "fjv-fast" : undefined} data-heat={f?.heat}
                                            style={f?.baggrund || f?.tekst ? { background: f.baggrund, color: f.tekst } : undefined}>{k.vis(r)}</td>
                                    );
                                })}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

/**
 * En værdi af ukendt slags (en forhåndsvisning, et frosset input): er den kort og kun tal, dato eller periode, holdes den
 * på én linje; al anden tekst ombrydes som før. Reglen står i `erUdelt` (lib/format.ts).
 */
export function Udelt({ children }: { children: string }) {
    return erUdelt(children) ? <span className="fjv-fast">{children}</span> : <>{children}</>;
}

/**
 * En adresse, der ikke findes, er sin egen tilstand med vejene videre (runde 17, I15). Skallen bruger den for et ukendt
 * område; et område bruger den for en adresse under sig, det ikke kan vise (review: #/analyser/sammenlign/abc faldt
 * stille tilbage til kørselslisten).
 */
export function UkendtAdresse({ adresse, forklaring, children }: {
    /** Adressen, som den står i adresselinjen (fra #). */
    adresse: string;
    /** Hvad der er galt med netop denne adresse; uden den den almindelige sætning. */
    forklaring?: ReactNode;
    /** Vejene videre: en knap og eventuelt en liste. */
    children: ReactNode;
}) {
    return (
        <article className="fjv-kort" data-layout="kort" data-fejl="ukendt-rute" role="status">
            <div className="fjv-kort-hoved">
                <div className="fjv-kort-titelblok">
                    <h1 className="fjv-kort-titel">Adressen findes ikke</h1>
                    <p className="fjv-kort-budskab">
                        <span className="fjv-mono">{adresse}</span> findes ikke i appen. {forklaring ?? "Linket kan være forkert eller forældet."}
                    </p>
                </div>
            </div>
            <div className="fjv-kort-indhold">{children}</div>
        </article>
    );
}

/**
 * Linjen under en lang liste, der kun tegner de første rækker (runde 17; break-ui E8: 147 kørsler gav 18.619 px, og
 * 164 scenarier 47.684 px på telefon, da hver række blev et kort). Vises kun, når noget er skjult.
 */
export function VisFlere({ vist, iAlt, navn, trin, onFlere, onAlle, fokusNy }: {
    vist: number; iAlt: number;
    /** Hvad der tælles, i flertal: "kørsler", "scenarier". */
    navn: string; trin: number; onFlere: () => void; onAlle: () => void;
    /**
     * Sæt fokus på den første NYE række (nr. `foersteNye`, talt fra 0), når der er kommet flere. Del E (Codex P3.2): når
     * alt var vist, forsvandt knappen, fokus landede på BODY, og næste Tab gik forbi de nye rækker til sidefoden.
     */
    fokusNy?: (foersteNye: number) => void;
}) {
    // Antallet før klikket; komponenten lever videre, også når linjen ikke længere tegnes.
    const foer = useRef<number | null>(null);
    useEffect(() => {
        if (foer.current === null || vist <= foer.current) return;
        const nr = foer.current;
        foer.current = null;
        fokusNy?.(nr);
    }, [vist, fokusNy]);
    if (vist >= iAlt) return null;
    return (
        <p className="fjv-visflere" role="status">
            Viser {vist} af {iAlt} {navn}.
            <Knap variant="sekundaer" onClick={() => { foer.current = vist; onFlere(); }}>Vis {Math.min(trin, iAlt - vist)} flere</Knap>
            <Knap variant="stille" onClick={() => { foer.current = vist; onAlle(); }}>Vis alle</Knap>
        </p>
    );
}

/**
 * Tom liste eller tabel: én linje tekst, der siger, hvorfor der intet er. Runde 20: uden ikon og boks. Brug den altid til en
 * tom liste eller tabel; inde i et kort med andet indhold bruges `.fjv-tilstand`.
 */
export function Tom({ children }: { children: ReactNode }) {
    return <div className="fjv-tom">{children}</div>;
}

/** Fejltilstand: hvad gik galt (systemets besked) og hvad man kan gøre. */
export function Fejl({ titel = "Kunne ikke hente data", children, igen }: { titel?: string; children?: ReactNode; igen?: () => void }) {
    return (
        <div className="fjv-fejl" role="alert">
            <CircleAlert size={16} strokeWidth={2} aria-hidden="true" />
            <div className="fjv-fejl-tekst"><strong>{titel}</strong>{children}</div>
            {igen && <button type="button" className="fjv-knap" data-variant="sekundaer" onClick={igen}><RefreshCw size={14} strokeWidth={2} aria-hidden="true" />Prøv igen</button>}
        </div>
    );
}

/**
 * Viser indlæsning/fejl for en hook; børnene får data når det er der.
 * `raekker` (runde 20): skelettet tegnes som så mange tabelrækker på 37 px, hovedet medregnet, i stedet for en fast højde,
 * så siden ikke hopper, når tabellen kommer (CLS 0,13 på Værker før).
 */
export function DataTilstand<T>({ h, children, højde = 120, raekker }: { h: Hentet<T>; children: (data: T) => ReactNode; højde?: number; raekker?: number }) {
    if (h.fejl) return <Fejl igen={h.genindlæs}>{h.fejl.message}</Fejl>;
    if (h.data === undefined && raekker) {
        return (
            <div className="fjv-skelet-raekker" role="status" aria-busy="true" aria-label="Henter data">
                {Array.from({ length: raekker }, (_, i) => <div key={i} className="fjv-skelet" />)}
            </div>
        );
    }
    if (h.data === undefined) return <div className="fjv-skelet" style={{ height: højde }} role="status" aria-busy="true" aria-label="Henter data" />;
    return <>{children(h.data)}</>;
}

/**
 * `bryd`: mærket må fylde flere linjer. Et mærke er ellers ét ord eller to og brydes aldrig; hvor det bærer en hel sætning
 * (scenarielistens dom om referencen), ville det ellers gøre tabellen bredere end sin ramme (del E, Codex P2.2: 1.195 px).
 */
export function Maerke({ tone = "neutral", bryd, children }: { tone?: "neutral" | "ok" | "advarsel" | "fejl"; bryd?: boolean; children: ReactNode }) {
    return <span className="fjv-maerke" data-tone={tone} data-bryd={bryd ? "true" : undefined}>{children}</span>;
}

export function StatusMaerke({ status }: { status: string }) {
    const s = status as KoerselStatus;
    return <Maerke tone={STATUS_TONE[s] ?? "neutral"}>{STATUS_TEKST[s] ?? status}</Maerke>;
}

/**
 * Knapfamiliens fire varianter (runde 17, trin 2). Én pr. betydning — og højst én primær pr. side:
 *   primaer    sidens hovedhandling (udfyldt)
 *   sekundaer  andre handlinger (kant)
 *   fare       noget, der ikke kan fortrydes: slet, fjern, arkivér (rød tekst og kant)
 *   stille     en handling, der ikke skal trække øjet: luk, ryd, vis mere (ingen kant før musen er over)
 * En "valgt" tilstand er IKKE en knapvariant: brug `Segment`.
 */
export type KnapVariant = "primaer" | "sekundaer" | "fare" | "stille";
/** Primær er knappens grundform og har intet data-variant (som før, så stilark og tests for den står uændret). */
const variantAttr = (v: KnapVariant | undefined) => (v && v !== "primaer" ? v : undefined);

/** `ref` (React 19: en almindelig prop) bruges, hvor fokus skal flyttes til knappen (lib/fokus.ts, runde 18). */
export function Knap({ children, onClick, variant, disabled, title, ref }: {
    children: ReactNode; onClick?: () => void; variant?: KnapVariant; disabled?: boolean; title?: string; ref?: Ref<HTMLButtonElement>;
}) {
    return (
        <button type="button" className="fjv-knap" data-variant={variantAttr(variant)} ref={ref}
            onClick={onClick} disabled={disabled} title={title}>
            {children}
        </button>
    );
}

/** Et link, der ser ud som en knap (en rigtig `<a>`, så det virker uden JavaScript og kan åbnes i ny fane). */
export function LinkKnap({ href, children, ekstern, variant = "sekundaer" }: { href: string; children: ReactNode; ekstern?: boolean; variant?: KnapVariant }) {
    return (
        <a className="fjv-knap fjv-linkknap" data-variant={variantAttr(variant)} href={href}
            {...(ekstern ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {children}
        </a>
    );
}
