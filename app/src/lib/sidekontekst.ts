//-----------------------------------------------------------------------
// Sidens kontekst til skallens kontekstlinje (runde 17, del C, trin 5): hvilken side står brugeren på?
// Skallen kender kun området og adressen (#/analyser/sammenlign/<id>/<id>) — ikke sidens titel, som først findes, når
// siden har hentet sine data. Layoutets `Side` melder derfor sit område og sin titel her, og skallen abonnerer.
//-----------------------------------------------------------------------

import { useSyncExternalStore } from "react";

export interface Sidekontekst {
    /** Sidens områdelinje, som siden selv skriver den: "Analyser" eller "Analyser · Sammenligning". */
    omraade: string;
    titel: string;
}

let nu: Sidekontekst | null = null;
const lyttere = new Set<() => void>();
const meld = () => lyttere.forEach((l) => l());

/** Kaldt af `Side`, når den er tegnet (og igen, når titlen ændrer sig, fx når kørslens navn er hentet). */
export function saetSidekontekst(k: Sidekontekst): void {
    if (nu && nu.omraade === k.omraade && nu.titel === k.titel) return;
    nu = k;
    meld();
}

/** Kaldt, når siden forsvinder; rydder kun, hvis en anden side ikke allerede har meldt sig. */
export function rydSidekontekst(k: Sidekontekst): void {
    if (nu && nu.omraade === k.omraade && nu.titel === k.titel) { nu = null; meld(); }
}

export function useSidekontekst(): Sidekontekst | null {
    return useSyncExternalStore((l) => { lyttere.add(l); return () => { lyttere.delete(l); }; }, () => nu, () => null);
}
