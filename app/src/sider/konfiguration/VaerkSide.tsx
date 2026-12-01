//-----------------------------------------------------------------------
// #/konfiguration/<kode>[/<fane>[/<valg>]] — ét værk set som et værk:
// faner pr. afsnit (enheder, lagre, priser …), revisionslog, ændringer
// siden en kørsel og kildefil. Ét fælles udkast på tværs af fanerne, så
// "Gem" altid er ÉN anmodning med alle ændrede blade.
//-----------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from "react";
import { DataTilstand, Gitter, Kort, LinkKnap, Maerke, Side } from "@/components/layout";
import { useScenarieAendringerForVaerk, useVaerker, useVaerkParametre } from "@/lib/data/hooks";
import { rutehref } from "@/lib/rute";
import { AFSNIT, afsnitFor, type AfsnitId } from "./katalog";
import { enhed, grupper, lager } from "./gruppering";
import { vaerkBudskab } from "./budskaber";
import { useRedigering } from "./useRedigering";
import { Enheder } from "./Enheder";
import { ElTarif, GenereltAfsnit, Lagre, Priser, Varmelast } from "./Afsnit";
import { AendringerSidenKoersel, Kildefil, Revisionslog } from "./Historik";
import { NyEnhed } from "./NyEnhed";
import { KomIGang } from "./KomIGang";
import { TidsserieFane } from "./Tidsserier";
import { ModelrepoAfvigelser, ModelrepoLinje } from "./Modelrepo";
import { VaerdikildeKontekst, vaerdikilde } from "./modelrepo-logik";
import { rodKode } from "../scenarier/hjaelp";
import { nytScenarieHref } from "../scenarier/nyt-rute";
import { EksportKort } from "./eksport/EksportKort";
import { BalancemarkedKort, FjernBalancemarked, TilfoejBalancemarked } from "./BalancemarkedFane";
import { StartAdvarselKort } from "./TilfoejFelt";

const EKSTRA = [
    { id: "tidsserier", navn: "Tidsserier" },
    { id: "log", navn: "Revisionslog" },
    { id: "aendringer", navn: "Ændringer siden kørsel" },
    { id: "kilde", navn: "Kildefil" },
    // Runde 20 (designplanen 3.5.2): eksporten var kun en knap i sidehovedet, så fanerne viste ikke, hvor man stod.
    { id: "eksport", navn: "Værksark" },
] as const;

