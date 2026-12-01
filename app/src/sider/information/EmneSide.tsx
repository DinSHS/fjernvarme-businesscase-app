//-----------------------------------------------------------------------
// Et almindeligt emne: fagsidens tekst (markdown), med forrige/næste. Bruges af alle emner, der
// ikke har et eget indhold ud over teksten; de øvrige (referencetal, drift) lægger deres kort til.
//-----------------------------------------------------------------------

import { useMemo, type ReactNode } from "react";
import { DataTilstand, Kort } from "@/components/layout";
import type { Hentet } from "@/lib/data/hooks";
import { Kildelinje, MarkdownBlokke } from "../dokumentation/markdown/Markdown";
import { linkOmskriver } from "../dokumentation/markdown/links";
import { udenKilder, udenTitel, type Blok } from "../dokumentation/markdown/parse";
import { emneHref, type Emne } from "./emner";
import { tekstBudskab, type EmneTekst } from "./emneTekst";

export function EmneTekstKort({ emne, emner, tekst, fod }: { emne: Emne; emner: readonly Emne[]; tekst: EmneTekst; fod?: ReactNode }) {
    const link = useMemo(() => linkOmskriver({ rute: `information/${emne.id}`, mappe: "" }), [emne.id]);
    const i = emner.findIndex((e) => e.id === emne.id);
    const før = emner[i - 1];
    const efter = emner[i + 1];
    // Runde 20 (tekst 3.3.2): "(Kilde: …)" står ikke midt i brødteksten; henvisningerne samles i foden.
    const delt = useMemo(() => (tekst.hentet.data ? udenKilder(udenTitel(tekst.hentet.data.blokke)) : undefined), [tekst.hentet.data]);
    return (
        <Kort titel={emne.gruppe} afgraensning={`emne ${i + 1} af ${emner.length}`}
            // Efterprøvningen af runde 20 (CLS 0,06-0,26): budskabets linje står fra første billede, så teksten ikke rykker 21 px.
            budskab={tekst.hentet.data ? tekstBudskab(tekst.hentet.data) : tekst.hentet.fejl ? undefined : "Henter teksten …"}
            fod={(
                <>
                    {fod ?? "Skrevet til appen af fagsiden."}
                    {delt && <Kildelinje kilder={delt.kilder} link={link} />}
                    <span className="fjv-nabo">
                        {før ? <a href={emneHref(før.id)}>← {før.titel}</a> : <span />}
                        {efter ? <a href={emneHref(efter.id)}>{efter.titel} →</a> : <span />}
                    </span>
                </>
            )}>
            <DataTilstand h={tekst.hentet as Hentet<{ blokke: Blok[] }>} højde={240}>
                {(d) => <MarkdownBlokke blokke={delt?.blokke ?? udenTitel(d.blokke)} link={link} />}
            </DataTilstand>
        </Kort>
    );
}
