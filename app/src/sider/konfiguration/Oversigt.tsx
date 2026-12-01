//-----------------------------------------------------------------------
// #/konfiguration — alle værker, og de tre veje til et nyt værk: knappen
// "Start guiden" i sidehovedet, kortene "Kopiér værk" og "Upload værksark" (KONTRAKT §6d).
//-----------------------------------------------------------------------

import { useId, useMemo, useState } from "react";
import { DataTilstand, Gitter, Knap, Kort, Maerke, Side, StatusMaerke, Tabel } from "@/components/layout";
import { useKoersler, useObjekttal, useVaerker } from "@/lib/data/hooks";
import { kopierVaerk } from "@/lib/data/skriv";
import { opdaterAlt } from "@/lib/data/opdatering";
import { tidspunkt } from "@/lib/format";
import { MAKS } from "../../../rayfin/data/fjv.constants";
import type { OmraadeProps } from "../typer";
import { NAVN_MOENSTER } from "./redigering";
import { RESERVEREDE_KODER, TRIN } from "./nyt-vaerk";
import { rutehref } from "@/lib/rute";
import { egetNavn, kopiForslag, senesteKoersel, vaerkLinje } from "./oversigt-logik";
import { budskabForTabel } from "./budskaber";
import { VaerksarkKort } from "./Vaerksark";
import { NYT_VAERK_SKABELON } from "./nyt-vaerk.data";

