//-----------------------------------------------------------------------
// Scenarieoversigt (#/scenarier): pr. værk scenarierne med seneste kørsel,
// status, objektiv og om der findes en sammenlignelig reference — og et
// kø-panel: hvad regner nu, hvad venter (FIFO), egne bestillinger, grænserne.
//-----------------------------------------------------------------------

import { useEffect, useMemo, useRef } from "react";
import { formatDelta } from "@/ibcs";
import { DataTilstand, Gitter, Kort, Knap, Maerke, Side, StatusMaerke, Tabel, VisFlere } from "@/components/layout";
import { useKoersler, useKoerselStatus, useScenarier, useVaerker } from "@/lib/data/hooks";
import { STATUS_TEKST, erAktiv } from "@/lib/data/koersel-status";
import { tal, tidspunkt } from "@/lib/format";
import { huskAabnet, tagAabnet, useVistAntal } from "@/lib/vist-antal";
import { TKR, tkr } from "../analyser/ibcs-grafer";
import { periodeTekst } from "../analyser/fmt";
import { TidsgraenseMaerke } from "../analyser/dele";
import { GRAENSER, type KoerselStatus } from "../../../rayfin/data/fjv.constants";
import type { OmraadeProps } from "../typer";
import { useKortFrossenProfil } from "@/lib/data/frossen-profil";
import { findReference, køTid, oversigtsbudskab, tidspunktMs, type Reference, type ScenarieRække } from "./oversigt-logik";

/** Kolonnen Reference: én klar tekst pr. udfald (oversigt-logik.ts › Reference). */
/** Fodteksten under oversigtens tabel (en konstant, så den kan holdes op mod dommens regel i en test). */
export const OVERSIGT_FOD = "Reference: parrets reference, eller en anden kørsel, der kan sammenlignes direkte. Direkte sammenlignelig betyder samme værk, periode (time for time), opløsning, df-data, modelversion og gab, og samme varmelast og solprofil, medmindre scenariet selv har valgt en anden (differensmetoden). En kendt forskel i værksrevision bryder også; kendes revisionen ikke for begge, er det kun en note. Kendes et af de nødvendige felter ikke for begge kørsler, kan det ikke afgøres (neutralt mærke). Dommen læses af kørslernes frosne input. ΔRef = scenarie − reference i t.kr., kun for et direkte sammenligneligt par og kun for scenariets seneste kørsel; hvert par har sin egen periode.";

/** Køens grænser: i Kø-kortets fod, eller i Scenarier-kortets fod, når køen er tom og kortet ikke vises. */
const GRAENSE_TEKST = `Grænser: højst ${GRAENSER.ventendePrBruger} ventende kørsler pr. bruger · én kørsel ad gangen · periode ≤ ${GRAENSER.maksPeriodeDoegn} døgn · tidsgrænse ≤ ${GRAENSER.maksTidsgraenseS.toLocaleString("da-DK")} s.`;

export function ReferenceCelle({ r }: { r: Reference | undefined }) {
    if (!r) return <span className="fs-lille">ikke kørt endnu</span>;
    switch (r.art) {
        case "par":
            // Tre udfald (gennemgangens fund 4): grønt kun for et direkte sammenligneligt par; en kendt afvigelse er en
            // advarsel; et ukendt grundlag er ingen af delene. Mærkerne ombrydes (del E, B1): dommen er en hel sætning, og
            // på én linje gjorde den tabellen bredere end sin ramme — også i den stablede række på telefon.
            // Slutgennemgangen: et direkte sammenligneligt par er referencens navn som almindelig tekst; kun afvigelserne har
            // et mærke. Før var navnet en grøn pille, der brød over fire linjer i fem af seks rækker.
            return r.direkte ? <span className="fs-refnavn">{r.navn}</span>
                : r.dom === "ukendt" ? <Maerke bryd>{`${r.navn} (kan ikke afgøres: ${r.ukendt.join(", ")} kendes ikke for begge)`}</Maerke>
                    : <Maerke bryd tone="advarsel">{`${r.navn} (${r.afviger.join(", ")} afviger)`}</Maerke>;
        case "par_ikke_koert":
            return <span className="fs-lille">{`referencen «${r.navn}» er ikke kørt`}</span>;
        case "seneste_ikke_faerdig":
            return <span className="fs-lille" title="ΔRef vises kun for scenariets seneste kørsel, og kun når den er færdig">{`${r.navn}: seneste kørsel er ikke færdig (${(STATUS_TEKST[r.status as KoerselStatus] ?? r.status).toLowerCase()})`}</span>;
        case "er_reference":
            return <span className="fs-lille">{`reference for ${r.antal} scenarie${r.antal === 1 ? "" : "r"}`}</span>;
        case "sammenlignelig":
            return <span className="fs-lille" title="Ikke oprettet som par, men samme værk, periode, opløsning, df-data, model og gab">kan sammenlignes med {r.navn}</span>;
        case "ingen":
            return <span className="fs-lille" title="Ingen anden aktiv kørsel på værket har samme periode, opløsning, df-data, model og gab">ingen sammenlignelig kørsel</span>;
    }
}

