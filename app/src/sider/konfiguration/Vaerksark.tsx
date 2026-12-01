//-----------------------------------------------------------------------
// Upload af et udfyldt værksark (modelrepoets vaerksdata_skabelon.xlsx, i repoets rod)
// — KONTRAKT §6d. Filen gemmes, og notebooken fjv_importer_vaerksark kører
// modelrepoets scripts/vaerksark_til_yaml.py uændret: et nyt værk (kilde
// "Appen") og, hvis arket har timedata, en tidsserie. Status vises her;
// importen kører i Fabric og tager typisk et par minutter.
//
// Runde 12: et ark, appen har eksporteret (skjult ark `_app`), genkendes.
// Findes værket, vises forskellen mod en ny eksport af værkets revision FØR
// bekræftelse, og arket gemmes som revision N+1 af samme værk. Er værket
// ændret siden eksporten, afvises arket (eksportér igen) — ingen tavs
// overskrivning. Uden markering, eller findes værket ikke: et nyt værk.
//
// Codex K11 F3: filvalg, bytes og analyse er ÉN tilstand med et valg-id.
// Et analysesvar for et tidligere valg ignoreres, send bruger netop de
// analyserede bytes, og bindingen (værk + revision) kontrolleres igen ved
// send. Ændres værkslisten (en revision), er analysen forældet: send er
// spærret, til arket er læst igen.
//
// Runde 14: et eksporteret ark bærer også appens egne faner (Start og
// drift, Balancemarked, Øvrige felter). Importen lægger dem oven på
// modelscriptets læsning — også ved upload som nyt værk — og afviser et
// ark med rækker, scriptet ville springe over uden besked. Et ark i det
// gamle format (før fanerne) afvises klart, når værket findes.
//
// Runde 14, rettelser (brugertesten F3): et ark med en markering kan i
// stedet uploades som et NYT værk ("Opret som nyt værk i stedet"); kortet
// siger, hvilket værk arket hører til, og hvilken kode det nye værk får —
// findes koden, skal værket have et nyt navn i Priser først. Kortet
// tilbyder den tomme skabelon med appens faner.
//-----------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { DataTilstand, Knap, Kort, Maerke } from "@/components/layout";
import { tidspunkt } from "@/lib/format";
import { opdaterAlt } from "@/lib/data/opdatering";
import { useFaneSynlig } from "@/lib/data/hooks";
import { POLL_MS } from "@/lib/data/koersel-status";
import { kvitter } from "@/lib/kvittering";
import { rutehref } from "@/lib/rute";
import { uploadVaerksark, useVaerksarkimporter, type VaerksarkimportRække } from "./tidsserie-kilde";
import { importKvittering, vaerksarkBudskab } from "./tidsserie-budskaber";
import { tagUploadFokus } from "./uploadFokus";
import { IMPORT_STATUS, tilBase64, vaerksarkFejl } from "./tidsserie-logik";
import { dk, dkFri } from "./vis";
import type { Uploadanalyse } from "./eksport/analyse";
import { TomSkabelonKnap } from "./eksport/TomSkabelon";
import type { Ændring } from "./eksport/genkend";

type Vaerkrad = { id: string; kode: string; navn: string; revision: number };

/** Arbejderens regler for en værkskode (fabric/fjv/vaerksark.py › _KODE, RESERVEREDE_KODER). */
const GYLDIG_KODE = /^[a-z0-9_]{1,60}$/;
const RESERVEREDE_KODER = new Set(["nyt"]);

/** Ét filvalg: filen, dens bytes og analysen af netop de bytes mod netop den værksliste (`nøgle`). */
interface Valg { id: number; fil: File; nøgle: string; bytes?: Uint8Array; analyse?: Uploadanalyse; fejl?: string; /** Upload som nyt værk, selv om arket har en markering. */ somNyt?: boolean }

