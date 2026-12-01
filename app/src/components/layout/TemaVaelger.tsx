//-----------------------------------------------------------------------
// Temavælgeren i skinnen: knappen. Panelet (tema med farveprøver og lys/mørk/system) er TemaPanel.tsx — base-ui's
// popover — og hentes første gang, knappen bruges, så biblioteket ikke ligger i startfilen (runde 17, del C, trin 4).
// Før var panelet håndbygget: Escape og klik udenfor virkede, men fokus blev på knappen, og placeringen var fast.
//
// Mens panelet hentes, findes det ikke (runde 17, review): Escape og et forladt fokus lukker derfor knappen selv —
// ellers stod den som udvidet uden et panel, og panelet åbnede og tog fokus, når filen kom, efter at brugeren var gået videre.
//
// Kan panelet ikke hentes (runde 17, review: en 404 på filen væltede hele appen), lukker knappen igen, og skallen
// beder om genindlæsning (DovenGraense). Næste tryk prøver importen igen med en ny dovne komponent.
//-----------------------------------------------------------------------

import { lazy, Suspense, useId, useRef, useState } from "react";
import { Palette } from "lucide-react";
import { useTema } from "@/styles/tema";
import { DovenGraense } from "./DovenGraense";

const hentPanel = () => import("./TemaPanel");

export function TemaVaelger() {
    const { tema, modus } = useTema();
    const [aaben, setAaben] = useState(false);
    const [TemaPanel, setTemaPanel] = useState(() => lazy(hentPanel));
    const knap = useRef<HTMLButtonElement>(null);
    const id = useId();
    // Et uofficielt tema må ikke bære organisationens navn i sidehovedet (brief 22).
    const navn = tema.uofficielt ? "Tema" : tema.navn;
    const lysMoerk = modus === "moerk" ? "mørk" : "lys";

    return (
        <div className="fjv-tema">
            {/* Panelet hentes allerede, når musen eller fokus rammer knappen, så det er der ved klikket. Fejler den
                forhåndshentning, sker der intet her: fejlen kommer igen, når panelet tegnes, og fanges af grænsen. */}
            <button ref={knap} type="button" className="fjv-ikonknap" aria-expanded={aaben} aria-controls={aaben ? `${id}-panel` : undefined}
                aria-label={`Tema: ${tema.uofficielt ? "uofficielt" : tema.navn}, ${modus === "moerk" ? "mørk" : "lys"}. Skift tema`}
                title={`${navn}, ${lysMoerk}. Skift tema og lys/mørk`} onPointerEnter={() => void hentPanel().catch(() => {})} onFocus={() => void hentPanel().catch(() => {})} onClick={() => setAaben((a) => !a)}
                onKeyDown={(e) => { if (e.key === "Escape" && aaben) setAaben(false); }}
                onBlur={() => { if (aaben && !document.getElementById(`${id}-panel`)) setAaben(false); }}>
                <Palette size={16} strokeWidth={1.75} aria-hidden="true" />
                {/* Runde 20: navnet står ikke synligt i skinnen (layout.css), men i title og aria-label. */}
                <span className="fjv-tema-navn">{navn}</span>
            </button>
            {aaben && (
                <DovenGraense vedFejl={() => { setAaben(false); setTemaPanel(() => lazy(hentPanel)); }}>
                    <Suspense fallback={null}><TemaPanel id={`${id}-panel`} anker={knap} onLuk={() => setAaben(false)} /></Suspense>
                </DovenGraense>
            )}
        </div>
    );
}
