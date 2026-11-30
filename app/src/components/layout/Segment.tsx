//-----------------------------------------------------------------------
// Segmentet: ÉN kontrol til "vælg én af få" (runde 17, trin 2; designgennemgangens E12 og A17). Før fandtes tre
// udformninger af samme valg i to højder: radioknapper i temavælgeren (28 px), .fjv-farvevalg ved tabellernes
// titel (24 px) og to almindelige knapper i kørselslisten, hvor den valgte var udfyldt som sidens primærknap —
// så en udfyldt knap betød "handling" ét sted og "valgt tilstand" et andet.
//
// Markup: en gruppe af almindelige knapper med aria-pressed (som farvevalget hele tiden har haft), så de nås med
// Tab og vælges med Enter/mellemrum. Formen står i layout.css (.fjv-segment) og følger kontrolhøjden.
//-----------------------------------------------------------------------

import type { ReactNode } from "react";

export interface SegmentValg<T extends string> {
    v: T;
    navn: ReactNode;
    /** Forklaring ved musen (valget skal også kunne forstås uden den). */
    title?: string;
}

export function Segment<T extends string>({ navn, valg, valgt, onVælg, data }: {
    /** Gruppens tilgængelige navn ("Farver i tabellen"). */
    navn: string;
    valg: readonly SegmentValg<T>[];
    valgt: T;
    onVælg: (v: T) => void;
    /** data-attributter på gruppen (stabile hooks til tests og stilark, fx { "data-slags": "delta" }). */
    data?: Record<`data-${string}`, string>;
}) {
    return (
        <div className="fjv-segment" role="group" aria-label={navn} {...data}>
            {valg.map((x) => (
                <button key={x.v} type="button" aria-pressed={valgt === x.v} title={x.title} onClick={() => onVælg(x.v)}>{x.navn}</button>
            ))}
        </div>
    );
}