/** Værkslistens identitet for analysen: id og revision. */
const nøgleFor = (v: readonly Vaerkrad[]) => v.map((x) => `${x.id.toLowerCase()}:${x.revision}`).sort().join("|");

/** Analysen af arket — lazy-loadet (xlsx-læseren og eksporten hentes først, når et ark vælges). */
async function analyser(bytes: Uint8Array, vaerker: readonly Vaerkrad[]): Promise<Uploadanalyse> {
    const { analyserUpload } = await import("./eksport/analyse");
    return analyserUpload(bytes, vaerker);
}

const erIgang = (s: string) => s === "koe" || s === "koerer";

/**
 * Runde 20 (designplanen 3.5.3): importen kører et par minutter i Fabric, og kortet stod på "Importerer", til man selv
 * trykkede Opdatér status. Listen hentes nu igen, mens en import er i gang: højst hvert 20. sekund (POLL_MS) og kun
 * mens fanen er synlig, som kørslernes status. Når en import går fra i gang til færdig, hentes alt igen, så værket og
 * linket til det står i listen, og der kvitteres med vejen til værkets revisionslog. En fejl kvitteres ikke; den står
 * i budskabet og i loggen.
 */
function useImportOpfoelgning(importer: { data?: readonly VaerksarkimportRække[]; genindlæs: () => void }, vaerker: readonly Vaerkrad[]): boolean {
    const synlig = useFaneSynlig();
    const sidst = useRef<number | null>(null);
    // Samme fire som kortets liste og knappen Opdatér status. Et fejlet opslag giver ingen data (useHent); så gælder
    // det sidste gode svar, ellers stoppede et kort netværksudfald opfølgningen for resten af importen.
    const nu = importer.data?.slice(0, 4).some((i) => erIgang(i.status));
    const [sidstIGang, setSidstIGang] = useState(false);
    if (nu !== undefined && nu !== sidstIGang) setSidstIGang(nu);
    const iGang = nu ?? sidstIGang;
    const { genindlæs } = importer;
    useEffect(() => {
        if (!synlig || !iGang) return;
        const hent = () => {
            if (document.visibilityState !== "visible") return;
            sidst.current = Date.now();
            genindlæs();
        };
        // Listen er netop læst første gang; bliver fanen synlig igen efter mere end POLL_MS, spørges der med det samme.
        if (sidst.current === null) sidst.current = Date.now();
        else if (Date.now() - sidst.current >= POLL_MS) hent();
        const tik = window.setInterval(hent, POLL_MS);
        return () => window.clearInterval(tik);
    }, [synlig, iGang, genindlæs]);

    // Status pr. import ved sidste svar. Kvitteres gør en import, der var i gang ved sidste svar, eller som er kommet til
    // siden (lokalt kan en import nå at blive færdig før første opslag). Det, der var færdigt ved første visning, kvitteres ikke.
    const forrige = useRef<Map<string, string> | null>(null);
    const venter = useRef(new Set<string>());
    useEffect(() => {
        if (!importer.data) return;
        const før = forrige.current;
        forrige.current = new Map(importer.data.map((i) => [i.id, i.status]));
        if (!før) return;
        let nyFærdig = false;
        for (const i of importer.data) {
            const s = før.get(i.id);
            if ((s === undefined || erIgang(s)) && i.status === "faerdig") { venter.current.add(i.id); nyFærdig = true; }
        }
        if (nyFærdig) opdaterAlt();
    }, [importer.data]);
    // Et nyt værk står først i værkslisten, når den er hentet igen; kvitteringen venter på det.
    useEffect(() => {
        for (const id of [...venter.current]) {
            const i = importer.data?.find((x) => x.id === id);
            const k = i && importKvittering(i, vaerker);
            if (!k) continue;
            venter.current.delete(id);
            kvitter({ titel: k.titel, tekst: k.tekst, handling: k.vej && { navn: k.vej.navn, klik: () => { window.location.hash = k.vej!.href; } } });
        }
    }, [importer.data, vaerker]);
    return iGang;
}