export default function Oversigt({ gåTil, bruger }: OmraadeProps) {
    const [medArkiverede, setMedArkiverede] = useState(false);
    const hjaelpId = useId();
    const vaerker = useVaerker(medArkiverede);
    const koersler = useKoersler();
    // Fundamentets optælling (ét pagineret kald for alle værker; et objekt uden enabled-blad tæller som slået til).
    const objekter = useObjekttal();

    const tal = useMemo(() => objekter.data ?? new Map<string, { enheder: number; enhederTil: number; lagre: number }>(), [objekter.data]);
    const seneste = useMemo(() => senesteKoersel(koersler.data ?? []), [koersler.data]);

    const liste = vaerker.data ?? [];
    // Kortene Kopiér og Upload bliver stående, når de først er vist. "Vis arkiverede" og "Prøv igen" henter listen under en
    // ny nøgle, og data er da undefined et øjeblik; før afmonteredes kortene, og indtastet navn, kode og valgt fil gik tabt.
    // Mens den nye liste hentes, får kortene den senest kendte, så forslag og kodekollision ikke blinker.
    const [sidsteListe, setSidsteListe] = useState(vaerker.data);
    if (vaerker.data && vaerker.data !== sidsteListe) setSidsteListe(vaerker.data);
    const [kortVist, setKortVist] = useState(false);
    // Listen vises først, når enhedstal og seneste kørsel også er hentet (efterprøvningen af runde 20): før kom rækkerne
    // uden dem, og på telefon voksede hver linje fra to til tre linjer, da tallene kom (CLS 0,04-0,05 ved 390 px).
    // Kortene under venter på det samme, så listen ikke skubber dem ned.
    const klar = !!vaerker.fejl || (!!(objekter.data || objekter.fejl) && !!(koersler.data || koersler.fejl));
    if (!kortVist && klar && (vaerker.data !== undefined || vaerker.fejl)) setKortVist(true);
    const kortListe = vaerker.data ?? sidsteListe ?? [];
    const henter = vaerker.data === undefined && !vaerker.fejl;
    const fraRepo = liste.filter((v) => v.kilde === "repo").length;
    const sidst = [...liste].sort((a, b) => +new Date(b.aendret) - +new Date(a.aendret))[0];
    // Runde 20 (CLS 0,13 ved første besøg): budskabet står fra første billede med plads til to linjer, så sidehovedet ikke
    // vokser, når værkerne kommer. Det bryder ved 1440 px.
    const budskab = (
        <span className="fjv-budskab-plads">
            {vaerker.data
                ? liste.length === 0
                    ? "Der er ingen værker endnu. De importeres af notebooken fjv_importer_vaerker."
                    : `${liste.length} ${liste.length === 1 ? "værk" : "værker"}: ${fraRepo} importeret fra modelrepoet, ${liste.length - fraRepo} oprettet i appen. Senest ændret: ${sidst.navn} (${tidspunkt(sidst.aendret)}).`
                : henter ? "Henter værkerne …" : "Værkerne kunne ikke hentes."}
        </span>
    );

    return (
        <Side omraade="Konfiguration" titel="Værker" budskab={budskab}
            handlinger={<>
                {/* Runde 19: guiden havde to indgange (sidehovedet og et kort med én sætning og 400 px tom flade).
                    Kortets fakta står nu som hjælpelinje ved den eneste knap. */}
                <a className="fjv-knap" href={rutehref("konfiguration", "nyt")} aria-describedby={hjaelpId}>Start guiden</a>
                <span id={hjaelpId} className="kf-kilde kf-guidehjaelp">{guideHjaelp()}</span>
            </>}>
            <Gitter>
                <Kort titel="Værker" afgraensning={medArkiverede ? "inkl. arkiverede" : "aktive"}
                    budskab={vaerker.data && objekter.data ? <span className="fjv-kortbudskab-plads">{budskabForTabel(liste.map((v) => tal.get(v.id)))}</span>
                        : henter || (vaerker.data && !objekter.fejl) ? <span className="fjv-kortbudskab-plads">Henter …</span> : undefined}
                    handling={<label className="kf-kontakt"><input type="checkbox" checked={medArkiverede} onChange={(e) => setMedArkiverede(e.target.checked)} />Vis arkiverede</label>}
                    fod="Klik på et værk for at se og redigere det. Enheder = slået til / i alt.">
                    <DataTilstand h={klar ? vaerker : { ...vaerker, data: undefined }} raekker={4}>
                        {(rækker) => (
                            <Tabel rækker={rækker} nøgle={(v) => v.kode} onVælg={(v) => gåTil(`konfiguration/${v.kode}`)}
                                tom="Ingen værker endnu. De importeres af notebooken fjv_importer_vaerker."
                                // Runde 20: på telefon én linje pr. værk ("andeby · rev. 1 · 6/8 enheder · 2 lagre · ingen kørsel"). Som
                                // stablet kort fyldte hvert værk otte linjer med en etiket foran hver værdi.
                                linje={(v) => {
                                    const k = seneste.get(v.id), navn = egetNavn(v);
                                    return <>
                                        <strong className="fjv-mono">{v.kode}</strong>{navn && <> · {navn}</>}{v.arkiveret && " · arkiveret"}
                                        {` · ${vaerkLinje(v.revision, tal.get(v.id))} · `}
                                        {k ? <>kørsel {tidspunkt(k.bestilt)} <StatusMaerke status={k.status} /></> : "ingen kørsel"}
                                    </>;
                                }}
                                // Genvejen til eksporten står også på telefon (afsnit 5 beholder den). Kilden (Modelrepo/Appen) står
                                // kun i tabellen fra 640 px; den skiller ikke værkerne ad i en hurtig liste.
                                linjeTillaeg={(v) => <a className="fjv-lnk" href={rutehref("konfiguration", v.kode, "eksport")}
                                    aria-label={`Til eksport af værksarket for ${v.navn}`}>Til eksport</a>}
                                kolonner={[
                                    // E7 (break-ui): en kode på 60 tegn og et navn på 200 gjorde tabellen bredere end kortet, så "Eksportér" var skåret af.
                                    // Runde 20: kode og navn i én celle; navnet står kun, når det siger mere end koden ("Andeby" ved "andeby").
                                    { navn: "Værk", vis: (v) => {
                                        const navn = egetNavn(v);
                                        return <span className="kf-bryd"><span className="fjv-mono">{v.kode}</span>{v.arkiveret && <> <Maerke>arkiveret</Maerke></>}
                                            {navn && <span className="kf-vaerknavn">{navn}</span>}</span>;
                                    } },
                                    // Runde 19: kilden er en egenskab, ikke en status; et mærke i hver række var pynt.
                                    { navn: "Kilde", vis: (v) => <span className="kf-kildetekst">{v.kilde === "repo" ? "Modelrepo" : "Appen"}</span> },
                                    { navn: "Rev.", vis: (v) => v.revision, tal: true },
                                    { navn: "Enheder", vis: (v) => { const t = tal.get(v.id); return t ? `${t.enhederTil}/${t.enheder}` : "–"; }, tal: true },
                                    { navn: "Lagre", vis: (v) => tal.get(v.id)?.lagre ?? "–", tal: true },
                                    { navn: "Seneste kørsel", fast: true, vis: (v) => { const k = seneste.get(v.id); return k ? <>{tidspunkt(k.bestilt)} <StatusMaerke status={k.status} /></> : "Ingen"; } },
                                    // Runde 12: arket hentes fra værkets eksportfane (listen "ikke med i arket" vises først).
                                    // Runde 19: et link, ikke en knap. "Eksportér (.xlsx)" lovede en fil, men linket åbner kun fanen.
                                    { navn: "Værksark", vis: (v) => <a className="fjv-lnk" href={rutehref("konfiguration", v.kode, "eksport")}
                                        onClick={(e) => e.stopPropagation()} aria-label={`Til eksport af værksarket for ${v.navn}`}>Til eksport</a> },
                                ]} />
                        )}
                    </DataTilstand>
                </Kort>
            </Gitter>
            {/* Runde 20 (CLS): de to veje til et nyt værk kommer, når listen er hentet. De bruger den (Kopiér fra, kodekollision),
                og stod de fra start, gled de ned, når tabellen voksede ud over sit skelet. */}
            {kortVist && (
                <Gitter form="6-6" hoejde="egen">
                    <KopierKort vaerker={kortListe} bruger={bruger} gåTil={gåTil} />
                    <VaerksarkKort vaerker={kortListe} bruger={bruger} />
                </Gitter>
            )}
        </Side>
    );
}