export function VaerkSide({ kode, fane, valg, gåTil, bruger }: { kode: string; fane: string | undefined; valg: string | undefined; gåTil: (s: string) => void; bruger: string | undefined }) {
    const vaerker = useVaerker(true);
    const vaerk = vaerker.data?.find((v) => v.kode === kode);
    const parametre = useVaerkParametre(vaerk?.id);
    // Alle værkets scenariers ændringer, inkl. arkiverede scenarier (så "Fjern enhed" også ser gamle referencer).
    const scenarieAendringer = useScenarieAendringerForVaerk(vaerk?.id);
    const [visAlle, setVisAlle] = useState(false);
    const rt = useRedigering(vaerk, parametre.data, bruger);

    const g = useMemo(() => grupper(parametre.data ?? []), [parametre.data]);
    const enheder = useMemo(() => g.efterId("enheder").objekter.map(enhed), [g]);
    const lagre = useMemo(() => g.efterId("lagre").objekter.map(lager), [g]);
    const aktiv = fane ?? "enheder";
    // På telefon ruller fanelinjen vandret, og den aktive fane (fx Værksark fra hovedets knap) kunne ligge uden for
    // skærmen. Linjen rulles, så fanen ses; kun vandret, så siden ikke flytter sig.
    const fanelinje = useRef<HTMLElement>(null);
    useEffect(() => {
        const nav = fanelinje.current;
        const a = nav?.querySelector('[aria-current="page"]');
        if (!nav || !a || nav.scrollWidth <= nav.clientWidth) return;
        const n = nav.getBoundingClientRect();
        const r = a.getBoundingClientRect();
        if (r.left < n.left) nav.scrollLeft -= n.left - r.left;
        else if (r.right > n.right) nav.scrollLeft += r.right - n.right;
    }, [aktiv, g]);

    if (vaerker.data && !vaerk) {
        return (
            <Side omraade="Konfiguration" titel="Værket findes ikke" budskab={`Der er intet værk med koden "${kode}".`}>
                <Kort titel="Værker" budskab="Gå tilbage til oversigten og vælg et værk."><div><LinkKnap href={rutehref("konfiguration")}>Til værksoversigten</LinkKnap></div></Kort>
            </Side>
        );
    }

    const kladderPrAfsnit = new Map<string, number>();
    for (const sti of rt.red.udkast.keys()) {
        const a = afsnitFor(sti.split(".")[0]);
        kladderPrAfsnit.set(a, (kladderPrAfsnit.get(a) ?? 0) + 1);
    }
    // Fanerne bærer ikke tal (runde 19): "Enheder 132" talte felter under en side om 8 enheder. Feltantallet står i
    // feltkortets afgrænsning; kladdeprikken " •" bliver.
    const faner: readonly { id: string; navn: string }[] = [
        ...AFSNIT.filter((a) => a.id !== "oevrige" || g.oevrige > 0).map((a) => ({ id: a.id as string, navn: a.navn })),
        ...EKSTRA,
    ];
    // Hvor værkets tal kommer fra: en metalinje under budskabet (runde 20). Den handler om værket som helhed og står på alle
    // fanerne; stod den kun på nogle, rykkede fanerækken op og ned ved hvert skift. Kun tabellen over afvigelserne følger fanen.
    const visAfvigelser = ["enheder", "meta", "kilde"].includes(aktiv);
    const modelBlade = parametre.data ? new Map(parametre.data.map((b) => [b.sti, b.vaerdi_json])) : undefined;
    const grundFejl = rt.grundFund.filter((f) => f.alvor === "fejl");
    const grundAdv = rt.grundFund.filter((f) => f.alvor === "advarsel");

    return (
        <Side omraade="Konfiguration" titel={vaerk?.navn ?? kode}
            budskab={<span className="fjv-budskab-plads">{parametre.data ? vaerkBudskab(g, enheder, lagre)
                : (vaerker.fejl ?? parametre.fejl) ? "Værket kunne ikke hentes."
                : vaerker.data && !vaerk ? undefined : "Henter værket …"}</span>}
            // Metalinjen har sin plads, mens værket hentes (slutgennemgangen): før kom den med parametrene og skubbede knapper og
            // faner 41 px ned (58 px ved 390 px).
            meta={vaerk && parametre.data ? <ModelrepoLinje vaerk={vaerk} rod={rodKode(vaerk, vaerker.data)} blade={modelBlade} />
                : (vaerker.fejl ?? parametre.fejl) || (vaerker.data && !vaerk) ? undefined : <span className="fjv-meta-plads" />}
            handlinger={<>
                {/* Fra værket til et spørgsmål (runde 17, del G, trin 8; fund 10): vejledningen siger "find et værk → stil et
                    spørgsmål", men siden havde ingen vej dertil. */}
                {/* Runde 20 (CLS): linkene bygges af adressens kode, så de står fra første billede. Før kom de med værket og
                    skubbede fanerne ned på telefon. Findes værket ikke, viser siden "Værket findes ikke" i stedet. */}
                <a className="fjv-knap" href={nytScenarieHref(kode)}>Stil et spørgsmål</a>
                <a className="fjv-knap" data-variant="sekundaer" href={rutehref("konfiguration")}>Alle værker</a>
                {/* Fanen Værksark bærer aria-current; to "page" på samme side ville læses som to steder. */}
                <a className="fjv-knap" data-variant="sekundaer" href={rutehref("konfiguration", kode, "eksport")}>Åbn værksark</a>
                <label className="kf-kontakt"><input type="checkbox" checked={visAlle} onChange={(e) => setVisAlle(e.target.checked)} />Vis alle felter</label>
                {vaerk && <span className="kf-note">{vaerk.kode} · revision {vaerk.revision}</span>}
                {rt.red.aktiv && <Maerke tone="advarsel">Redigerer: {rt.ændringer.length} {rt.ændringer.length === 1 ? "ændring" : "ændringer"} i udkastet</Maerke>}
            </>}>
            <nav ref={fanelinje} className="kf-faner" aria-label="Værkets afsnit">
                {faner.map((f) => (
                    <a key={f.id} href={rutehref("konfiguration", kode, f.id)} aria-current={aktiv === f.id || (aktiv === "ny-enhed" && f.id === "enheder") ? "page" : undefined}>
                        {f.navn}{kladderPrAfsnit.get(f.id) ? " •" : ""}
                    </a>
                ))}
            </nav>
            {vaerk && parametre.data && visAfvigelser && (
                <ModelrepoAfvigelser vaerk={vaerk} rod={rodKode(vaerk, vaerker.data)} blade={modelBlade} />
            )}
            {rt.grundFund.length > 0 && !["log", "aendringer", "kilde", "tidsserier"].includes(aktiv) && (
                <Gitter>
                    <Kort titel="Kontrol af værket" afgraensning="klientens regler"
                        budskab={grundFejl.length ? `${grundFejl.length} ${grundFejl.length === 1 ? "fejl" : "fejl"} gør, at modellen afviser casen; ${grundAdv.length} advarsler.` : `Ingen fejl; ${grundAdv.length} ${grundAdv.length === 1 ? "advarsel" : "advarsler"}.`}
                        fod="Reglerne er modellens egne (viden/validering.md). Backend og modellen har det sidste ord.">
                        <ul className="kf-fund">
                            {rt.grundFund.map((f) => (
                                <li key={`${f.sti}|${f.besked}`}>
                                    <Maerke tone={f.alvor === "fejl" ? "fejl" : "advarsel"}>{f.alvor}</Maerke>
                                    <span><span className="kf-sti">{f.sti}</span> {f.besked}</span>
                                </li>
                            ))}
                        </ul>
                    </Kort>
                </Gitter>
            )}
            {parametre.data && !["log", "aendringer", "kilde", "tidsserier", "eksport"].includes(aktiv) && <StartAdvarselKort rt={rt} kode={kode} />}
            <VaerdikildeKontekst.Provider value={(sti, v) => (vaerk ? vaerdikilde(rodKode(vaerk, vaerker.data), sti, v) : undefined)}>
            <DataTilstand h={parametre} højde={320}>
                {(blade) => {
                    if (!vaerk) return null;
                    const fælles = { g, rt, visAlle };
                    switch (aktiv as AfsnitId | "log" | "aendringer" | "kilde" | "ny-enhed" | "kom-i-gang" | "tidsserier" | "eksport") {
                        case "kom-i-gang": return <KomIGang vaerk={vaerk} g={g} bruger={bruger} gåTil={gåTil} />;
                        case "eksport": return <EksportKort vaerk={vaerk} />;
                        case "enheder":
                            return <Enheder {...fælles} kode={kode} valgt={valg} blade={blade} gåTil={gåTil}
                                scenarieAendringer={scenarieAendringer.data?.map((x) => x.aendring)}
                                scenarier={[...new Map((scenarieAendringer.data ?? []).map((x) => [x.scenarie.id, { id: x.scenarie.id, navn: x.scenarie.navn }])).values()]} />;
                        case "ny-enhed": return <NyEnhed kode={kode} blade={blade} rt={rt} gåTil={gåTil} />;
                        case "lagre": return <Lagre {...fælles} />;
                        case "priser": return <Priser {...fælles} />;
                        case "el": return <ElTarif {...fælles} />;
                        case "varmelast": return <Varmelast {...fælles} />;
                        case "balancering": {
                            const refs = { scenarieAendringer: scenarieAendringer.data?.map((x) => x.aendring),
                                scenarier: [...new Map((scenarieAendringer.data ?? []).map((x) => [x.scenarie.id, { id: x.scenarie.id, navn: x.scenarie.navn }])).values()] };
                            if (valg === "tilfoej") return <TilfoejBalancemarked kode={kode} rt={rt} gåTil={gåTil} />;
                            if (valg === "fjern") return <FjernBalancemarked kode={kode} rt={rt} gåTil={gåTil} {...refs} />;
                            return <>
                                <Gitter><BalancemarkedKort kode={kode} rt={rt} gåTil={gåTil} /></Gitter>
                                <GenereltAfsnit {...fælles} id="balancering" vaerk={vaerk} />
                            </>;
                        }
                        case "tid": case "meta": case "oevrige":
                            return <GenereltAfsnit {...fælles} id={aktiv as "balancering"} vaerk={vaerk} />;
                        case "tidsserier": return <TidsserieFane vaerk={vaerk} blade={blade} valg={valg} gåTil={gåTil} bruger={bruger} />;
                        case "log": return <Revisionslog vaerk={vaerk} />;
                        case "aendringer": return <AendringerSidenKoersel vaerk={vaerk} blade={blade} koerselId={valg} gåTil={gåTil} />;
                        case "kilde": return <Kildefil vaerk={vaerk} blade={blade} />;
                        default:
                            return <Kort titel="Ukendt fane" budskab={`Der er ingen fane "${aktiv}".`}><a href={rutehref("konfiguration", kode)}>Til værkets enheder</a></Kort>;
                    }
                }}
            </DataTilstand>
            </VaerdikildeKontekst.Provider>
        </Side>
    );
}
