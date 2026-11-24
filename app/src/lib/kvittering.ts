//-----------------------------------------------------------------------
// Kvitteringer: ÉN kanal til "det, du lige gjorde, er sket" (runde 17, del C, trin 4; designgennemgangens E13).
// Før blev samme slags hændelse meldt tre steder: kopiering ved at knappens tekst skiftede et øjeblik, gem og upload ved
// en tekstlinje i kortet, bestilling ved et mærke — og en kvittering uden for synsfeltet på en lang side blev ikke set.
//
// Denne fil er KUN køen (ingen import af Sonner): `kvitter()` kan kaldes fra enhver side uden at trække biblioteket ind i
// startfilen. Visningen (components/layout/Kvitteringer.tsx) henter Sonner første gang, der er noget at vise.
// FEJL kvitteres ikke her: en fejl bliver ved det felt eller det kort, den handler om.
//-----------------------------------------------------------------------

export interface Kvittering {
    /** Hvad der skete, i få ord: "Kopieret", "Gemt som revision 2". */
    titel: string;
    /** Valgfri uddybning på én linje. */
    tekst?: string;
    /** Valgfri vej videre (fx "Følg kørslerne"). */
    handling?: { navn: string; klik: () => void };
    /**
     * Kvitteringen gentager en FAST tekst, der selv annonceres (et `role="status"` i kortet): den ses, men læses ikke op
     * en gang til (runde 17, review: et gem blev annonceret af to liveområder). Den faste tekst er det varige spor.
     */
    stille?: boolean;
}

let koe: Kvittering[] = [];
/** Tæller hver kvittering, der er sendt — det er den, visningen abonnerer på (køen tømmes uden at nogen skal have besked). */
let sendt = 0;
const lyttere = new Set<() => void>();

export function kvitter(k: Kvittering): void {
    koe.push(k);
    sendt++;
    lyttere.forEach((l) => l());
}

export function abonnerKvitteringer(l: () => void): () => void {
    lyttere.add(l);
    return () => { lyttere.delete(l); };
}

export const antalSendt = (): number => sendt;

/** Visningen tager køen, når den er klar; en kvittering sendt før da går ikke tabt. */
export function tagKvitteringer(): Kvittering[] {
    const ud = koe;
    koe = [];
    return ud;
}

/** Kun til tests: en ren kø mellem to tests. */
export function nulstilKvitteringer(): void {
    koe = [];
    sendt = 0;
}
