//-----------------------------------------------------------------------
// Sidst brugte værk på spørgsmålssiden (runde 17, del G, trin 3; UX-gennemgangens fund 4: uden værk i adressen blev det
// første valgt stille). En bekvemmelighed pr. browser, ikke data: localStorage i try/catch, så siden virker uden lager
// (privat vindue, blokeret lager) og da falder tilbage til det første værk.
//-----------------------------------------------------------------------

export const SIDSTE_VAERK_NOEGLE = "fjv.nyt.vaerk";

export function læsSidsteVaerk(): string | undefined {
    try { return globalThis.localStorage?.getItem(SIDSTE_VAERK_NOEGLE) ?? undefined; } catch { return undefined; }
}

export function gemSidsteVaerk(kode: string): void {
    try { globalThis.localStorage?.setItem(SIDSTE_VAERK_NOEGLE, kode); } catch { /* blokeret lager: valget huskes bare ikke */ }
}
