//-----------------------------------------------------------------------
// Temavælgeren i topbjælken: knappen. Panelet (tema med farveprøver og lys/mørk/system) er TemaPanel.tsx — base-ui's
// popover — og hentes første gang, knappen bruges, så biblioteket ikke ligger i startfilen (runde 17, del C, trin 4).
// Før var panelet håndbygget: Escape og klik udenfor virkede, men fokus blev på knappen, og placeringen var fast.
//-----------------------------------------------------------------------

import { lazy, Suspense, useId, useRef, useState } from "react";
import { Palette } from "lucide-react";
import { useTema } from "@/styles/tema";

const hentPanel = () => import("./TemaPanel");
const TemaPanel = lazy(hentPanel);

export function TemaVaelger() {
    const { tema, modus } = useTema();
    const [aaben, setAaben] = useState(false);
    const knap = useRef<HTMLButtonElement>(null);
    const id = useId();

    return (
        <div className="fjv-tema">
            {/* Panelet hentes allerede, når musen eller fokus rammer knappen, så det er der ved klikket. */}
            <button ref={knap} type="button" className="fjv-ikonknap" aria-expanded={aaben} aria-controls={aaben ? `${id}-panel` : undefined}
                aria-label={`Tema: ${tema.uofficielt ? "uofficielt" : tema.navn}, ${modus === "moerk" ? "mørk" : "lys"}. Skift tema`}
                title="Tema og lys/mørk" onPointerEnter={() => void hentPanel()} onFocus={() => void hentPanel()} onClick={() => setAaben((a) => !a)}>
                <Palette size={16} strokeWidth={1.75} aria-hidden="true" />
                {/* Et uofficielt tema må ikke bære organisationens navn i sidehovedet (brief 22). */}
                <span className="fjv-tema-navn">{tema.uofficielt ? "Tema" : tema.navn}</span>
            </button>
            {aaben && <Suspense fallback={null}><TemaPanel id={`${id}-panel`} anker={knap} onLuk={() => setAaben(false)} /></Suspense>}
        </div>
    );
}
