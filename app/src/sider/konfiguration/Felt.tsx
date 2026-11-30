//-----------------------------------------------------------------------
// Inputfelter typet efter kataloget: tal (dansk komma), valg, kontakt,
// tekst og lister som tabel. Alt kodes med kodVaerdi via `kladde()`.
//-----------------------------------------------------------------------

import { useId, useState } from "react";
import { kodVaerdi } from "@/lib/data/vaerdi";
import { BRAENDSEL, enhedstypeNavn, type FeltPost } from "./katalog";

/** Dansk navn i valglisten for enhedstype og brændsel; værdien er stadig modellens nøgle. */
function valgEtiket(sti: string, m: string): string {
    if (/^units\.[^.]+\.type$/.test(sti)) return `${enhedstypeNavn(m)} (${m})`;
    if (/^units\.[^.]+\.fuel$/.test(sti) && BRAENDSEL[m]) return `${BRAENDSEL[m]} (${m})`;
    return m;
}
import { kladde, listeElementBase, listeJson, type Celle, type Kladde } from "./redigering";
import { parseJV, serialiserJV, type JV } from "./jsontekst";
import { redigerbarTekst } from "./vis";

interface FeltProps {
    sti: string;
    post: FeltPost | null;
    /** Værdien i databasen nu. */
    gammel: string;
    /** Brugerens kladde, hvis feltet er rørt. */
    k: Kladde | undefined;
    sæt: (k: Kladde | null) => void;
    /** Valgmuligheder ud over katalogets (fx tarifbånd). */
    valg?: readonly string[];
    etiket?: string;
}

export function FeltInput({ sti, post, gammel, k, sæt, valg, etiket }: FeltProps) {
    const fejlId = useId();
    const nu = k?.json ?? gammel;
    const aria = etiket ?? post?.etiket ?? sti;
    const ændr = (tekst: string) => {
        const ny = kladde(post, gammel, tekst);
        sæt(ny.json === gammel && !ny.fejl ? null : ny);
    };

    if (post?.type === "object" || gammel.trim().startsWith("{")) {
        return <span className="kf-vaerdi">{gammel === "{}" ? "(tom blok)" : gammel}</span>;
    }
    if (post?.type === "boolean" || nu === "true" || nu === "false") {
        return (
            <label className="kf-kontakt">
                <input type="checkbox" aria-label={aria} checked={nu === "true"} onChange={(e) => ændr(e.target.checked ? "ja" : "nej")} />
                {nu === "true" ? "Ja" : "Nej"}
            </label>
        );
    }
    const muligheder = valg ?? (post?.tilladte ? post.tilladte.map(String) : undefined);
    if (muligheder && muligheder.length) {
        const aktuel = redigerbarTekst(nu);
        const liste = muligheder.includes(aktuel) ? muligheder : [aktuel, ...muligheder];
        return (
            <select className="fjv-felt" aria-label={aria} value={aktuel} onChange={(e) => ændr(e.target.value)}>
                {liste.map((m) => <option key={m} value={m}>{valgEtiket(sti, m)}</option>)}
            </select>
        );
    }
    if (post?.type === "list" || gammel.trim().startsWith("[")) {
        return <ListeInput sti={sti} post={post} gammel={gammel} k={k} sæt={sæt} aria={aria} />;
    }
    const talfelt = post?.type === "number" || post?.type === "integer";
    return (
        <span>
            {/* Runde 18 (ultracode-reviewet): fejlteksten er feltets beskrivelse, så en skærmlæser hører, hvorfor feltet er ugyldigt. */}
            <input className={`fjv-felt${talfelt ? " kf-tal-input" : ""}`} aria-label={aria} aria-invalid={k?.fejl ? true : undefined}
                aria-describedby={k?.fejl ? fejlId : undefined}
                inputMode={talfelt ? "decimal" : undefined}
                value={k?.tekst ?? redigerbarTekst(gammel)} onChange={(e) => ændr(e.target.value)} />
            {k?.fejl && <div className="kf-felt-fejl" id={fejlId}>{k.fejl}</div>}
        </span>
    );
}

// ------------------------------------------------------------------ lister


function cellerFra(jv: JV): { kolonner: string[] | null; rækker: Celle[][] } {
    if (jv.t !== "liste") return { kolonner: null, rækker: [] };
    const objekter = jv.v.length > 0 && jv.v.every((x) => x.t === "objekt");
    if (objekter) {
        const kolonner = [...new Set(jv.v.flatMap((x) => (x as Extract<JV, { t: "objekt" }>).v.map(([n]) => n)))];
        return {
            kolonner,
            rækker: jv.v.map((x) => kolonner.map((n) => {
                const c = (x as Extract<JV, { t: "objekt" }>).v.find(([m]) => m === n)?.[1];
                const base = c ? serialiserJV(c) : "null";
                return { tekst: redigerbarTekst(base), base };
            })),
        };
    }
    return { kolonner: null, rækker: jv.v.map((x) => { const base = serialiserJV(x); return [{ tekst: redigerbarTekst(base), base }]; }) };
}

/**
 * Er cellen ugyldig? Samme kodning som listeJson (redigering.ts), pr. celle. Runde 18 (ultracode-reviewet): før stod
 * kun listens fælles fejltekst under tabellen; cellen selv var hverken markeret (aria-invalid, rød ramme) eller beskrevet.
 */