/** Guidens fakta som én hjælpelinje ved sidehovedets knap; fejltilstanden, hvis skabelonen mangler. */
function guideHjaelp(): string {
    const blade = NYT_VAERK_SKABELON?.blade ?? [];
    if (!blade.length) return "Skabelonen mangler, så guiden kan ikke bruges.";
    const bekræft = blade.filter((b) => b.bekraeft).length;
    return `Guiden bygger et nyt værk fra bunden i ${TRIN.length} trin og slutter med en prøvekørsel på 2 døgn. `
        + `${bekræft} af skabelonens ${blade.length} felter er skøn, der skal bekræftes.`;
}

function KopierKort({ vaerker, bruger, gåTil }: { vaerker: { id: string; kode: string; navn: string; revision: number }[]; bruger: string | undefined; gåTil: (s: string) => void }) {
    const [fraId, setFraId] = useState("");
    // Runde 19: felterne står forudfyldt med et forslag, der følger "Kopiér fra" og listen, indtil feltet er rørt.
    const [egenKode, setKode] = useState<string>();
    const [egetNavn, setNavn] = useState<string>();
    const [sender, setSender] = useState(false);
    const [svar, setSvar] = useState<{ ok: boolean; tekst: string }>();
    const fra = vaerker.find((v) => v.id === fraId) ?? vaerker[0];
    const forslag = useMemo(() => (fra ? kopiForslag(fra, new Set([...vaerker.map((v) => v.kode), ...RESERVEREDE_KODER]), MAKS) : { navn: "", kode: "" }), [fra, vaerker]);
    const kode = egenKode ?? forslag.kode;
    const navn = egetNavn ?? forslag.navn;
    const kodeFejl = kode && (!NAVN_MOENSTER.test(kode) ? "Kun små bogstaver, cifre og _." : kode.length > MAKS.kode ? `Højst ${MAKS.kode} tegn.` : vaerker.some((v) => v.kode === kode) ? "Koden er i brug." : RESERVEREDE_KODER.includes(kode) ? "Koden er reserveret af appen." : null);
    const kan = !!fra && !!kode && !kodeFejl && !!navn.trim() && !!bruger && !sender;

    const kopiér = async () => {
        if (!fra) return;
        setSender(true); setSvar(undefined);
        try {
            const r = await kopierVaerk(fra, kode, navn.trim(), bruger);
            if (r.ok && r.status === "udfoert") {
                setSvar({ ok: true, tekst: r.svar });
                opdaterAlt();
                gåTil(`konfiguration/${kode}`);
            } else setSvar({ ok: false, tekst: r.svar || "Kopien blev afvist." });
        } catch (e) {
            setSvar({ ok: false, tekst: e instanceof Error ? e.message : String(e) });
        } finally { setSender(false); }
    };

    return (
        <Kort titel="Kopiér værk" afgraensning="nyt værk"
            budskab={fra ? `Et nyt værk oprettes som kopi af ${fra.navn} (revision ${fra.revision}) og starter på revision 1.` : "Der er intet værk at kopiere."}
            fod={<>Kopien får kilde 'Appen' og har ingen kildefil i modelrepoet; dens scenarier og kørsler starter forfra. Har du intet værk at kopiere fra, så <a className="fjv-lnk" href={rutehref("konfiguration", "nyt")}>start guiden</a>.</>}>
            <div className="kf-formular">
                <label>Kopiér fra
                    <select className="fjv-felt" value={fra?.id ?? ""} onChange={(e) => setFraId(e.target.value)}>
                        {vaerker.map((v) => <option key={v.id} value={v.id}>{v.navn} ({v.kode})</option>)}
                    </select>
                </label>
                <label>Navn
                    <input className="fjv-felt" value={navn} maxLength={MAKS.navn} onChange={(e) => setNavn(e.target.value)} />
                </label>
                <label>Ny kode <small>små bogstaver, cifre og _</small>
                    <input className="fjv-felt fjv-mono" value={kode} maxLength={MAKS.kode} aria-invalid={kodeFejl ? true : undefined}
                        onChange={(e) => setKode(e.target.value.trim())} />
                    {kodeFejl && <span className="kf-felt-fejl">{kodeFejl}</span>}
                </label>
                <div className="kf-handlinger">
                    <Knap onClick={kopiér} disabled={!kan}>{sender ? "Kopierer…" : "Kopiér værk"}</Knap>
                    {!bruger && <span className="kf-kilde">Kræver en indlogget bruger.</span>}
                </div>
                {svar && <p className="kf-svar" data-tone={svar.ok ? "ok" : "fejl"} role="status">{svar.tekst}</p>}
            </div>
        </Kort>
    );
}
