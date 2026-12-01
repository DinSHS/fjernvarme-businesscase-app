//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import type { ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { CircleAlert, RefreshCw } from "lucide-react";
import { useHash } from "@/lib/rute";

export const ErrorFallback = ({ error, resetErrorBoundary }: { error: unknown; resetErrorBoundary: () => void }) => {
    const message = error instanceof Error ? error.message : String(error);

    // Log to the console so DevTools shows the full stack regardless of
    // environment. The styled fallback below is what users see.
    if (import.meta.env.DEV) console.error("[ErrorBoundary]", error);

    // Runde 20: appens egen fejlblok (.fjv-fejl), ikke en løs Tailwind-boks. Meddelelsen står synligt i mono, så den kan
    // læses op for support; boksen ruller ved en lang meddelelse og kan derfor nås med tastaturet.
    // Ingen aria-label på pre: elementet har ingen rolle, der må have et navn, og role="alert" læser allerede meddelelsen op.
    return (
        <main className="fjv-rod">
            <div className="fjv-fejl" role="alert">
                <CircleAlert size={16} strokeWidth={2} aria-hidden="true" />
                <div className="fjv-fejl-tekst">
                    <h1>Noget gik galt</h1>
                    <pre className="fjv-mono" tabIndex={0}>{message}</pre>
                </div>
                <button type="button" className="fjv-knap" data-variant="sekundaer" onClick={resetErrorBoundary}>
                    <RefreshCw size={14} strokeWidth={2} aria-hidden="true" />Prøv igen
                </button>
            </div>
        </main>
    );
}

/**
 * Appens yderste fejlgrænse. Runde 18 (ultracode-reviewet): uden `resetKeys` blev "Noget gik galt" stående, også når
 * brugeren skiftede til en anden adresse (frem/tilbage eller et rettet link). Grænsen nulstilles nu, når hashen skifter.
 */
export function RodGraense({ children }: { children: ReactNode }) {
    const hash = useHash();
    return <ErrorBoundary FallbackComponent={ErrorFallback} resetKeys={[hash]}>{children}</ErrorBoundary>;
}
