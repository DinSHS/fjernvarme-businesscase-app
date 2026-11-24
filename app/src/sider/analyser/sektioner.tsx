//-----------------------------------------------------------------------
// Sektioner med ankre på en lang analyseside (runde 17, del D, trin 7; designgennemgangens fund 1: sammenligningssiden
// var 14 ens kort på 6.012 px uden sektioner eller ankre).
//
// En sektion er et navngivet område (<section aria-labelledby>) med en overskrift; "På siden" er en navigation med et
// link pr. sektion. Appen bruger hash-ruter, så et almindeligt #anker ville blive læst som en adresse: sektionen er
// derfor sidste led i sidens egen rute (#/analyser/sammenlign/<a>/<b>/<sektion>), og siden ruller selv til den
// (dokumentationens useRulTilAnker). Adressen kan deles. `data-maal` giver scroll-margin, så sektionen lander under
// den klæbende kontekstlinje (layout.css).
//-----------------------------------------------------------------------

import type { ReactNode } from "react";

export interface SektionDef { id: string; navn: string }
export const SEKTION_PREFIX = "sektion-";

export function PaaSiden({ sektioner, href, aktiv }: {
    sektioner: readonly SektionDef[];
    /** Adressen til en sektion (sidens rute med sektionen som sidste led). */
    href: (id: string) => string;
    /** Den sektion, adressen peger på lige nu. */
    aktiv?: string;
}) {
    return (
        <nav className="fjv-a-ankre" aria-label="På siden">
            <span className="fjv-a-ankre-navn" aria-hidden="true">På siden</span>
            <ul>
                {sektioner.map((s) => (
                    <li key={s.id}><a className="fjv-lnk" href={href(s.id)} aria-current={s.id === aktiv ? "location" : undefined}>{s.navn}</a></li>
                ))}
            </ul>
        </nav>
    );
}

export function Sektion({ id, navn, children }: { id: string; navn: string; children: ReactNode }) {
    const titel = `${SEKTION_PREFIX}${id}-titel`;
    return (
        <section className="fjv-a-sektion" id={`${SEKTION_PREFIX}${id}`} aria-labelledby={titel} data-maal="true">
            <h2 className="fjv-a-sektion-titel" id={titel}>{navn}</h2>
            {children}
        </section>
    );
}
