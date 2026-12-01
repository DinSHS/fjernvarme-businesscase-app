//-----------------------------------------------------------------------
// #/analyser              — kørselslisten, grupperet pr. spørgsmål (standard)
// #/analyser/kronologisk  — samme liste uden grupper
// #/analyser/<grupperet|kronologisk>/<kolonne>/<op|ned> — sorteret; sorteringen
//                           står i ruten, så den kan linkes og frem/tilbage virker
//
// Brief 17: hver kørsel forklarer sin sammensætning (spørgsmål, ændringer ift.
// værket, rolle, oprindelse, periode, markeder, varmelast, Δ mod parrets
// reference og anbefaling). Alle kolonner kan sorteres; sortering efter
// spørgsmål samler reference, scenarier og gentagelser. Røgtests er skjult som
// standard. Vælg to → Sammenlign (som før).
//-----------------------------------------------------------------------

import { useMemo, useState } from "react";
import { DataTilstand, Gitter, Knap, Kort, LinkKnap, Segment, Side, Tom, VisFlere } from "@/components/layout";
import { useKoerselStatus } from "@/lib/data/hooks";
import { STATUS_TEKST } from "@/lib/data/koersel-status";
import { flertal } from "@/lib/format";
import { rutehref } from "@/lib/rute";
import { useVistAntal } from "@/lib/vist-antal";
import { KOERSEL_STATUSSER } from "../../../rayfin/data/fjv.constants";
import type { OmraadeProps } from "../typer";
import { useAnbefalingsData } from "./anbefaling-data";
import { sammenligningsRaekkefoelge, type Koersel } from "./beregn";
import { SammensaetningForklaring } from "./forklaring";
import { KoerselTabel } from "./liste-tabel";
import { begraens, begraensGrupper, FØRST_FALDENDE, KOLONNER, sorteringsRute } from "./liste-visning";

/** Så mange kørsler tegnes ad gangen (hele grupper i den grupperede visning). */
const VIS_TRIN = 50;
import {
    eksempel, filtrer, grupper, listeRaekker, OPRINDELSE_ETIKET, sorter, sorterGrupper, titelOpslag,
    type Filtre, type ListeRaekke, type OprindelseType, type Sortering,
} from "./sammensaetning";

const FLERE_NØGLE = "fjv.analyser.flere-kolonner";
const læsFlere = () => { try { return window.localStorage.getItem(FLERE_NØGLE) === "1"; } catch { return false; } };
const gemFlere = (v: boolean) => { try { window.localStorage.setItem(FLERE_NØGLE, v ? "1" : "0"); } catch { /* huskes bare ikke */ } };

const KRONOLOGISK: Sortering = { kolonne: "modtaget", retning: -1 };
// Kortets budskab: de samme sætninger under hentningen (uden antal) og bagefter, så kortet har sin højde fra første billede.
const KRONOLOGISK_BUDSKAB = "Sortér efter spørgsmål for at samle reference, scenarier og gentagelser; klik på en række for at åbne kørslen.";
const GRUPPERET_BUDSKAB = ' med reference og scenarier; sortér med en overskrift eller "Sortér efter", og klik på en række for at åbne kørslen.';

