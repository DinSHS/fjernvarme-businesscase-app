//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { type ReactNode } from "react";

import { useAuth } from "@/hooks/auth.context";
import { UDGAVETEKSTER } from "@/backend/auth";

interface AuthGateProps {
    children: ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
    const { isLoading, isAuthenticated } = useAuth();

    if (isLoading) {
        return (
            <div className="fjv-rod" role="status">
                <p className="fjv-tilstand">{UDGAVETEKSTER.forbinder}</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return (
            <main className="fjv-rod">
                <div>
                    <h1 className="fjv-side-titel">{UDGAVETEKSTER.ikkeLoggetIndTitel}</h1>
                    <p className="fjv-side-budskab">{UDGAVETEKSTER.ikkeLoggetIndTekst}</p>
                </div>
            </main>
        );
    };
    
    return <>{children}</>;
}