//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import type { ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useHash } from "@/lib/rute";

export const ErrorFallback = ({ error, resetErrorBoundary }: { error: unknown; resetErrorBoundary: () => void }) => {
    const message = error instanceof Error ? error.message : String(error);

    // Log to the console so DevTools shows the full stack regardless of
    // environment. The styled fallback below is what users see.
    if (import.meta.env.DEV) console.error("[ErrorBoundary]", error);

    return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
            <div className="w-full max-w-md text-center">
                <h2 className="mb-2 text-lg font-semibold text-foreground">Noget gik galt</h2>
                <pre className="mb-4 max-h-32 overflow-auto rounded border border-border bg-muted p-3 text-left text-sm text-muted-foreground">
                    {message}
                </pre>
                <button
                    onClick={resetErrorBoundary}
                    className="rounded border border-border px-4 py-2 text-sm text-foreground hover:bg-accent"
                >
                    Prøv igen
                </button>
            </div>
        </div>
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
