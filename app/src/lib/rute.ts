//-----------------------------------------------------------------------
// Hash-routing: `#/<område>/<resten…>`. Hash, så en dyb henvisning virker i
// Fabric-iframen uden server-side routing, og så frem/tilbage i browseren virker.
//
//   const { omraade, sti, gåTil } = useRute();
//   gåTil("konfiguration/andeby")   // -> #/konfiguration/andeby
//-----------------------------------------------------------------------

import { useCallback, useSyncExternalStore } from "react";

export interface Rute { omraade: string; sti: string[] }

/**
 * Runde 18 (ultracode-reviewet): en fejlformet %-escape (#/konfiguration/%E0) fik `decodeURIComponent` til at kaste i
 * skallen — uden for områdets fejlgrænse, så hele appen gik ned. Et segment, der ikke kan afkodes, bruges som det står;
 * skallen siger så, at adressen ikke findes, i stedet for at gå ned.
 */
function afkod(d: string): string {
    try { return decodeURIComponent(d); } catch { return d; }
}

export function parsRute(hash: string): Rute {
    const dele = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(afkod);
    return { omraade: dele[0] ?? "", sti: dele.slice(1) };
}

export function rutehref(...dele: string[]): string {
    return `#/${dele.filter(Boolean).map((d) => encodeURIComponent(d)).join("/")}`;
}

const abonnér = (l: () => void) => {
    window.addEventListener("hashchange", l);
    return () => window.removeEventListener("hashchange", l);
};

/** Adressen (hele hashen) som React-tilstand. Rodgrænsen nulstilles på den (ErrorFallback.tsx). */
export function useHash(): string {
    return useSyncExternalStore(abonnér, () => window.location.hash, () => "");
}

export function useRute(): Rute & { gåTil: (sti: string) => void } {
    const hash = useHash();
    const gåTil = useCallback((sti: string) => { window.location.hash = `#/${sti.replace(/^#?\/?/, "")}`; }, []);
    const r = parsRute(hash);
    return { ...r, gåTil };
}
