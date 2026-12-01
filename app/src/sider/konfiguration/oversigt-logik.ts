// Ren logik til værksoversigten (testet).

/** Seneste kørsel pr. værk (efter bestillingstidspunkt). */
export function senesteKoersel<K extends { vaerk_id: string; bestilt: Date | string }>(koersler: readonly K[]): Map<string, K> {
    const m = new Map<string, K>();
    for (const k of koersler) {
        const f = m.get(k.vaerk_id);
        if (!f || +new Date(k.bestilt) > +new Date(f.bestilt)) m.set(k.vaerk_id, k);
    }
    return m;
}

/**
 * Forslag til navn og kode for en kopi (runde 19): "Andeby (kopi)" og "andeby_kopi". Begge afkortes til grænsen,
 * før løbenummeret lægges på, så "_kopi_2" aldrig skæres af. Koden må ikke være optaget (værker og appens
 * reserverede koder); navnet får samme løbenummer, så de to hører sammen.
 */
export function kopiForslag(fra: { navn: string; kode: string }, optagne: ReadonlySet<string>, maks: { navn: number; kode: number }): { navn: string; kode: string } {
    for (let n = 1; ; n++) {
        const kodeHale = n === 1 ? "_kopi" : `_kopi_${n}`;
        const navnHale = n === 1 ? " (kopi)" : ` (kopi ${n})`;
        // En afkortet kode må ikke ende på "_": "halm_" + "_kopi" giver et dobbelt understreg.
        const kode = `${fra.kode.slice(0, Math.max(0, maks.kode - kodeHale.length)).replace(/_+$/, "")}${kodeHale}`;
        if (optagne.has(kode)) continue;
        return { navn: `${fra.navn.slice(0, Math.max(0, maks.navn - navnHale.length)).trimEnd()}${navnHale}`, kode };
    }
}
