//-----------------------------------------------------------------------
// En bestilt kørsels forløb i "Nyt scenarie" (runde 17, del D, trin 9): I kø › Regner › Færdig, med kørslens status som
// mærke. Status er kørslens egen (Koersel.status); kendes den ikke endnu, er kørslen bestilt og står i kø. Tilstanden
// bæres af tekst og form (data-tilstand: klaret, nu, senere), ikke kun af farve. Trinlinjen, der stod her, er fjernet i
// del G, trin 5.
//-----------------------------------------------------------------------

import { Maerke } from "@/components/layout";
import { STATUS_TEKST, STATUS_TONE } from "@/lib/data/koersel-status";
import type { KoerselStatus } from "../../../rayfin/data/fjv.constants";
import { trinTilstand as tilstand } from "./forloeb-logik";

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
