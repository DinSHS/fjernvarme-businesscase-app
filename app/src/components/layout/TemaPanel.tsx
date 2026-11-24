//-----------------------------------------------------------------------
// Temavælgerens panel: base-ui's popover (MIT), forankret til knappen i skinnen. Hentes af TemaVaelger.tsx første
// gang, panelet åbnes. base-ui flytter fokus ind i panelet, lukker på Escape og klik udenfor, giver fokus tilbage til
// knappen og holder panelet inden for vinduet (før: `right: 0` og en maksbredde).
//
// Tab (runde 17, review): panelet tegnes i en portal sidst i dokumentet, men hører logisk hjemme lige efter knappen.
// Tab fra sidste kontrol lukker det og går til kontrollen EFTER knappen; Skift+Tab fra første går tilbage til knappen.
// Før gav Tab fra sidste kontrol et skjult fokusstop og derefter dokumentets begyndelse, mens panelet stod åbent.
//
// Temalisten er native radioknapper (pile flytter valget, Tab forlader gruppen); lys/mørk/system er appens ene segment.
//-----------------------------------------------------------------------

import { useId, useRef, type KeyboardEvent, type RefObject } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTema, type ModusValg } from "@/styles/tema";
import { Segment } from "./Segment";

const MODI: readonly { v: ModusValg; navn: string; Ikon: typeof Sun }[] = [
    { v: "lys", navn: "Lys", Ikon: Sun },
    { v: "moerk", navn: "Mørk", Ikon: Moon },
    { v: "system", navn: "System", Ikon: Monitor },
];

const FOKUSBAR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Tab-stoppene i rækkefølge. Af en gruppe radioknapper er kun den valgte et stop (ingen valgt: den første). */
function fokusstop(rod: ParentNode): HTMLElement[] {
    // Bibliotekets usynlige fokusvagter (data-base-ui-focus-guard) er ikke brugerens stop: talt med var panelets "sidste
    // kontrol" en vagt, og Tab fra den rigtige sidste kontrol gik til vagten i stedet for videre (målt i testen).
    const alle = [...rod.querySelectorAll<HTMLElement>(FOKUSBAR)].filter((e) => !e.hasAttribute("data-base-ui-focus-guard"));
    return alle.filter((e) => {
        if (!(e instanceof HTMLInputElement) || e.type !== "radio") return true;
        const gruppe = alle.filter((x): x is HTMLInputElement => x instanceof HTMLInputElement && x.type === "radio" && x.name === e.name);
        return e.checked || (!gruppe.some((x) => x.checked) && gruppe[0] === e);
    });
}

export default function TemaPanel({ id, anker, onLuk }: { id: string; anker: RefObject<HTMLButtonElement | null>; onLuk: () => void }) {
    const { tema, modus, valg, temaer, vaelgTema, vaelgModus } = useTema();
    const gruppe = useId();
    /** Hvor fokus skal hen, når panelet lukker: knappen — eller, efter Tab forbi sidste kontrol, kontrollen efter knappen. */
    const slutfokus = useRef<HTMLElement | null>(null);
    const tab = (e: KeyboardEvent<HTMLElement>) => {
        if (e.key !== "Tab") return;
        const stop = fokusstop(e.currentTarget), her = document.activeElement;
        if (!stop.length || (e.shiftKey ? her !== stop[0] : her !== stop.at(-1))) return;
        e.preventDefault();
        let maal: HTMLElement | null = anker.current;
        if (!e.shiftKey && anker.current) {
            // Kontrollen efter knappen i dokumentet — panelets egne og portalens fokusvagter tæller ikke med.
            const portal = e.currentTarget.closest("[data-base-ui-portal]") ?? e.currentTarget;
            const uden = fokusstop(document).filter((x) => !portal.contains(x));
            maal = uden[uden.indexOf(anker.current) + 1] ?? anker.current;
        }
        // Fokus flyttes her og nu (ikke først når panelet er væk): målt i testen endte fokus ellers på <body>, når
        // biblioteket skulle give det tilbage efter afmonteringen. `slutfokus` siger det samme til biblioteket.
        slutfokus.current = maal;
        onLuk();
        maal?.focus();
    };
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
                    <Popover.Popup className="fjv-tema-panel" id={id} aria-label="Tema" finalFocus={() => slutfokus.current ?? anker.current} onKeyDown={tab}>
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