/** Så mange scenarier tegnes ad gangen (som kørselslisten). */
const VIS_TRIN = 50;

export default function Oversigt({ gåTil, bruger }: OmraadeProps) {
    // Antallet huskes uden for komponenten (del E, P3.2): efter Tilbage fra række 51 skal række 51 stadig stå der.
    const [vist, setVist] = useVistAntal("scenarier", VIS_TRIN);
    const liste = useRef<HTMLDivElement>(null);
    const scenarier = useScenarier();
    const vaerker = useVaerker(true);
    const koersler = useKoersler();
    const levende = useKoerselStatus(koersler.data);

    // Fund D: dommen læses af kørslernes KORTE frosne profil (egne rækker + værkets tidsblok) — for de færdige
    // kørsler; kun de kan være den ene side af et par.
    const faerdigeIds = useMemo(() => koersler.data?.filter((k) => k.status === "faerdig").map((k) => k.id), [koersler.data]);
    const frosset = useKortFrossenProfil(faerdigeIds);

    const rækker = useMemo<ScenarieRække[] | undefined>(() => {
        if (!scenarier.data || !vaerker.data || !koersler.data || !frosset.data) return undefined;
        const navn = new Map(vaerker.data.map((v) => [v.id, v.navn]));
        return scenarier.data
            .map((s) => ({
                s,
                vaerk: navn.get(s.vaerk_id) ?? "Ukendt værk",
                seneste: levende.find((k) => k.scenarie_id === s.id),
                reference: findReference(s, scenarier.data!, levende, frosset.data),
            }))
            // Nyeste først på TIDSPUNKTET (del G, trin 10; fund 13). Før: String(oprettet), men datalaget leverer en Date, og
            // "Thu Nov 26 …" kom efter "Tue Nov 24 …" — ugedagens navn afgjorde rækkefølgen.
            .sort((a, b) => a.vaerk.localeCompare(b.vaerk, "da") || tidspunktMs(b.s.oprettet) - tidspunktMs(a.s.oprettet));
    }, [scenarier.data, vaerker.data, koersler.data, levende, frosset.data]);

    // Efter Tilbage fra et scenarie: fokus på rækken, man kom fra, og rækken frem i vinduet (del F, Codex P3.3). Det sker
    // én gang, når rækkerne er tegnet — browserens egen rulning kom før dataene og ramte 9.490 px ved siden af.
    useEffect(() => {
        if (!rækker) return;
        const id = tagAabnet("scenarier");
        const tr = id ? liste.current?.querySelector<HTMLElement>(`tbody tr[data-noegle="${id}"]`) : null;
        if (!tr) return;
        tr.focus({ preventScroll: true });
        tr.scrollIntoView?.({ block: "center" });
    }, [rækker]);

    const aktive = useMemo(() => levende.filter((k) => erAktiv(k.status)), [levende]);
    // ΔRef (driftsomkostning) som almindeligt tal med fortegn i brødtekstens farve: listen er en indgang, ikke en analyse,
    // så den har intet farvevalg og ingen cellefarver (brief 41, tillæg 2). Farvevalget gælder analysesiderne.
    const delta = (x: ScenarieRække) => (x.reference?.art === "par" && x.reference.delta !== undefined ? x.reference.delta : null);
    const visKoe = aktive.length > 0;
    const regner = aktive.filter((k) => k.status !== "koe");
    // FIFO efter server-tid `modtaget` (KONTRAKT §6c); klientens `bestilt` kun indtil feltet findes.
    const venter = aktive.filter((k) => k.status === "koe").sort((a, b) => køTid(a) - køTid(b));
    const egne = aktive.filter((k) => k.bestilt_af === bruger);
    const egneVenter = egne.filter((k) => k.status === "koe").length;
    const scenarieNavn = (id: string) => scenarier.data?.find((s) => s.id === id)?.navn ?? "Scenarie";
    const samlet = { data: rækker, fejl: scenarier.fejl ?? vaerker.fejl ?? koersler.fejl ?? frosset.fejl, indlæser: false, genindlæs: () => {} };

    return (
        <Side omraade="Scenarier" titel="Scenarier og kørsler"
            budskab={<span className="fjv-budskab-plads">{rækker ? oversigtsbudskab(rækker, aktive) : samlet.fejl ? "Scenarierne kunne ikke hentes." : "Henter scenarierne …"}</span>}
            handlinger={<>
                <Knap onClick={() => gåTil("scenarier/nyt")}>Nyt scenarie fra et spørgsmål</Knap>
                <Knap variant="sekundaer" onClick={() => gåTil("scenarier/arkiv")} title="Eksportér scenarier og kørsler til Excel, og importér dem igen">Backup og flytning</Knap>
            </>}>
            {/* Slutgennemgangen: Kø-kortet står kun, når noget regner eller venter. Tomt fyldte det en tredjedel af bredden med
                én sætning, som sidens budskab allerede sagde, og gjorde scenarietabellen så smal, at navnene brød over tre linjer.
                Grænserne står så i Scenarier-kortets fod. */}
            <Gitter form={visKoe ? "8-4" : "12"}>
                <Kort titel="Scenarier" afgraensning="pr. værk, nyeste først"
                    budskab={rækker ? (rækker.length ? `${rækker.filter((r) => r.seneste).length} af ${rækker.length} er kørt; vælg et for at redigere, køre og sammenligne.` : "Stil et spørgsmål for at få et reference/scenarie-par.") : samlet.fejl ? undefined : "Henter scenarierne; vælg et for at redigere, køre og sammenligne."}
                    // Uden scenarier er der ingen kolonne Reference at forklare (runde 19, designplanen afsnit 4).
                    fod={rækker?.length || !visKoe ? <>{rækker?.length ? OVERSIGT_FOD : null}{rækker?.length && !visKoe ? " " : null}{!visKoe && GRAENSE_TEKST}</> : undefined}>
                    {/* På telefon er listen linjer på ca. 50 px: skelettet er højere der (scenarier.css), så Kø-kortet ikke ryger ud. */}
                    <div className="fs-scenarieliste">
                    <DataTilstand h={samlet} højde={260}>
                        {(r) => (<div ref={liste}>
                            {/* De første VIS_TRIN scenarier (break-ui: 164 scenarier gav 47.684 px på telefon, hvor hver række er et kort). */}
                            <Tabel stablet rækker={r.slice(0, vist)} nøgle={(x) => x.s.id} onVælg={(x) => { huskAabnet("scenarier", x.s.id); gåTil(`scenarier/${x.s.id}`); }}
                                tom="Ingen scenarier endnu."
                                kolonner={[
                                    { navn: "Værk", vis: (x) => x.vaerk },
                                    // Fund 3.3 (den uafhængige test 18. november 2026): parflowet giver alle par af samme spørgsmål samme
                                    // navn ("Hvad er tanken værd? · reference"); perioden ved navnet skelner dem.
                                    { navn: "Scenarie", vis: (x) => <div>{x.s.navn}<div className="fs-lille">{periodeTekst(x.s.periode_start, x.s.periode_slut)}</div></div> },
                                    { navn: "Seneste kørsel", vis: (x) => (x.seneste ? <><StatusMaerke status={x.seneste.status} /> <TidsgraenseMaerke k={x.seneste} /></> : <span className="fs-lille">ikke kørt</span>) },
                                    { navn: "Driftsomkostning (t.kr.)", tal: true, vis: (x) => <span style={{ whiteSpace: "nowrap" }} title={x.seneste?.objektiv_dkk != null ? `${tal(x.seneste.objektiv_dkk)} kr.` : undefined}>{tkr(x.seneste?.objektiv_dkk)}</span> },
                                    { navn: "ΔRef (t.kr.)", tal: true, vis: (x) => { const d = delta(x); return d !== null ? formatDelta(d, TKR) : "–"; } },
                                    { navn: "Reference", vis: (x) => <ReferenceCelle r={x.reference} /> },
                                ]} />
                            <VisFlere vist={Math.min(vist, r.length)} iAlt={r.length} navn="scenarier" trin={VIS_TRIN}
                                onFlere={() => setVist(vist + VIS_TRIN)} onAlle={() => setVist(Number.MAX_SAFE_INTEGER)}
                                fokusNy={(nr) => liste.current?.querySelectorAll<HTMLElement>("tbody tr")[nr]?.focus()} />
                        </div>)}
                    </DataTilstand>
                    </div>
                </Kort>
                {visKoe && <Kort titel="Kø" afgraensning="én kørsel ad gangen, først modtaget først"
                    budskab={koersler.data ? (aktive.length === 0 ? "Ingen kørsler regner eller venter." : `${regner.length} regner nu, ${venter.length} venter; du har ${egne.length} i gang.`) : koersler.fejl ? undefined : "Henter …"}
                    fod={`${GRAENSE_TEKST} Status opdateres hvert 20. sekund, mens noget er i gang.`}>
                    {/* Runde 20 (CLS): et lavt skelet. Køen er som regel tom, og et skelet på 120 px trak foden 120 px op. */}
                    <DataTilstand h={koersler} højde={40}>
                        {/* En tom kø har intet at liste (runde 19, designplanen punkt 18): budskabet "Ingen kørsler regner eller
                            venter." siger det allerede, og tre tomme afsnit gentog det. */}
                        {() => (aktive.length === 0 ? null : (
                            <div className="fs-blok">
                                <span className="fs-overskrift">Regner nu</span>
                                {regner.length === 0 ? <p className="fs-lille">Intet.</p> : regner.map((k) => (
                                    <div key={k.id} className="fs-raekke">
                                        <StatusMaerke status={k.status} />
                                        <a className="fjv-lnk" href={`#/scenarier/${k.scenarie_id}`}>{scenarieNavn(k.scenarie_id)}</a>
                                        <span className="fs-lille">{k.fase ?? ""}</span>
                                    </div>
                                ))}
                                <hr className="fs-skillelinje" />
                                <span className="fs-overskrift">Venter ({venter.length})</span>
                                {venter.length === 0 ? <p className="fs-lille">Ingen i kø.</p> : (
                                    <ol className="fs-fund">
                                        {venter.map((k, i) => (
                                            <li key={k.id}>
                                                {i + 1}. <a className="fjv-lnk" href={`#/scenarier/${k.scenarie_id}`}>{scenarieNavn(k.scenarie_id)}</a>
                                                {" "}<span className="fs-lille">· {k.bestilt_af === bruger ? "din" : k.bestilt_af} · {tidspunkt(k.bestilt)}</span>
                                            </li>
                                        ))}
                                    </ol>
                                )}
                                <hr className="fs-skillelinje" />
                                <span className="fs-overskrift">Dine bestillinger</span>
                                <p className="fs-tekst">
                                    {egne.length === 0 ? "Du har ingen kørsler i gang."
                                        : `${egne.length} i gang, heraf ${egneVenter} i kø (højst ${GRAENSER.ventendePrBruger}).`}
                                    {egneVenter >= GRAENSER.ventendePrBruger - 1 && " Et nyt par fylder to pladser. Vent, til en af dine er startet."}
                                </p>
                            </div>
                        ))}
                    </DataTilstand>
                </Kort>}
            </Gitter>
        </Side>
    );
}
