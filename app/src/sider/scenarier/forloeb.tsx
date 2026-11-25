//-----------------------------------------------------------------------
// Fremdrift i "Nyt scenarie" (runde 17, del D, trin 9; designgennemgangens fund 7: bestillingsforløbet havde ingen
// fremdrift — trin 1–4 var almindelige korttitler, og efter bestillingen stod der kun et mærke).
//
//   Trinlinje  hvor i bestillingen man er: Værk › Spørgsmål › Opsætning › Bekræft. Regnet af det, der er valgt
//              (nytTrin) — en visning, ikke en guide: alle valg kan stadig ændres i vilkårlig rækkefølge.
//   Forloeb    en bestilt kørsels vej: I kø › Regner › Færdig, med kørslens status som mærke. Status er kørslens egen
//              (Koersel.status); kendes den ikke endnu, er kørslen bestilt og står i kø.
// Tilstanden bæres af tekst og form (data-tilstand: klaret, nu, senere), ikke kun af farve.
// De rene funktioner (nytTrin, trinId) står i forloeb-logik.ts.
//-----------------------------------------------------------------------

import { Maerke } from "@/components/layout";
import { STATUS_TEKST, STATUS_TONE } from "@/lib/data/koersel-status";
import type { KoerselStatus } from "../../../rayfin/data/fjv.constants";
import { NYT_TRIN, trinId, trinTilstand as tilstand } from "./forloeb-logik";

/**
 * `findes`: de trin, hvis kort er på siden lige nu. De er genveje, der ruller til kortet — på telefon ligger "Bekræft"
 * under værket, 16 spørgsmål og opsætningen (målt: y = 3.532 px). Trin uden kort er kun tekst.
 */
export function Trinlinje({ nu, findes = [] }: { nu: number; findes?: readonly number[] }) {
    // Fokus følger med (del E, Codex P3.1): rullede genvejen kun, gik næste Tab videre fra trinlinjen — op til
    // værkstabellen — og kortet, man lige var kommet til, forsvandt 2.867 px under vinduet (målt ved 390 px). Kortets
    // spalte har tabindex -1: den kan få fokus herfra, men er ikke selv et tabstop.
    const gaa = (i: number) => {
        const maal = document.getElementById(trinId(i));
        maal?.focus({ preventScroll: true });
        maal?.scrollIntoView?.({ block: "start" });
    };
    return (
        <nav className="fs-trin" aria-label="Forløb">
            <ol>
                {NYT_TRIN.map((navn, i) => {
                    const indhold = <><span className="fs-trin-nr" aria-hidden="true">{i + 1}</span>{navn}</>;
                    return (
                        <li key={navn} data-tilstand={tilstand(i, nu)} aria-current={i === nu ? "step" : undefined}>
                            {findes.includes(i) ? <button type="button" className="fs-trin-knap" onClick={() => gaa(i)}>{indhold}</button> : indhold}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

const FORLOEB = ["I kø", "Regner", "Færdig"] as const;
/** Hvor langt en kørsel er: 0 = i kø, 1 = regner, 3 = færdig (alle trin klaret); -1 = stoppet (fejl, annulleret). */
function forloebTrin(status: string | undefined): number {
    if (status === "faerdig") return 3;
    if (status === "fejl" || status === "annulleret") return -1;
    return status === "koerer" || status === "indlaeser" || status === "startet" ? 1 : 0;
}

export function Forloeb({ navn, status }: { navn: string; status: string | undefined }) {
    const nu = forloebTrin(status);
    const kendt = status !== undefined && status in STATUS_TEKST ? (status as KoerselStatus) : undefined;
    const tekst = kendt ? STATUS_TEKST[kendt] : "I kø";
    return (
        <div className="fs-forloeb" role="group" aria-label={`${navn}: ${tekst}`}>
            <span className="fs-forloeb-navn">{navn}</span>
            <ol>
                {FORLOEB.map((t, i) => <li key={t} data-tilstand={nu < 0 ? "senere" : tilstand(i, nu)}>{t}</li>)}
            </ol>
            <Maerke tone={kendt ? STATUS_TONE[kendt] : "neutral"}>{tekst}</Maerke>
        </div>
    );
}