export function VaerksarkKort({ vaerker, bruger }: { vaerker: readonly Vaerkrad[]; bruger: string | undefined }) {
    const importer = useVaerksarkimporter();
    const iGang = useImportOpfoelgning(importer, vaerker);
    const filvalg = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (!tagUploadFokus()) return;
        const i = filvalg.current;
        if (!i) return;
        i.closest(".kf-slip")?.scrollIntoView({ block: "center" });
        // focusVisible: fokusringen vises, selv om man kom hertil med musen; ellers ses det ikke, hvor man er landet.
        i.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
    }, []);
    const [valg, setValg] = useState<Valg>();
    const næsteId = useRef(0);
    const [timeslut, setTimeslut] = useState(false);
    const [sender, setSender] = useState(false);
    const [svar, setSvar] = useState<{ ok: boolean; tekst: string }>();
    const fil = valg?.fil;
    const analyse = valg?.analyse;
    const analyseFejl = valg?.fejl;
    const filFejl = fil ? vaerksarkFejl(fil) : null;
    const forældet = !!valg && valg.nøgle !== nøgleFor(vaerker);
    const læser = !!fil && !filFejl && !analyse && !analyseFejl;
    const markeret = !!analyse && analyse.art !== "nyt" && analyse.art !== "afvist";
    // Et ark fra appen er stemplet med timens start i UTC: timeslut-valget vises ikke og sendes aldrig (Codex' andet review).
    const fraAppen = !!analyse?.fraAppen;
    const somNyt = markeret && !!valg?.somNyt;
    const revision = !somNyt && analyse?.art === "revision" ? analyse : undefined;
    // Et nyt værk får koden af 'værkets navn' i Priser; findes den, skal værket have et nyt navn først. Runde 17, del I (I7;
    // ekstra test N1): er arket eksporteret fra et værk, der ikke findes her, får det nye værk arkets EGEN kode, når den er
    // ledig — ellers kunne arkivets kørsler ikke flyttes med (de matcher på koden). Er den optaget, navnets kode som før.
    const markeret_ = analyse?.art === "nyt" ? analyse.markeretKode : undefined;
    const egenOptaget = !!markeret_ && vaerker.some((x) => x.kode === markeret_);
    const egenKode = markeret_ && GYLDIG_KODE.test(markeret_) && !RESERVEREDE_KODER.has(markeret_) && !egenOptaget ? markeret_ : undefined;
    const nyKode = egenKode ?? analyse?.arkKode;
    const kodeFindes = !!analyse && (somNyt || analyse.art === "nyt") && !!nyKode && vaerker.some((x) => x.kode === nyKode);
    const blokeret = kodeFindes || analyse?.art === "afvist" || (!somNyt && (analyse?.art === "konflikt" || analyse?.art === "anden_eksport" || analyse?.art === "ingen_aendringer"));
    const kan = !!valg?.bytes && !filFejl && !!analyse && !blokeret && !forældet && !!bruger && !sender;
    const seneste = (importer.data ?? []).slice(0, 4);
    const aktive = seneste.filter((i) => i.status === "koe" || i.status === "koerer").length;

    /** Opdatér kun, hvis valget stadig er det aktuelle — et forældet svar ignoreres. */
    const forValg = (id: number, ændring: Partial<Valg>) => setValg((v) => (v?.id === id ? { ...v, ...ændring } : v));

    const analysér = async (id: number, bytes: Uint8Array, liste: readonly Vaerkrad[]) => {
        try {
            const a = await analyser(bytes, liste);
            forValg(id, { analyse: a });
        } catch (e) {
            forValg(id, { fejl: e instanceof Error ? e.message : String(e) });
        }
    };

    const vælg = async (f: File | undefined) => {
        const id = ++næsteId.current;
        setSvar(undefined);
        setTimeslut(false);                            // valget hører til det forrige ark, ikke til dette
        if (!f) { setValg(undefined); return; }
        const liste = vaerker;
        setValg({ id, fil: f, nøgle: nøgleFor(liste) });
        if (vaerksarkFejl(f)) return;
        let bytes: Uint8Array;
        try { bytes = new Uint8Array(await f.arrayBuffer()); } catch (e) { forValg(id, { fejl: e instanceof Error ? e.message : String(e) }); return; }
        forValg(id, { bytes });
        await analysér(id, bytes, liste);
    };

    /** Samme fil, ny analyse mod den aktuelle værksliste (efter en ændret revision). */
    const læsIgen = () => {
        if (!valg?.bytes) return;
        const id = ++næsteId.current;
        setSvar(undefined);
        setValg({ id, fil: valg.fil, bytes: valg.bytes, nøgle: nøgleFor(vaerker) });
        void analysér(id, valg.bytes, vaerker);
    };

    const send = async () => {
        const v = valg;
        if (!v?.bytes || !v.analyse || forældet) return;
        const a = v.analyse;
        // Bindingen kontrolleres ved send: analysen hører til netop disse bytes (samme valg), og værket har stadig
        // den revision, analysen så. Serveren kontrollerer den igen i importens transaktion (K11 F4).
        if (a.art === "revision" && !v.somNyt) {
            const nu = vaerker.find((x) => x.id.toLowerCase() === a.vaerk.id.toLowerCase());
            if (!nu || nu.revision !== a.vaerk.revision) {
                setSvar({ ok: false, tekst: `${a.vaerk.navn} er ændret, siden arket blev læst. Læs arket igen.` });
                return;
            }
        }
        setSender(true); setSvar(undefined);
        try {
            const b64 = tilBase64(v.bytes);
            // En revision sammenlignes med en eksport, der er stemplet med timens START i UTC — derfor intet --timeslut.
            const s = a.art === "revision" && !v.somNyt
                ? await uploadVaerksark(v.fil.name, b64, false, bruger, { vaerkId: a.vaerk.id, revision: a.vaerk.revision, basisBase64: tilBase64(a.basis) })
                : egenKode && !v.somNyt
                    ? await uploadVaerksark(v.fil.name, b64, timeslut && !a.fraAppen, bruger, undefined, { kode: egenKode })
                    : await uploadVaerksark(v.fil.name, b64, timeslut && !a.fraAppen, bruger);
            setSvar({ ok: s.ok, tekst: s.svar });
            if (s.ok) { importer.genindlæs(); opdaterAlt(); }
        } catch (e) {
            setSvar({ ok: false, tekst: e instanceof Error ? e.message : String(e) });
        } finally { setSender(false); }
    };

    const budskab = importer.data === undefined ? undefined
        : seneste.length === 0 ? "Har værket udfyldt værksarket, oprettes værket direkte fra det. Et ark, appen har eksporteret, gemmes som en ny revision af værket."
            : vaerksarkBudskab(seneste[0], vaerker);

    return (
        <Kort titel="Upload værksark" afgraensning="nyt værk eller ny revision" budskab={budskab}
            fod={<>Skabelonen er modelrepoets <span className="fjv-mono">vaerksdata_skabelon.xlsx</span> (i repoets rod). Importen kører modelrepoets <span className="fjv-mono">scripts/vaerksark_til_yaml.py</span> uændret og opretter et nyt værk (kilde Appen) — og en tidsserie, hvis arket har timedata. Et ark, appen har eksporteret (<em>værk › Åbn værksark</em>), har også appens egne faner <em>Start og drift</em>, <em>Balancemarked</em> og <em>Øvrige felter</em>: modelscriptet læser dem ikke, men appen lægger deres værdier oven på scriptets læsning (<strong>egen antagelse</strong> — importens log og værkets revision 2 viser, hvad der kom derfra). Findes værket, gemmes arket som en ny revision: kun det, du har ændret i arket, ændres. En række med navn, men uden type eller volumen, afviser importen med rækkenummer — modelscriptet ville springe den over uden besked.</>}>
            <div className="kf-formular">
                <label className="kf-slip">
                    <span>{fil ? <><strong>{fil.name}</strong> · {dkFri(fil.size / 1024, 0)} kB</> : "Udfyldt værksark (.xlsx)"}</span>
                    <span className="fjv-knap" data-variant="sekundaer">{fil ? "Vælg et andet ark" : "Vælg værksark"}</span>
                    <input ref={filvalg} className="kf-skjult" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" aria-label="Vælg værksark"
                        onChange={(e) => { void vælg(e.target.files?.[0]); }} />
                </label>
                {filFejl && <span className="kf-felt-fejl">{filFejl}</span>}
                {læser && <p className="kf-kilde" role="status">Læser arket …</p>}
                {analyseFejl && <p className="kf-svar" data-tone="fejl" role="alert">Arket kunne ikke læses: {analyseFejl}</p>}
                {analyse && !somNyt && <Analyse a={analyse} kode={{ egen: egenKode, optaget: egenOptaget ? markeret_ : undefined, navn: analyse.arkKode }} />}
                {analyse && markeret && "vaerk" in analyse && (
                    <label className="kf-kontakt" data-tilstand="som_nyt">
                        <input type="checkbox" checked={somNyt} onChange={(e) => setValg((x) => (x ? { ...x, somNyt: e.target.checked } : x))} />
                        Opret som nyt værk i stedet — arket hører til {analyse.vaerk.navn} (kode {analyse.vaerk.kode}), som ikke røres
                    </label>
                )}
                {analyse && somNyt && !kodeFindes && (
                    <p className="kf-svar" role="status" data-tilstand="nyt_fra_markeret"><Maerke>nyt værk</Maerke> Arket uploades som et nyt værk{analyse.arkKode ? <> med koden <strong>{analyse.arkKode}</strong> (af værkets navn i Priser)</> : null}. Appens faner kommer med.</p>
                )}
                {kodeFindes && (
                    <p className="kf-svar" data-tone="fejl" role="alert" data-tilstand="kode_findes">
                        Et værk med koden <strong>{nyKode}</strong> findes allerede. Skriv et nyt navn i Priser (værkets navn), gem arket, og vælg det igen.
                    </p>
                )}
                {analyse && forældet && (
                    <p className="kf-svar" data-tone="fejl" role="alert" data-tilstand="forældet">
                        Et værk er ændret, siden arket blev læst — analysen gælder ikke længere. <Knap variant="sekundaer" onClick={læsIgen}>Læs arket igen</Knap>
                    </p>
                )}
                {!revision && !blokeret && !markeret && !fraAppen && (
                    <label className="kf-kontakt"><input type="checkbox" checked={timeslut} onChange={(e) => setTimeslut(e.target.checked)} />Tidsstemplerne i arkets timedata er timens slut</label>
                )}
                <div className="kf-handlinger">
                    {!blokeret && (
                        <Knap onClick={send} disabled={!kan}>
                            {sender ? "Sender…" : revision ? `Gem som revision ${revision.vaerk.revision + 1} af ${revision.vaerk.navn}` : "Upload og importér"}
                        </Knap>
                    )}
                    {(aktive > 0 || (!importer.data && iGang)) && <Knap variant="sekundaer" onClick={importer.genindlæs}>Opdatér status</Knap>}
                    <TomSkabelonKnap />
                    {!bruger && <span className="kf-kilde">Kræver en indlogget bruger.</span>}
                </div>
                {svar && <p className="kf-svar" data-tone={svar.ok ? "ok" : "fejl"} role="status">{svar.tekst}</p>}
            </div>
            <DataTilstand h={importer} højde={60}>
                {() => seneste.length === 0 ? null : (
                    <ul className="kf-fund" aria-label="Seneste importer">
                        {seneste.map((i) => <ImportLinje key={i.id} i={i} vaerker={vaerker} />)}
                    </ul>
                )}
            </DataTilstand>
        </Kort>
    );
}

