//-----------------------------------------------------------------------
// Runde 20 (designplanen 3.5.2): "Upload rettet ark" i værkets eksportfane fører til Værker. Ønsket huskes, til
// upload-kortet tegnes, og så får filvalget fokus. Ikke et hash-anker: hash-ruterne ville læse ankeret som en rute.
//-----------------------------------------------------------------------

let oensket = false;

export function oenskUploadFokus(): void { oensket = true; }

/** Sand én gang efter et ønske; ønsket er derefter brugt. */
export function tagUploadFokus(): boolean {
    const o = oensket;
    oensket = false;
    return o;
}
