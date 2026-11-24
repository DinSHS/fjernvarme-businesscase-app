//-----------------------------------------------------------------------
// Temavælgerens panel: base-ui's popover (MIT), forankret til knappen i topbjælken. Hentes af TemaVaelger.tsx første
// gang, panelet åbnes. base-ui flytter fokus ind i panelet, lukker på Escape og klik udenfor, giver fokus tilbage til
// knappen og holder panelet inden for vinduet (før: `right: 0` og en maksbredde).
//
// Temalisten er native radioknapper (pile flytter valget, Tab forlader gruppen); lys/mørk/system er appens ene segment.
//-----------------------------------------------------------------------

import { useId, type RefObject } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTema, type ModusValg } from "@/styles/tema";
import { Segment } from "./Segment";

const MODI: readonly { v: ModusValg; navn: string; Ikon: typeof Sun }[] = [
    { v: "lys", navn: "Lys", Ikon: Sun },
    { v: "moerk", navn: "Mørk", Ikon: Moon },
    { v: "system", navn: "System", Ikon: Monitor },
];

export default function TemaPanel({ id, anker, onLuk }: { id: string; anker: RefObject<HTMLButtonElement | null>; onLuk: () => void }) {
    const { tema, modus, valg, temaer, vaelgTema, vaelgModus } = useTema();
    const gruppe = useId();
    return (
        <Popover.Root open onOpenChange={(aaben, detaljer) => {
            if (aaben) return;
            // Et tryk på knappen selv er "uden for" panelet: lad knappens eget klik lukke, ellers lukkede trykket panelet,
            // og klikket åbnede det igen.
            const maal = detaljer.event?.target;
            if (detaljer.reason === "outside-press" && maal instanceof Node && anker.current?.contains(maal)) return;
            onLuk();
        }}>
            <Popover.Portal>
                <Popover.Positioner className="fjv-popover-plads" anchor={anker} side="bottom" align="end" sideOffset={6} collisionPadding={12}>
                    <Popover.Popup className="fjv-tema-panel" id={id} aria-label="Tema" finalFocus={anker}>
                        <fieldset className="fjv-tema-gruppe">
                            <legend>Tema</legend>
                            {temaer.map((t) => {
                                const p = t[modus];
                                return (
                                    <label key={t.id} className="fjv-tema-valg" data-valgt={t.id === tema.id || undefined}>
                                        <input type="radio" name={`${gruppe}-tema`} value={t.id} checked={t.id === tema.id}
                                            onChange={() => vaelgTema(t.id)} />
                                        <span className="fjv-tema-proeve" aria-hidden="true" style={{ background: p.flade, borderColor: p.streg }}>
                                            <i style={{ background: p.primaer }} />
                                            <i style={{ background: p.accent }} />
                                            <i style={{ background: p.signatur[p.signatur.length > 1 ? 1 : 0] }} />
                                        </span>
                                        <span className="fjv-tema-tekst">
                                            <span className="fjv-tema-titel">{t.navn}</span>
                                            <span className="fjv-tema-besk">{t.uofficielt ? t.maerke : t.beskrivelse}</span>
                                        </span>
                                        {t.id === tema.id && <Check size={16} strokeWidth={2} className="fjv-tema-flueben" aria-hidden="true" />}
                                    </label>
                                );
                            })}
                        </fieldset>
                        {/* Segmentet er selv gruppen "Lys eller mørk"; et feltsæt uden om gav to grupper med samme navn. Den synlige
                            overskrift er skjult for skærmlæsere, som læser gruppens navn. */}
                        <div className="fjv-tema-modi">
                            <p className="fjv-tema-legende" aria-hidden="true">Lys eller mørk</p>
                            <Segment navn="Lys eller mørk" valgt={valg.modus} onVælg={vaelgModus}
                                valg={MODI.map(({ v, navn, Ikon }) => ({ v, navn: <><Ikon size={14} strokeWidth={1.75} aria-hidden="true" />{navn}</> }))} />
                        </div>
                        <p className="fjv-fod">Valget huskes i denne browser.</p>
                    </Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