/** Det, analysen fandt — før noget sendes. */
function Analyse({ a, kode }: { a: Uploadanalyse; kode?: { egen?: string; optaget?: string; navn?: string } }) {
    if (a.art === "afvist") {
        return (
            <p className="kf-svar" data-tone="fejl" role="alert" data-tilstand="afvist">
                Appens faner i arket kan ikke bruges: {a.grund} Intet bliver gemt.
            </p>
        );
    }
    if (a.art === "nyt") {
        if (!a.grund) return null;
        return (
            <p className="kf-svar" role="status" data-tilstand="nyt"><Maerke>nyt værk</Maerke> {a.grund}{" "}
                {/* Runde 17, del J, J8 (Codex 5, P3.3): samme forbehold som arkivsiden — koden alene flytter ingen kørsler. */}
                {kode?.egen ? <>Det får koden <strong>{kode.egen}</strong> (arkets egen kode). Kørsler fra en backup kan kun importeres til værket, hvis det her får præcis de samme parametre, som de blev regnet med — det giver et uploadet værksark ikke altid; forhåndsvisningen ved importen viser, hvad der ikke kan komme med.</>
                    : kode?.optaget ? <>Arkets egen kode {kode.optaget} er optaget her, så det får koden <strong>{kode.navn}</strong> (af værkets navn i Priser).</>
                        : null}
            </p>
        );
    }
    const eksport = <a href={rutehref("konfiguration", a.vaerk.kode, "eksport")}>Eksportér {a.vaerk.navn} igen</a>;
    if (a.art === "konflikt") {
        return (
            <p className="kf-svar" data-tone="fejl" role="alert" data-tilstand="konflikt">
                Arket er eksporteret fra {a.vaerk.navn} revision {a.arkRevision}, men værket er siden ændret (nu revision {a.vaerk.revision}). Intet bliver gemt — en upload ville skrive hen over de nyere ændringer. {eksport}, og læg dine ændringer ind i det nye ark.
            </p>
        );
    }
    if (a.art === "anden_eksport" && a.ældre) {
        return (
            <p className="kf-svar" data-tone="fejl" role="alert" data-tilstand="aeldre_format">
                Arket er eksporteret af en ældre udgave af appen — før appens egne faner (Start og drift, Balancemarked og Øvrige felter) kom med i arket. Det kan ikke gemmes som en revision af {a.vaerk.navn}, fordi appen ikke kan se, hvad du har ændret i forhold til en ny eksport. Intet bliver gemt. {eksport}, og læg dine ændringer ind i det nye ark.
            </p>
        );
    }
    if (a.art === "anden_eksport") {
        return (
            <p className="kf-svar" data-tone="fejl" role="alert" data-tilstand="anden_eksport">
                Arket passer ikke med en ny eksport af {a.vaerk.navn} revision {a.vaerk.revision} (lavet af en anden udgave af appen, eller værkets tidsserier er skiftet siden). Intet bliver gemt. {eksport}, og læg dine ændringer ind i det nye ark.
            </p>
        );
    }
    if (a.art === "ingen_aendringer" && a.ikkeGemt?.length) {
        return (
            <div className="kf-diff" data-tilstand="ingen_aendringer">
                <p className="kf-svar" data-tone="fejl" role="alert">
                    Arket ændrer kun felter, der ikke gemmes ved genupload. Intet bliver gemt — {a.vaerk.navn} forbliver revision {a.vaerk.revision}.
                </p>
                <IkkeGemt felter={a.ikkeGemt} />
            </div>
        );
    }
    if (a.art === "ingen_aendringer") {
        return <p className="kf-svar" data-tone="ok" role="status" data-tilstand="ingen_aendringer">Ingen ændringer: arket er det samme som {a.vaerk.navn} revision {a.vaerk.revision}. Der er intet at gemme.</p>;
    }
    const f = a.forskel;
    const gemmes = f.felter.filter((x) => !x.gemmesIkke);
    const ikke = f.felter.filter((x) => x.gemmesIkke);
    return (
        <div className="kf-diff" data-tilstand="revision">
            <p className="kf-svar" role="status">
                Arket hører til <strong>{a.vaerk.navn}</strong> (kode {a.vaerk.kode}), revision {a.vaerk.revision}. Disse ændringer gemmes som revision {a.vaerk.revision + 1} af netop dette værk — felter, arket ikke bærer, røres ikke. Er det ikke meningen, så vælg "Opret som nyt værk i stedet":
            </p>
            {gemmes.length > 0 && (
                <div className="fjv-tabelrul"><table className="fjv-tabel" data-layout="tabel" aria-label="Ændringer i arket">
                    <thead><tr><th>Hvor</th><th>Felt</th><th>Før</th><th>Nu</th></tr></thead>
                    <tbody>
                        {gemmes.map((x) => (
                            <tr key={`${x.hvor}|${x.felt}`}><td>{x.hvor}</td><td>{x.felt}</td><td data-tal="true">{x.før}</td><td data-tal="true"><ins>{x.nu}</ins></td></tr>
                        ))}
                    </tbody>
                </table></div>
            )}
            {f.serier.map((s) => (
                <p key={s.rolle} className="kf-kilde">
                    {s.rolle === "varmelast" ? "Varmelast (Timedata)" : "Solvarme (arket Solvarme)"}: {timer(s.ændret)} ændret, {timer(s.tilføjet)} tilføjet, {timer(s.fjernet)} fjernet; sum i arket {dk(s.sumFør, 3)} → {dk(s.sumNu, 3)} GWh. Værkets {s.rolle} får en ny version med de ændrede timer.
                </p>
            ))}
            {ikke.length > 0 && <IkkeGemt felter={ikke} />}
        </div>
    );
}

