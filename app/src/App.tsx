//-----------------------------------------------------------------------
// App-skal — Fjernvarme Businesscase. En SKINNE med arbejdsgangen (værk → scenarie → analyse), opslagene, "Hent data igen"
// og tema; en KONTEKSTLINJE, der siger, hvor man er; og indholdet: det valgte område (src/sider/<område>/).
// Skinnen er en fast venstre spalte fra 1180 px og folder til en top derunder (runde 17, del C, trin 5; ejerens valg
// af opbygning). Før var det fem ligestillede faner i en topbjælke med Dokumentation først.
//
// Ved åbning kaldes Function `afstem` én gang (KONTRAKT §6): døde jobs bliver
// til `fejl`, og en kø uden arbejder får startet en. "Hent data igen" gør det samme
// og genindlæser alle synlige data. Der er ingen baggrundstimer her.
//-----------------------------------------------------------------------

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useAuth } from "@/hooks/auth.context";
import { Knap, Kvitteringer, LinkKnap, Sidefod, TemaVaelger, UkendtAdresse } from "@/components/layout";
import { useRute, rutehref } from "@/lib/rute";
import { afstem } from "@/lib/data/skriv";
import { UDGAVETEKSTER, genindlaesApp } from "@/backend/auth";
import { erIndlaesningsfejl, markérForældet, useForældet } from "@/lib/genindlaes";
import { opdaterAlt } from "@/lib/data/opdatering";
import { kvitter } from "@/lib/kvittering";
import { useSidekontekst } from "@/lib/sidekontekst";
import { fokusTabt } from "@/lib/fokus";
import { OMRAADER, STANDARD_OMRAADE } from "@/sider/omraader";

/**
 * Arbejdsgangen i den rækkefølge, arbejdet har: et værk sættes op, et scenarie bestilles, resultatet læses. Områdelisten
 * (omraader.ts) har en anden rækkefølge og er ikke ændret. Resten er opslag, man slår op i undervejs.
 */
const ARBEJDSGANG: readonly string[] = ["konfiguration", "scenarier", "analyser"];
const OPSLAG_FOERST: readonly string[] = ["information", "dokumentation"];
const plads = (liste: readonly string[], id: string) => (liste.indexOf(id) < 0 ? liste.length : liste.indexOf(id));
const TRIN = ARBEJDSGANG.flatMap((id) => OMRAADER.filter((o) => o.id === id));
const OPSLAG = OMRAADER.filter((o) => !ARBEJDSGANG.includes(o.id)).sort((a, b) => plads(OPSLAG_FOERST, a.id) - plads(OPSLAG_FOERST, b.id));

const GENINDLAES_TEKST = "Appen har været åben længe, eller den er blevet opdateret, så en del af den kunne ikke hentes. " +
    "Genindlæs appen — dit arbejde i databasen er gemt.";

/**
 * Områdets del af appen kunne ikke hentes (lazy-chunk/CSS). Ikke en fejl i siden: vis "Genindlæs appen"
 * (src/lib/genindlaes.ts). "Prøv igen" hjælper ikke her — værtens session eller filnavnene er væk.
 */
function Indlaesningsfejl({ besked }: { besked: string }) {
    return (
        <article className="fjv-kort" data-layout="kort" role="alert" data-fejl="indlaesning">
            <h2 className="fjv-kort-titel">Appen skal genindlæses</h2>
            <p className="fjv-kort-budskab">{GENINDLAES_TEKST}</p>
            <div><button type="button" className="fjv-knap" onClick={genindlaesApp}>Genindlæs appen</button></div>
            <details className="fjv-fold" data-vaegt="let"><summary>Teknisk</summary><pre className="fjv-tilstand" data-tone="fejl">{besked}</pre></details>
        </article>
    );
}

/** En side der går ned, tager kun sit eget område med — toppen og de andre områder virker stadig. */
export function OmraadeFejl({ error, resetErrorBoundary }: FallbackProps) {
    const besked = error instanceof Error ? error.message : String(error);
    if (erIndlaesningsfejl(error)) {
        markérForældet();
        return <Indlaesningsfejl besked={besked} />;
    }
    return (
        <article className="fjv-kort" data-layout="kort" role="alert">
            <h2 className="fjv-kort-titel">Siden kunne ikke vises</h2>
            <p className="fjv-kort-budskab">Der opstod en fejl i dette område. De andre områder virker stadig.</p>
            <pre className="fjv-tilstand" data-tone="fejl">{besked}</pre>
            <div><button type="button" className="fjv-knap" data-variant="sekundaer" onClick={resetErrorBoundary}>Prøv igen</button></div>
        </article>
    );
}