export default function Liste({ gåTil, kronologisk = false, sortering = null }: Pick<OmraadeProps, "gåTil"> & { kronologisk?: boolean; sortering?: Sortering | null }) {
    const [filtre, setFiltre] = useState<Filtre>({ vaerkId: "", oprindelse: "", markeder: "", status: "" });
    const [visRoegtest, setVisRoegtest] = useState(false);
    const [flere, setFlere] = useState(læsFlere);
    const [valgte, setValgte] = useState<string[]>([]);
    // Runde 17, trin 7 (E8): listen tegner de første VIS_TRIN kørsler; resten kommer med "Vis flere". Antallet hører til
    // det, der vises lige nu (filtre, visning, sortering): skifter det, begynder listen forfra.

    const h = useAnbefalingsData(true);
    const levendeListe = useKoerselStatus(useMemo(() => h.data?.sider.map((s) => s.k), [h.data]));
    const levende = useMemo(() => new Map(levendeListe.map((k) => [k.id, k as Koersel])), [levendeListe]);

    const alle = useMemo(() => (h.data ? listeRaekker(h.data, true) : undefined), [h.data]);
    const roegtests = (alle ?? []).filter((r) => r.oprindelse.type === "roegtest").length;
    const synlige = useMemo(() => (alle ?? []).filter((r) => visRoegtest || r.oprindelse.type !== "roegtest"), [alle, visRoegtest]);
    const filtreret = useMemo(() => filtrer(synlige, filtre), [synlige, filtre]);
    const gs = useMemo(() => grupper(filtreret), [filtreret]);
    const aktiv: Sortering | null = sortering ?? (kronologisk ? KRONOLOGISK : null);
    const visteGrupper = useMemo(() => (kronologisk ? null : sorterGrupper(gs, aktiv)), [kronologisk, gs, aktiv]);
    const visteRækker = useMemo(() => (kronologisk ? sorter(filtreret, aktiv ?? KRONOLOGISK, titelOpslag(gs)) : []), [kronologisk, filtreret, aktiv, gs]);
    const ek = useMemo(() => (alle ? eksempel(alle.filter((r) => r.oprindelse.type !== "roegtest")) : null), [alle]);
    const visNoegle = JSON.stringify([filtre, kronologisk, aktiv, visRoegtest]);
    // Husket uden for komponenten pr. visning (del E, P3.2): efter Tilbage fra en kørsel står den stadig på listen.
    const [visAntal, setVisAntal] = useVistAntal(`analyser:${visNoegle}`, VIS_TRIN);
    const delG = useMemo(() => (visteGrupper ? begraensGrupper(visteGrupper, visAntal) : null), [visteGrupper, visAntal]);
    const delR = useMemo(() => begraens(visteRækker as ListeRaekke[], visAntal), [visteRækker, visAntal]);
    const skjulte = delG ? delG.skjulte : delR.skjulte;
    /** Fokus til den første nye kørsels link (tabellen og telefonens kort har hver sit; det synlige vælges). */
    const fokusNy = (nr: number) => {
        const id = (delG ? delG.viste.flatMap((g) => g.raekker as ListeRaekke[]) : delR.viste)[nr]?.k.id;
        if (!id) return;
        const links = [...document.querySelectorAll<HTMLElement>(`a[href="#/analyser/${id}"]`)];
        (links.find((a) => a.offsetParent !== null) ?? links[0])?.focus();
    };

    const setSortering = (s: Sortering | null) => gåTil(sorteringsRute(kronologisk, s));
    const sorterEfter = (kolonne: string) => setSortering(aktiv?.kolonne === kolonne
        ? { kolonne, retning: aktiv.retning === 1 ? -1 : 1 }
        : { kolonne, retning: FØRST_FALDENDE.has(kolonne) ? -1 : 1 });
    const sætFilter = (f: Partial<Filtre>) => setFiltre((x) => ({ ...x, ...f }));
    const vælg = (id: string) => setValgte((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id].slice(-2)));
    const valgteKørsler = valgte.map((id) => levende.get(id)).filter((k): k is Koersel => !!k);
    const par = sammenligningsRaekkefoelge(valgteKørsler);
    const ikkeFærdig = valgteKørsler.some((k) => k.status !== "faerdig");

    const tæl = (t: string) => filtreret.filter((r) => r.rolle.type === t).length;
    const erFiltreret = !!(filtre.vaerkId || filtre.oprindelse || filtre.markeder || filtre.status);
    /**
     * Slet ingen kørsler, røgtests medregnet (runde 19, designplanen punkt 17): så er der intet at vælge, sortere eller
     * sammenligne. Siden viser kun vejen videre; værktøjsrækken, Anbefalinger og Sammenlign kommer med den første kørsel.
     * Giver et filter 0 kørsler, bliver alt stående, så filteret kan slås fra igen.
     */
    const ingen = alle?.length === 0;
    // Kun skjulte røgtests og intet filter: "passer til filtrene" ville være forkert, når intet filter er sat.
    // Runde 20: budskabet står fra første billede, så sidehovedet ikke vokser, når kørslerne kommer (CLS 0,10 før).
    const budskab = !alle ? (h.fejl ? "Kørslerne kunne ikke hentes." : "Henter kørslerne …") : ingen ? "Der er ingen kørsler endnu. Bestil en under Scenarier."
        : filtreret.length === 0 ? (erFiltreret ? "Ingen kørsler passer til filtrene." : `Ingen kørsler at vise: ${flertal(roegtests, "røgtest", "røgtests")} er skjult.`)
            : `${flertal(filtreret.length, "kørsel", "kørsler")}${erFiltreret ? " passer til filtrene" : ""}: ${flertal(tæl("scenarie"), "scenarie", "scenarier")} med en reference, ${flertal(tæl("reference"), "reference", "referencer")}, ${flertal(tæl("gentagelse"), "gentagelse", "gentagelser")} og ${flertal(tæl("enkelt"), "enkeltkørsel", "enkeltkørsler")}${!visRoegtest && roegtests ? `; ${flertal(roegtests, "røgtest", "røgtests")} er skjult` : ""}.`;
    const sortNavn = aktiv ? KOLONNER.find((k) => k.id === aktiv.kolonne)?.navn.toLowerCase() : null;
    const afgraensning = kronologisk
        ? (sortering ? `sorteret efter ${sortNavn}` : "kronologisk, nyeste først")
        : `grupperet pr. spørgsmål${sortering ? `, sorteret efter ${sortNavn}` : ""}`;
    const familier = (visteGrupper ?? []).filter((g) => g.type === "par").length;
    const sortValg = KOLONNER.filter((k) => flere || !k.flere || (kronologisk && k.id === "modtaget"));

    return (
        <Side omraade="Analyser" titel="Kørsler" budskab={<span className="fjv-budskab-plads">{budskab}</span>}
            handlinger={ingen ? <LinkKnap href={rutehref("scenarier", "nyt")} variant="primaer">Stil et spørgsmål</LinkKnap> : <>
                <Knap onClick={() => gåTil("analyser/anbefalinger")} title="Alle reference/scenarie-par med anbefaling og historie">Anbefalinger</Knap>
                <Knap variant="sekundaer" disabled={!par || ikkeFærdig} onClick={() => par && gåTil(`analyser/sammenlign/${par[0]}/${par[1]}`)}
                    title={!par ? "Vælg to kørsler i tabellen" : ikkeFærdig ? "Begge kørsler skal være færdige" : "Sammenlign de to valgte kørsler"}>
                    Sammenlign {valgte.length}/2
                </Knap>
                {valgte.length > 0 && <Knap variant="stille" onClick={() => setValgte([])}>Ryd valg</Knap>}
            </>}>
            <Gitter>
                {/* Under hentningen er antallet ukendt (undefined); ved en fejl er der ingen tom liste at forklare. */}
                <SammensaetningForklaring eksempel={ek} ingenKoersler={alle ? ingen : h.fejl ? false : undefined} />
            </Gitter>
            <Gitter>
                <Kort titel="Alle kørsler" afgraensning={afgraensning}
                    // Uden viste kørsler siger sidens budskab og tomteksten det; kortet gentager det ikke ("0 grupper …").
                    budskab={ingen ? undefined : par ? (ikkeFærdig ? "Begge valgte kørsler skal være færdige, før de kan sammenlignes." : "To kørsler valgt. Scenariet er den, der har en ændring i forhold til værket; har begge eller ingen en ændring, er den først modtagne referencen.")
                        // Under hentningen står teksten uden antal, så kortets indhold ikke rykker to-tre linjer, når
                        // kørslerne kommer (efterprøvningen af runde 20: CLS 0,29 ved 1280 px).
                        : !alle ? (h.fejl ? undefined : kronologisk ? KRONOLOGISK_BUDSKAB : `Grupper${GRUPPERET_BUDSKAB}`)
                        : filtreret.length === 0 ? undefined
                        : kronologisk ? KRONOLOGISK_BUDSKAB
                            : `${familier} ${familier === 1 ? "gruppe" : "grupper"}${GRUPPERET_BUDSKAB}`}
                    fod={ingen ? undefined : <>Δ er scenariet minus parrets reference. Parrene er de samme som under Anbefalinger: to direkte sammenlignelige kørsler, der kun
                        adskiller sig ved én knap. En gentagelse er en kørsel af samme scenarie i samme periode (samme værk, værksrevision, navn og periode). ⓘ ved en overskrift forklarer kolonnen
                        og linker til ordlisten. Status opdateres automatisk hvert 20. sekund, så længe en kørsel er i gang og fanen er synlig.</>}>
                    {!ingen && <div className="fjv-a-filtre">
                        {/* Runde 17 (A17): visningen er et valg, ikke en handling — segmentet, ikke to knapper, hvor den valgte var
                            udfyldt som sidens primærknap ("Anbefalinger" lige over). */}
                        <Segment navn="Visning" valgt={kronologisk ? "kronologisk" : "grupperet"}
                            onVælg={(v) => gåTil(sorteringsRute(v === "kronologisk", sortering))}
                            valg={[
                                { v: "grupperet", navn: "Grupperet pr. spørgsmål", title: "Reference, scenarier og gentagelser samlet" },
                                { v: "kronologisk", navn: "Kronologisk", title: "Alle kørsler i én liste: sorteringen følger med" },
                            ]} />
                        <label>Værk
                            <select className="fjv-felt fjv-a-filter-vaerk" value={filtre.vaerkId} onChange={(e) => sætFilter({ vaerkId: e.target.value })}>
                                <option value="">Alle værker</option>
                                {[...new Map(synlige.map((r) => [r.k.vaerk_id, r.side.vaerkNavn])).entries()].sort((a, b) => a[1].localeCompare(b[1], "da"))
                                    .map(([id, navn]) => <option key={id} value={id}>{navn}</option>)}
                            </select>
                        </label>
                        <label>Oprindelse
                            <select className="fjv-felt" value={filtre.oprindelse} onChange={(e) => sætFilter({ oprindelse: e.target.value })}>
                                <option value="">Alle</option>
                                {(Object.keys(OPRINDELSE_ETIKET) as OprindelseType[]).filter((t) => visRoegtest || t !== "roegtest")
                                    .map((t) => <option key={t} value={t}>{OPRINDELSE_ETIKET[t]}</option>)}
                            </select>
                        </label>
                        <label>Markeder
                            <select className="fjv-felt" value={filtre.markeder} onChange={(e) => sætFilter({ markeder: e.target.value })}>
                                <option value="">Alle</option>
                                <option value="spot">Kun spot</option>
                                <option value="A">Spot + aFRR/mFRR (Spor A)</option>
                                <option value="B">Spot + aFRR/mFRR (Spor B)</option>
                            </select>
                        </label>
                        <label>Status
                            <select className="fjv-felt" value={filtre.status} onChange={(e) => sætFilter({ status: e.target.value })}>
                                <option value="">Alle statusser</option>
                                {KOERSEL_STATUSSER.filter((s) => s !== "startet").map((s) => <option key={s} value={s}>{STATUS_TEKST[s]}</option>)}
                            </select>
                        </label>
                        <label>Sortér efter
                            <select className="fjv-felt" value={aktiv ? `${aktiv.kolonne}:${aktiv.retning}` : ""}
                                onChange={(e) => { const [k, r] = e.target.value.split(":"); setSortering(k ? { kolonne: k, retning: Number(r) as 1 | -1 } : null); }}>
                                {!kronologisk && <option value="">Standard (reference først)</option>}
                                {sortValg.flatMap((k) => [
                                    <option key={`${k.id}:1`} value={`${k.id}:1`}>{k.navn} — stigende</option>,
                                    <option key={`${k.id}:-1`} value={`${k.id}:-1`}>{k.navn} — faldende</option>,
                                ])}
                            </select>
                        </label>
                        <label className="fjv-a-kl-afkryds">
                            <input type="checkbox" checked={visRoegtest} onChange={(e) => setVisRoegtest(e.target.checked)} />
                            Vis røgtests ({roegtests})
                        </label>
                        <Knap variant="sekundaer" onClick={() => setFlere((v) => { gemFlere(!v); return !v; })} title="Værk, modtaget, opnået gab, varighed og bestilt af">
                            {flere ? "Færre kolonner" : "Flere kolonner"}
                        </Knap>
                        {sortering && <Knap variant="sekundaer" onClick={() => setSortering(null)}>{kronologisk ? "Nyeste først" : "Standardrækkefølge"}</Knap>}
                    </div>}
                    <DataTilstand h={h} højde={260}>
                        {() => (filtreret.length === 0
                            ? <Tom>{ingen ? "Ingen kørsler endnu. Et spørgsmål under Scenarier bestiller en reference og et scenarie; svaret er forskellen."
                                : erFiltreret ? "Ingen kørsler passer til filtrene."
                                    // Kun røgtests: de er skjult som standard, og "ingen kørsler endnu" ville være forkert.
                                    : `Der er kun ${flertal(roegtests, "røgtest", "røgtests")}, og de er skjult. Vis dem med Vis røgtests.`}</Tom>
                            : <>
                                <KoerselTabel grupper={delG ? delG.viste : null} raekker={delR.viste} flere={flere} sortering={aktiv}
                                    onSorter={sorterEfter} valgte={valgte} onVaelg={vælg} onAabn={(id) => gåTil(`analyser/${id}`)} levende={levende} />
                                {/* Et trin lægges til det, der FAKTISK vises (del E, P2.4): hele grupper kan have vist flere end grænsen,
                                    og et klik, der kun hævede grænsen, ændrede da intet (målt: 101 af 107 før og efter). */}
                                <VisFlere vist={filtreret.length - skjulte} iAlt={filtreret.length} navn="kørsler" trin={VIS_TRIN}
                                    onFlere={() => setVisAntal(filtreret.length - skjulte + VIS_TRIN)} onAlle={() => setVisAntal(Number.MAX_SAFE_INTEGER)} fokusNy={fokusNy} />
                            </>)}
                    </DataTilstand>
                </Kort>
            </Gitter>
        </Side>
    );
}