/** Ændringer i arket, som genuploaden ikke gemmer (K11 F5) — med grunden. */
function IkkeGemt({ felter }: { felter: readonly Ændring[] }) {
    return (
        <div className="fjv-tabelrul"><table className="fjv-tabel" data-layout="tabel" aria-label="Ændringer, der ikke gemmes">
            <thead><tr><th>Hvor</th><th>Felt</th><th>I arket</th><th>Gemmes ikke, fordi</th></tr></thead>
            <tbody>
                {felter.map((x) => (
                    <tr key={`${x.hvor}|${x.felt}`}><td>{x.hvor}</td><td>{x.felt}</td><td data-tal="true">{x.før} → {x.nu}</td><td>{x.gemmesIkke}</td></tr>
                ))}
            </tbody>
        </table></div>
    );
}

const timer = (n: number) => `${dkFri(n, 0)} ${n === 1 ? "time" : "timer"}`;

function ImportLinje({ i, vaerker }: { i: VaerksarkimportRække; vaerker: readonly { id: string; kode: string; navn: string }[] }) {
    const s = IMPORT_STATUS[i.status] ?? { tekst: i.status, tone: "neutral" as const };
    const v = vaerker.find((x) => x.id === i.vaerk_id);
    return (
        <li>
            <Maerke tone={s.tone}>{s.tekst}</Maerke>
            <span>
                {i.filnavn} · {tidspunkt(i.uploadet)}
                {v && <> · <a href={rutehref("konfiguration", v.kode)}>{v.navn}</a>{i.tidsserie_id && <> · <a href={rutehref("konfiguration", v.kode, "tidsserier", i.tidsserie_id)}>tidsserien</a></>}</>}
                {i.log && <details className="fjv-fold" data-vaegt="let"><summary>Log</summary><pre className="kf-pre">{i.log}</pre></details>}
            </span>
        </li>
    );
}
