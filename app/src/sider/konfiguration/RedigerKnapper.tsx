// Redigér / Gem / Fortryd og svaret fra gem — fælles for alle afsnit.
import { useRef } from "react";
import { Knap } from "@/components/layout";
import { useFokusVedSkift } from "@/lib/fokus";
import { opdaterAlt } from "@/lib/data/opdatering";
import type { RedigeringsTilstand } from "./useRedigering";

export function RedigerKnapper({ rt }: { rt: RedigeringsTilstand }) {
    // Runde 18 (ultracode-reviewet): Redigér, Gem og Fortryd forsvinder eller slås fra, når man trykker på dem, og fokus
    // faldt til <body>. Fokus flytter nu til den første knap, der kan bruges: Fortryd efter Redigér (Gem er slået fra uden
    // ændringer), Redigér efter Gem og Fortryd, Gem igen efter et fejlet gem.
    const boks = useRef<HTMLSpanElement>(null);
    useFokusVedSkift(`${rt.red.aktiv}|${rt.sender}`, () => boks.current?.querySelector<HTMLElement>("button:not(:disabled)"));
    if (!rt.red.aktiv) return <span className="kf-handlinger" ref={boks}><Knap variant="sekundaer" onClick={rt.start}>Redigér</Knap></span>;
    const n = rt.ændringer.length;
    const blokeret = rt.blokerende.length > 0 || rt.inputFejl.length > 0;
    return (
        <span className="kf-handlinger" ref={boks}>
            <Knap onClick={rt.gem} disabled={n === 0 || blokeret || rt.sender}
                title={blokeret ? "Ret fejlene først" : n === 0 ? "Ingen ændringer endnu" : undefined}>
                {rt.sender ? "Gemmer…" : n === 0 ? "Gem" : `Gem ${n} ${n === 1 ? "ændring" : "ændringer"}`}
            </Knap>
            <Knap variant="sekundaer" onClick={rt.fortryd} disabled={rt.sender}>Fortryd</Knap>
        </span>
    );
}

/** Svar fra seneste gem + det der blokerer — vises i kortets fod. */
export function RedigerSvar({ rt }: { rt: RedigeringsTilstand }) {
    const blok = [...rt.inputFejl.map((f) => ({ ...f, alvor: "fejl" as const })), ...rt.blokerende];
    if (!rt.svar && !(rt.red.aktiv && blok.length)) {
        return rt.red.aktiv ? <>Ændringerne gemmes som én anmodning med værkets revision; backend kontrollerer igen.</> : null;
    }
    return (
        <div className="kf-fund" role="status">
            {rt.svar && (
                <span className="kf-svar" data-tone={rt.svar.tone}>
                    {rt.svar.tekst}
                    {rt.svar.konflikt && <> Dine ændringer er bevaret. <button type="button" className="fjv-knap" data-variant="sekundaer" onClick={opdaterAlt}>Genindlæs</button> og gem igen.</>}
                </span>
            )}
            {rt.red.aktiv && blok.map((f) => <span key={`${f.sti}|${f.besked}`} className="kf-felt-fejl">{f.sti}: {f.besked}</span>)}
        </div>
    );
}
