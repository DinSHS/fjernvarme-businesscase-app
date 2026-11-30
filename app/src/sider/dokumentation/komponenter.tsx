//-----------------------------------------------------------------------
// Små byggeklodser, som både Dokumentation og Information bruger (begge områder er mine).
//-----------------------------------------------------------------------

import type { ReactNode } from "react";
import { useMinBredde } from "./hjaelp";
import "./komponenter.css";

export interface ListePunkt { id: string; tekst: ReactNode; href: string; niveau?: 1 | 2; aktiv?: boolean }
export interface ListeGruppe { navn?: string; punkter: ListePunkt[] }

/** Indholdsfortegnelse eller emneliste. På smal skærm foldes den sammen, så teksten ikke havner under en lang liste. */
export function Indholdsliste({ grupper, etiket, aktueltAfsnit }: {
    grupper: ListeGruppe[]; etiket: string;
    /** Id'et på det afsnit, man læser (en indholdsfortegnelse): punktet markeres som "location". */
    aktueltAfsnit?: string;
}) {
    const bred = useMinBredde();
    const antal = grupper.reduce((n, g) => n + g.punkter.length, 0);
    const liste = (
        <nav aria-label={etiket} className="fjv-liste">
            {grupper.map((g, gi) => (
                <div key={gi} className="fjv-liste-gruppe">
                    {g.navn && <p className="fjv-liste-navn">{g.navn}</p>}
                    <ul>
                        {g.punkter.map((p) => (
                            <li key={p.id} data-niveau={p.niveau ?? 1}>
                                <a href={p.href} aria-current={p.aktiv ? "page" : aktueltAfsnit !== undefined && p.id === aktueltAfsnit ? "location" : undefined}>{p.tekst}</a>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </nav>
    );
    if (bred) return <div className="fjv-liste-fast">{liste}</div>;
    return (
        <details className="fjv-liste-fold">
            <summary>{etiket} ({antal})</summary>
            {liste}
        </details>
    );
}

// LinkKnap hører til knapfamilien i layoutlaget (runde 17); eksporteres herfra, så Dokumentations og Informations import står uændret.
export { LinkKnap } from "@/components/layout";
