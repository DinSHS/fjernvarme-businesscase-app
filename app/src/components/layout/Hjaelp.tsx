//-----------------------------------------------------------------------
// Hjaelp: ⓘ med en forklaring i en popover (runde 17, del C, trin 4; designgennemgangens E14). Før fandtes forklaringer
// kun som `title` — altså ikke på touch og ikke med tastaturet, og uden styr på placering og forsinkelse.
//
// Popoveren er base-ui's (MIT): knappen har aria-expanded, forklaringen er en dialog med navn, Escape og klik udenfor
// lukker, og fokus går tilbage til ⓘ. Den tegnes i en portal i document.body, så et kort med overflow ikke skærer den.
//
// Importeres direkte herfra (`@/components/layout/Hjaelp`) og IKKE gennem layoutets indeks: skallen bruger den ikke,
// så base-ui havner i områdernes filer og ikke i startfilen.
//-----------------------------------------------------------------------

import type { ReactNode } from "react";
import { Popover } from "@base-ui/react/popover";

export function Hjaelp({ navn, children }: {
    /** Knappens og forklaringens tilgængelige navn, fx "Forklaring: Driftsomkostning". */
    navn: string;
    children: ReactNode;
}) {
    return (
        <Popover.Root>
            <Popover.Trigger className="fjv-hjaelp" aria-label={navn}><span aria-hidden="true">i</span></Popover.Trigger>
            <Popover.Portal>
                <Popover.Positioner className="fjv-popover-plads" sideOffset={6} collisionPadding={12}>
                    <Popover.Popup className="fjv-popover" aria-label={navn}>{children}</Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
