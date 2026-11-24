//-----------------------------------------------------------------------
// Fejlgrænse om en DOVENT hentet hjælper i skallen (kvitteringernes visning, temapanelet). Runde 17, review (Codex P2):
// de to lå uden for områdets fejlgrænse, så en fil, der ikke kunne hentes (404 efter en opdatering, udløbet session i
// Fabric), gik til rodens fejlvisning: hele vinduet blev til "Noget gik galt", og "Prøv igen" hjalp ikke, fordi React
// har gemt den afviste import.
//
// Her tager hjælperen kun sig selv med: grænsen tegner INTET i dens sted (det faste — teksten i kortet, knappen i
// skinnen — står der i forvejen), og er fejlen en mislykket indlæsning, markeres appen som forældet, så skallen viser
// "Genindlæs appen" med udgavens egen genindlæsning (lib/genindlaes.ts). Andre fejl skrives til konsollen.
//-----------------------------------------------------------------------

import type { ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { erIndlaesningsfejl, markérForældet } from "@/lib/genindlaes";

export function DovenGraense({ children, vedFejl }: {
    children: ReactNode;
    /** Kaldes efter fejlen: her rydder ejeren op (lukker panelet, glemmer den afviste import). */
    vedFejl?: () => void;
}) {
    return (
        <ErrorBoundary fallback={null} onError={(fejl) => {
            if (erIndlaesningsfejl(fejl)) markérForældet();
            else console.error("[hjælper i skallen]", fejl);
            vedFejl?.();
        }}>
            {children}
        </ErrorBoundary>
    );
}