function celleUgyldig(c: Celle): boolean {
    try { kodVaerdi(c.base === "null" ? null : c.base, c.tekst); return false; } catch { return true; }
}

function ListeInput({ sti, post, gammel, k, sæt, aria }: { sti: string; post: FeltPost | null; gammel: string; k: Kladde | undefined; sæt: (k: Kladde | null) => void; aria: string }) {
    const fejlId = useId();
    const [tilstand, setTilstand] = useState(() => {
        try { return cellerFra(parseJV(k?.json ?? gammel)); } catch { return null; }
    });
    if (!tilstand) {
        // Ikke en liste vi kan vise som tabel — rediger som JSON-tekst.
        return (
            <span>
                <textarea className="fjv-felt" aria-label={aria} rows={3} value={k?.tekst ?? gammel}
                    aria-invalid={k?.fejl ? true : undefined} aria-describedby={k?.fejl ? fejlId : undefined}
                    onChange={(e) => { const ny = kladde(null, gammel, e.target.value); sæt(ny.json === gammel ? null : ny); }} />
                {k?.fejl && <div className="kf-felt-fejl" id={fejlId}>{k.fejl}</div>}
            </span>
        );
    }
    const { kolonner, rækker } = tilstand;
    const opdater = (nye: Celle[][]) => {
        setTilstand({ kolonner, rækker: nye });
        try {
            const json = listeJson(kolonner, nye);
            sæt(json === gammel ? null : { tekst: json, json, fejl: null });
        } catch (e) {
            sæt({ tekst: "", json: null, fejl: e instanceof Error ? e.message : String(e) });
        }
    };
    const ret = (i: number, j: number, tekst: string) => opdater(rækker.map((r, a) => (a === i ? r.map((c, b) => (b === j ? { ...c, tekst } : c)) : r)));
    const tilføj = () => {
        // En tom skalarliste arver elementtypen fra kataloget (runde 18); tabelkolonner (COP-punkter) er decimaltal.
        const skabelon = rækker[rækker.length - 1] ?? (kolonner ? kolonner.map(() => ({ tekst: "", base: "0.0" })) : [{ tekst: "", base: listeElementBase(post) }]);
        opdater([...rækker, skabelon.map((c) => ({ ...c }))]);
    };
    const fjern = (i: number) => opdater(rækker.filter((_, a) => a !== i));
    // En ugyldig celle er markeret. Listens fejltekst nævner kun den FØRSTE ugyldige celle (listeJson kaster ved den, i
    // rækkefølgen række for række, kolonne for kolonne), så kun den er beskrevet af teksten; ellers blev cellen i række 3
    // beskrevet som "række 1, …" (efterprøvningen af ff37032).
    const førsteUgyldige = rækker.flat().find(celleUgyldig);
    const celleFejl = (c: Celle) => (celleUgyldig(c) ? { "aria-invalid": true, ...(k?.fejl && c === førsteUgyldige ? { "aria-describedby": fejlId } : {}) } : {});

    return (
        <div className="kf-liste" data-sti={sti}>
            {kolonner ? (
                <div className="fjv-tabelrul">
                    <table className="fjv-tabel">
                        <thead><tr><th>#</th>{kolonner.map((n) => <th key={n} className="fjv-h">{n}</th>)}<th /></tr></thead>
                        <tbody>
                            {rækker.map((r, i) => (
                                <tr key={i}>
                                    <td>{i + 1}</td>
                                    {r.map((c, j) => (
                                        <td key={j} className="fjv-h">
                                            <input className="fjv-felt kf-tal-input" aria-label={`${aria}: række ${i + 1}, ${kolonner[j]}`} inputMode="decimal"
                                                {...celleFejl(c)} value={c.tekst} onChange={(e) => ret(i, j, e.target.value)} />
                                        </td>
                                    ))}
                                    <td><button type="button" className="fjv-knap" data-variant="sekundaer" onClick={() => fjern(i)} aria-label={`Fjern række ${i + 1}`}>Fjern</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                // Runde 18 (ultracode-reviewet): det synlige indeks er 0-baseret (grundlastprofilen er time 0–23); navnet sagde
                // "element 1" ud for "0". Navnet og fejlteksten (listeJson) bruger nu det synlige indeks.
                <div className="kf-liste-gitter">
                    {rækker.map((r, i) => (
                        <label key={i}>
                            {i}
                            <input className="fjv-felt kf-tal-input" aria-label={`${aria}: element ${i}`} {...celleFejl(r[0])} value={r[0].tekst} onChange={(e) => ret(i, 0, e.target.value)} />
                        </label>
                    ))}
                </div>
            )}
            <div className="kf-handlinger">
                <button type="button" className="fjv-knap" data-variant="sekundaer" onClick={tilføj}>Tilføj {kolonner ? "række" : "element"}</button>
                {!kolonner && rækker.length > 0 && (
                    <button type="button" className="fjv-knap" data-variant="sekundaer" onClick={() => fjern(rækker.length - 1)}>Fjern sidste</button>
                )}
                <span className="kf-kilde">{rækker.length} {kolonner ? "rækker" : "elementer"}</span>
            </div>
            {k?.fejl && <div className="kf-felt-fejl" id={fejlId}>{k.fejl}</div>}
        </div>
    );
}