function App() {
    const { session } = useAuth();
    const bruger = session?.user?.email ?? undefined;
    const { omraade, sti, gåTil } = useRute();
    const fundet = OMRAADER.find((o) => o.id === omraade);
    const valgt = fundet ?? OMRAADER.find((o) => o.id === STANDARD_OMRAADE)!;
    // Runde 15 (fund 3.6, den uafhængige test 18. november 2026): en adresse, der ikke findes (#/findes/ikke), faldt
    // stille tilbage til standardområdet. Nu siger skallen det. Den tomme adresse (#/) er forsiden og ingen fejl.
    const ukendtRute = omraade && !fundet ? `#/${[omraade, ...sti].join("/")}` : undefined;
    const [opdaterer, setOpdaterer] = useState(false);
    const [afstemFejl, setAfstemFejl] = useState<string | undefined>();
    const startet = useRef(false);
    const forældet = useForældet();
    // Runde 16 (UX-gennemgangen 3.3): "spring til indhold". Hash-ruterne gør et almindeligt #anker til en adresse, der
    // ikke findes, så linket flytter fokus til <main> og lader adressen være.
    const indhold = useRef<HTMLElement>(null);
    // Runde 17, review: `focus()` alene rullede <main> helt op bag den klæbende kontekstlinje (overskriften fra y = 71
    // til y = 24 ved 1440 px). Fokus flyttes derfor uden rul, og siden rulles for sig til indholdets begyndelse —
    // .fjv-indhold har scroll-margin-top = linjens højde, så begyndelsen lander under linjen.
    const springTilIndhold = (e: React.MouseEvent) => {
        e.preventDefault();
        indhold.current?.focus({ preventScroll: true });
        indhold.current?.scrollIntoView?.({ block: "start" });
    };
    // Kontekstlinjen: området kender skallen; underområde og titel melder siden selv (layoutets Side, lib/sidekontekst.ts).
    const kontekst = useSidekontekst();
    const aktiv = ukendtRute ? undefined : valgt.id;
    // Runde 18 (ultracode-reviewet): ved ruteskift forsvandt det link eller den knap, man brugte (fx "Oversigten" eller et
    // link i indholdet), og fokus faldt til <body>; fanens titel var "Fjernvarme Businesscase" på alle sider. Nu lander
    // fokus på <main> (uden rul), når det er tabt, og titlen siger side, område og app.
    // Et nyt område hentes dovent: mens det hentes, står den gamle side skjult (Suspense), og det link, man brugte, har
    // stadig fokus. Derfor venter skallen, til den nye side har meldt sig (kontekstens titel), før den afgør, om fokus er
    // tabt. Fokus i skinnen, eller på en kontrol i siden, der stadig findes (fx en sorteringsknap), røres ikke.
    const ruteNøgle = [omraade, ...sti].join("/");
    const venterFokus = useRef(false);
    const forrigeRute = useRef(ruteNøgle);
    useEffect(() => {
        if (forrigeRute.current !== ruteNøgle) { forrigeRute.current = ruteNøgle; venterFokus.current = true; }
        if (!venterFokus.current) return;
        if (fokusTabt()) { venterFokus.current = false; indhold.current?.focus({ preventScroll: true }); return; }
        if (!indhold.current?.contains(document.activeElement)) venterFokus.current = false;
    }, [ruteNøgle, kontekst?.titel]);
    useEffect(() => {
        const side = ukendtRute ? "Adressen findes ikke" : kontekst?.titel;
        const omr = ukendtRute ? undefined : valgt.navn;
        document.title = [...new Set([side, omr].filter((x): x is string => !!x)), "Fjernvarme Businesscase"].join(" – ");
    }, [ukendtRute, kontekst?.titel, valgt.navn]);
    const punkt = (o: (typeof OMRAADER)[number], nr?: number) => (
        <li key={o.id}>
            <a href={rutehref(o.id)} title={o.beskrivelse} aria-current={o.id === aktiv ? "page" : undefined}>
                {/* Trinnummeret er til øjet; linkets navn er områdets. */}
                {nr !== undefined && <><span className="fjv-skinne-nr" aria-hidden="true">{nr}</span>{" "}</>}{o.navn}
            </a>
        </li>
    );

    /** Sand, når afstemningen lykkedes; en fejl bliver i den faste linje under skinnen (kvitteringer er kun til succes). */
    const kørAfstem = useCallback(async (): Promise<boolean> => {
        try {
            await afstem();
            setAfstemFejl(undefined);
            return true;
        } catch (e) {
            setAfstemFejl(e instanceof Error ? e.message : String(e));
            return false;
        }
    }, []);

    useEffect(() => {
        if (startet.current) return;
        startet.current = true;
        void kørAfstem();
    }, [kørAfstem]);

    // Runde 19 (designplanen 3.5.5): knappen hed "Opdatér", som kunne læses som en opdatering af appen. Den henter data
    // igen og kvitterer, når afstemningen lykkedes.
    const opdater = async () => {
        setOpdaterer(true);
        const ok = await kørAfstem();
        opdaterAlt();
        setOpdaterer(false);
        if (ok) kvitter({ titel: "Kørsler afstemt", tekst: "Data hentes igen." });
    };

    return (
        <div className="fjv-app bg-background text-foreground">
            {/* Første fokusstop; skjult, til det får fokus (.fjv-spring). href er den adresse, man står på. */}
            <a className="fjv-spring" href={rutehref(omraade, ...sti) || "#/"} onClick={springTilIndhold}>Spring til indhold</a>
            <div className="grafisk-linje" />
            <header className="fjv-skinne">
                <div className="fjv-appnavn">
                    Fjernvarme Businesscase
                    <small>Driftsmodel for fjernvarmeværker</small>
                </div>
                <nav aria-label="Arbejdsgang">
                    <p className="fjv-skinne-gruppe" aria-hidden="true">Arbejdsgang</p>
                    <ol className="fjv-skinne-trin">{TRIN.map((o, i) => punkt(o, i + 1))}</ol>
                </nav>
                <nav aria-label="Opslag">
                    <p className="fjv-skinne-gruppe" aria-hidden="true">Opslag</p>
                    <ul className="fjv-skinne-opslag">{OPSLAG.map((o) => punkt(o))}</ul>
                </nav>
                <div className="fjv-skinne-fod">
                    <Knap variant="stille" onClick={opdater} disabled={opdaterer}
                        title={UDGAVETEKSTER.opdaterTitel}>
                        {opdaterer ? "Henter…" : "Hent data igen"}
                    </Knap>
                    <TemaVaelger />
                </div>
            </header>
            <div className="fjv-hoved">
                {!ukendtRute && (
                    <nav className="fjv-kontekst" aria-label="Hvor er du">
                        <ol>
                            <li><a href={rutehref(valgt.id)}>{valgt.navn}</a></li>
                            {kontekst?.omraade.split(" · ").slice(1).map((d) => <li key={d}>{d}</li>)}
                            {kontekst && <li aria-current="page">{kontekst.titel}</li>}
                        </ol>
                    </nav>
                )}
                {/* data-omraade: områdes-CSS afgrænses med [data-omraade="<id>"] — al CSS ligger i én fil (cssCodeSplit: false). */}
                <main className="fjv-indhold" data-omraade={aktiv} ref={indhold} tabIndex={-1}>
                    {forældet && (
                        <p className="fjv-tilstand" data-tone="fejl" role="status" data-fejl="indlaesning">
                            {GENINDLAES_TEKST}{" "}
                            <button type="button" className="fjv-knap" onClick={genindlaesApp}>Genindlæs appen</button>
                        </p>
                    )}
                    {afstemFejl && (
                        <p className="fjv-tilstand" data-tone="fejl" role="status">
                            {UDGAVETEKSTER.afstemFejl}: {afstemFejl}
                        </p>
                    )}
                    {ukendtRute ? (
                        // Runde 17 (I15): en adresse, der ikke findes, er sin egen tilstand med vejene videre. Før (runde 15) stod
                        // der en advarsel over Konfiguration, som blev vist i stedet — med fanen Konfiguration som den aktive.
                        <UkendtAdresse adresse={ukendtRute}>
                            <div><LinkKnap href={rutehref(valgt.id)} variant="primaer">Til {valgt.navn}</LinkKnap></div>
                            <ul className="fjv-ukendt-veje">
                                {[...TRIN, ...OPSLAG].map((o) => <li key={o.id}><a href={rutehref(o.id)}>{o.navn}</a><span> — {o.beskrivelse}</span></li>)}
                            </ul>
                        </UkendtAdresse>
                    ) : (
                        <ErrorBoundary FallbackComponent={OmraadeFejl} resetKeys={[valgt.id, sti.join("/")]}>
                            <Suspense fallback={<div className="fjv-skelet fjv-omraade-venter" style={{ height: 240 }} aria-busy="true" />}>
                                <valgt.Komponent sti={omraade === valgt.id ? sti : []} gåTil={gåTil} bruger={bruger} />
                            </Suspense>
                        </ErrorBoundary>
                    )}
                </main>
                {/* Brief 21 §8: fast kreditlinje på alle sider, uden for områdets fejlgrænse (data-layout="kreditlinje"). */}
                <Sidefod />
            </div>
            <Kvitteringer />
        </div>
    );
}

export default App;
