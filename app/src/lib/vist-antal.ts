//-----------------------------------------------------------------------
// Hvor mange rækker en lang liste viser lige nu ("Vis flere") — husket uden for komponenten.
//
// Runde 17, del E (Codex P3.2): antallet lå i listens egen tilstand og forsvandt med den. Åbnede man række 51 og gik
// Tilbage, viste listen igen 50 rækker — det scenarie, man netop kom fra, var skjult. Her huskes antallet pr. liste
// (nøglen: listens navn og det, den viser — filtre, visning, sortering), så længe appen er åben. Kun i hukommelsen:
// efter en genindlæsning begynder listen forfra.
//-----------------------------------------------------------------------

import { useSyncExternalStore } from "react";

const husket = new Map<string, number>();
const lyttere = new Set<() => void>();
const abonner = (l: () => void) => { lyttere.add(l); return () => { lyttere.delete(l); }; };

/** [antal, sæt]: antallet for `nøgle`, eller `start`, hvis listen ikke er udvidet. */
export function useVistAntal(nøgle: string, start: number): [number, (antal: number) => void] {
    const antal = useSyncExternalStore(abonner, () => husket.get(nøgle) ?? start, () => start);
    return [antal, (n: number) => { husket.set(nøgle, n); lyttere.forEach((l) => l()); }];
}

/** Kun til tests. */
export function nulstilVistAntal(): void {
    husket.clear();
    lyttere.forEach((l) => l());
}
