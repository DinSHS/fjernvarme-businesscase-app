//-----------------------------------------------------------------------
// Runde 20 (designplanen 3.5.2): "Upload rettet ark" i værkets eksportfane fører til Værker. Ønsket huskes, til
// upload-kortet tegnes, og så får filvalget fokus. Ikke et hash-anker: hash-ruterne ville læse ankeret som en rute.
//-----------------------------------------------------------------------

let oensket = false;

/**
 * Ønsket sættes ved klikket, før vagten mod at forlade et udkast har svaret. Siger man nej, sætter vagten adressen
 * tilbage i samme hashchange (rute.ts); står adressen da ikke på `mål`, droppes ønsket. Ellers ville næste besøg på
 * Værker ad en anden vej (Alle værker, skinnen) rulle ned til upload-kortet uden grund.
 */
export function oenskUploadFokus(mål: string): void {
    oensket = true;
    window.addEventListener("hashchange", () => { if (window.location.hash !== mål) oensket = false; }, { once: true });
}

/** Sand én gang efter et ønske; ønsket er derefter brugt. */
export function tagUploadFokus(): boolean {
    const o = oensket;
    oensket = false;
    return o;
}
