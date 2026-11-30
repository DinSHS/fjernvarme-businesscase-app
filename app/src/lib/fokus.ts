//-----------------------------------------------------------------------
// Fokus, når den knap, man trykkede på, forsvinder (runde 18, ultracode-reviewet af frontend).
// Redigér bliver til Gem/Fortryd, Arkivér til Bekræft/Annullér, en side til en anden: den knap eller det link, der
// havde fokus, findes ikke længere, og browseren lægger fokus på <body>. En tastaturbruger står så "ingen steder", og
// næste Tab begynder et tilfældigt sted. Krogen flytter fokus til et valgt mål, når nøglen skifter — men KUN, hvis
// fokus faktisk er tabt; et felt eller en knap, der stadig har fokus, røres ikke.
//-----------------------------------------------------------------------

import { useEffect, useRef } from "react";

/** Er fokus tabt: på <body>, på et element, der er fjernet, eller på en knap, der er slået fra? */
export function fokusTabt(): boolean {
    const a = document.activeElement as (HTMLElement & { disabled?: boolean }) | null;
    return !a || a === document.body || !a.isConnected || a.disabled === true;
}

/**
 * Når `nøgle` skifter (efter tegningen), og fokus er tabt, får `mål()` fokus. Den forrige nøgle huskes, så
 * React's dobbelte effektkørsel i StrictMode ikke flytter fokus ved første tegning.
 */
export function useFokusVedSkift(nøgle: unknown, mål: () => HTMLElement | null | undefined, valg?: FocusOptions): void {
    const forrige = useRef(nøgle);
    useEffect(() => {
        if (Object.is(forrige.current, nøgle)) return;
        forrige.current = nøgle;
        if (!fokusTabt()) return;
        mål()?.focus(valg);
        // `mål` og `valg` er nye hver tegning; kun nøglen afgør, hvornår fokus flyttes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nøgle]);
}
