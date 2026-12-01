// Redigér / Gem / Kassér og svaret fra gem — fælles for alle afsnit.
import { useRef, useState, type MouseEvent } from "react";
import { Knap } from "@/components/layout";
import { useFokusVedSkift } from "@/lib/fokus";
import { opdaterAlt } from "@/lib/data/opdatering";
import type { RedigeringsTilstand } from "./useRedigering";

export function RedigerKnapper({ rt }: { rt: RedigeringsTilstand }) {
    // Runde 18 (ultracode-reviewet): Redigér, Gem og Kassér forsvinder eller slås fra, når man trykker på dem, og fokus
    // faldt til <body>. Fokus flytter nu til den første knap, der kan bruges: Kassér efter Redigér (Gem er slået fra uden
    // ændringer), Redigér efter Gem og Kassér, Gem igen efter et fejlet gem.
    const boks = useRef<HTMLSpanElement>(null);
    // Runde 19: "Fortryd" smed hele udkastet væk i ét tryk. Med ændringer i udkastet spørger knappen nu først
    // ("Kassér N ændringer?"), og spørgsmålet står, til knappen mister fokus eller der trykkes Escape. Ingen timer:
    // en tidsgrænse er uheldig for tastatur og skærmlæser.
    // Spørgsmålet gælder kun det antal ændringer og den redigering, det blev stillet i. Safari (og Firefox på macOS)
    // giver ikke knappen fokus ved klik, så blur kommer ikke altid; uden den binding stod spørgsmålet stadig, når man
    // havde gemt og begyndte at redigere igen, og ét tryk kasserede det nye udkast.
    const [spurgtN, setSpurgtN] = useState<number | null>(null);
    const situation = `${rt.red.aktiv}|${rt.sender}`;
    const [forrigeSituation, setForrigeSituation] = useState(situation);
    if (forrigeSituation !== situation) { setForrigeSituation(situation); setSpurgtN(null); }
    useFokusVedSkift(situation, () => boks.current?.querySelector<HTMLElement>("button:not(:disabled)"));
    if (!rt.red.aktiv) return <span className="kf-handlinger" ref={boks}><Knap variant="sekundaer" onClick={rt.start}>Redigér</Knap></span>;
    const n = rt.ændringer.length;
    const blokeret = rt.blokerende.length > 0 || rt.inputFejl.length > 0;
    const spørg = spurgtN === n && n > 0;
    const antal = `${n} ${n === 1 ? "ændring" : "ændringer"}`;
    const kassér = (e: MouseEvent<HTMLButtonElement>) => {
        e.currentTarget.focus();   // så blur og Escape også virker, hvor klik ikke giver fokus
        if (n === 0 || spørg) { setSpurgtN(null); rt.fortryd(); } else setSpurgtN(n);
    };
    return (
        <span className="kf-handlinger" ref={boks}>
            <Knap onClick={rt.gem} disabled={n === 0 || blokeret || rt.sender}
                title={blokeret ? "Ret fejlene først" : n === 0 ? "Ingen ændringer endnu" : undefined}>
                {rt.sender ? "Gemmer…" : n === 0 ? "Gem" : `Gem ${n} ${n === 1 ? "ændring" : "ændringer"}`}
            </Knap>
            <button type="button" className="fjv-knap" data-variant={spørg ? "fare" : "sekundaer"} disabled={rt.sender}
                onClick={kassér} onBlur={() => setSpurgtN(null)}
                onKeyDown={(e) => { if (e.key === "Escape" && spørg) { e.preventDefault(); setSpurgtN(null); } }}>
                {spørg ? `Kassér ${antal}?` : "Kassér"}
            </button>
            {/* Ikke alle skærmlæsere læser et nyt navn op på den fokuserede knap; spørgsmålet annonceres derfor her. */}
            <span role="status" className="kf-skjult">{spørg ? `Tryk igen for at kassere ${antal}. Escape fortryder.` : ""}</span>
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
