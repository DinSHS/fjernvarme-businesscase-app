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

// ------------------------------------------------------------------ vagter mod at forlade en side
// Runde 20 (designplanen 3.5.1): et værksudkast forsvandt tavst, når man klikkede sig ud af værket i appen. beforeunload
// dækker kun lukning og genindlæsning af fanen. En side med noget ugemt melder en vagt her; skallen spørger, før den
// skifter side, og bliver stående ved et nej.

/** Siger, om skiftet fra `fra` til `til` skal bekræftes: spørgsmålet til brugeren, eller null. */
export type Vagt = (fra: Rute, til: Rute) => string | null;

const vagter = new Set<Vagt>();

/** Melder en vagt; returnerer afmeldingen (til en effekts oprydning). */
export function meldVagt(v: Vagt): () => void {
    vagter.add(v);
    return () => { vagter.delete(v); };
}

/** Det første spørgsmål, en meldt vagt stiller til skiftet, eller null. */
export function vagtSpoergsmaal(fra: Rute, til: Rute): string | null {
    for (const v of vagter) {
        const s = v(fra, til);
        if (s) return s;
    }
    return null;
}

/**
 * Brugerens svar. Et sandkasset iframe uden `allow-modals` viser ingen dialog og svarer nej med det samme (browserens
 * dokumenterede adfærd; ikke målt i Fabric). Uden den undtagelse kunne man aldrig forlade værket der, så et nej, der
 * kommer hurtigere, end et menneske kan svare, tæller som "ingen dialog", og skiftet går igennem.
 */
function bekræft(spørgsmål: string): boolean {
    const t0 = performance.now();
    const ja = window.confirm(spørgsmål);
    return ja || performance.now() - t0 < 50;
}

const hashAf = (url: string) => { const i = url.indexOf("#"); return i < 0 ? "" : url.slice(i); };

const lyttere = new Set<() => void>();
/**
 * Den adresse, siderne viser, mens nogen lytter. Den følger først adressen, når hashchange er sendt og vagterne har sagt
 * ja: en tegning i mellemtiden (fx fra en statuspoll) må ikke vise den nye side og afmontere udkastet.
 */
let gældende = "";

function påHashskift(e: HashChangeEvent) {
    const ny = window.location.hash;
    const gammel = hashAf(e.oldURL);
    if (vagter.size && gammel && ny !== gammel) {
        const s = vagtSpoergsmaal(parsRute(gammel), parsRute(ny));
        if (s && !bekræft(s)) {
            // Adressen sættes tilbage uden en ny hashchange, så siden (og udkastet) bliver. replaceState frem for
            // history.back(): kom skiftet fra browserens Tilbage, ville back() gå et skridt for langt, måske ud af appen.
            // Prisen: ved et afvist linkklik står værket to gange i historikken. Ved et afvist Tilbage overskrives den
            // post, man gik tilbage til (fx Værker), med værkets adresse; næste Tilbage springer den over. Udkastet er
            // reddet, og det er det, vagten skal sikre.
            history.replaceState(history.state, "", gammel);
            return;
        }
    }
    gældende = ny;
    lyttere.forEach((l) => l());
}

const abonnér = (l: () => void) => {
    if (lyttere.size === 0) { gældende = window.location.hash; window.addEventListener("hashchange", påHashskift); }
    lyttere.add(l);
    return () => {
        lyttere.delete(l);
        if (lyttere.size === 0) window.removeEventListener("hashchange", påHashskift);
    };
};

const øjebliksbillede = () => (lyttere.size ? gældende : window.location.hash);

/** Adressen (hele hashen) som React-tilstand. Rodgrænsen nulstilles på den (ErrorFallback.tsx). */
export function useHash(): string {
    return useSyncExternalStore(abonnér, øjebliksbillede, () => "");
}

export function useRute(): Rute & { gåTil: (sti: string) => void } {
    const hash = useHash();
    const gåTil = useCallback((sti: string) => { window.location.hash = `#/${sti.replace(/^#?\/?/, "")}`; }, []);
    const r = parsRute(hash);
    return { ...r, gåTil };
}
