//-----------------------------------------------------------------------
// #/analyser/anbefalinger — anbefalingerne på én side (brief 15 A pkt. 2):
// alle sammenlignelige reference/scenarie-par (seneste pr. scenarie), sorteret
// efter kategori og værdi, med historien som én linje pr. par.
//-----------------------------------------------------------------------

import { useMemo } from "react";
import { DataTilstand, Gitter, Knap, Kort, LinkKnap, Maerke, Side } from "@/components/layout";
import { rutehref } from "@/lib/rute";
import type { OmraadeProps } from "../typer";
import { findPar, historie, krRund, sorterAnbefalinger, vurder } from "./anbefaling";
import { useAnbefalingsData } from "./anbefaling-data";
import { KopierKnap } from "./anbefaling-kort";
import { parbare } from "./sammensaetning";
import { ParVarians, pengeSkala } from "./ibcs-grafer";

export default function Anbefalinger({ gåTil }: Pick<OmraadeProps, "gåTil">) {
    const h = useAnbefalingsData();
    const rækker = useMemo(() => {
        if (!h.data) return undefined;
        const d = h.data;
        // Røgtests og arkiverede scenarier parres ikke (brief 17 pkt. 5; fv-app 12:05) — samme par som kørselslisten.
        const par = findPar(parbare(d.sider, d.scenarier, d.koder, d.vaerker), (s) => d.referenceScenarie.get(s));
        return sorterAnbefalinger(par.map((p) => {
            const v = vurder(p, d.bekraeft.get(p.scen.k.vaerk_id) ?? new Set());
            return { p, v, h: historie(p, v) };
        }));
    }, [h.data]);
    const tæl = (k: string) => (rækker ?? []).filter((x) => x.v.kategori === k).length;
    // Runde 20: budskabet står fra første billede, så sidehovedet ikke vokser, når parrene kommer (CLS 0,06 før).
    const budskab = !rækker ? (h.fejl ? "Parrene kunne ikke hentes." : "Henter parrene …") : rækker.length === 0
        ? "Der er endnu ingen sammenlignelige reference/scenarie-par. Bestil et under Scenarier."
        : `${rækker.length} par: ${[["anbefalet", "anbefalet"], ["undersoeg_naermere", "bør undersøges nærmere"], ["fraraades", "frarådes"], ["foelsomhed", "følsomheder"], ["kan_ikke_afgoeres", "kan ikke afgøres"]]
            .filter(([k]) => tæl(k)).map(([k, t]) => `${tæl(k)} ${t === "følsomheder" && tæl(k) === 1 ? "følsomhed" : t}`).join(", ")}.`;
    const alt = (rækker ?? []).map((x) => `${x.v.maerke}: ${x.p.scen.navn}\n${x.h}`).join("\n\n");
    return (
        <Side omraade="Analyser" titel="Anbefalinger" budskab={<span className="fjv-budskab-plads" data-plads="smal">{budskab}</span>}
            handlinger={<>
                <Knap variant="sekundaer" onClick={() => gåTil("analyser")}>Alle kørsler</Knap>
                {rækker?.length === 0 && <LinkKnap href={rutehref("scenarier")}>Til Scenarier</LinkKnap>}
                {rækker && rækker.length > 0 && <KopierKnap tekst={alt} etiket="Kopiér alle som tekst" />}
            </>}>
            {/* Grafkortet står også under hentningen med et skelet i grafens højde (slutgennemgangen: før kom det først med
                rækkerne og skubbede listekortet 323 px ned). Har intet par en delta, fjernes det som før. */}
            {((!rækker && !h.fejl) || rækker?.some((x) => x.v.delta !== null)) && (
                <Gitter>
                    <Kort titel="Δ driftsomkostning pr. par" afgraensning={`ΔRef = scenarie − reference${rækker ? `, ${pengeSkala(rækker.map((x) => x.v.delta)).enhed}` : ""}`}
                        budskab={rækker ? (() => {
                            const m = [...rækker].filter((x) => x.v.delta !== null).sort((x, y) => Math.abs(y.v.delta!) - Math.abs(x.v.delta!))[0];
                            return `Størst: "${m.p.scen.navn}" ${m.v.delta! < 0 ? "sparer" : "koster"} ${krRund(m.v.delta!)} ${m.v.delta! < 0 ? "" : "mere "}i perioden.`.replace("  ", " ");
                        })() : "Henter …"}
                        fod="Rød = dyrere, grøn = billigere end referencen. Blå: forskellen er inden for summen af de to kørslers solvergab og kan ikke skelnes fra nul. Hvert par har sin egen periode; den står i rækken nedenfor.">
                        <DataTilstand h={h} højde={260}>
                            {() => <ParVarians par={(rækker ?? []).filter((x) => x.v.delta !== null).map((x) => ({
                                // v.delta !== null betyder, at begge objektiver kendes (anbefaling.ts › vurder).
                                navn: x.p.scen.navn, ref: x.p.ref.k.objektiv_dkk!, scen: x.p.scen.k.objektiv_dkk!, delta: x.v.delta!,
                                indenForTolerance: x.v.tolerance !== null && Math.abs(x.v.delta!) <= x.v.tolerance,
                            }))} />}
                        </DataTilstand>
                    </Kort>
                </Gitter>
            )}
            {/* Ingen par (runde 20): sidens budskab siger det, og "Til Scenarier" står ved "Alle kørsler". Et tomt kort med
                fodnote om par, der ikke findes, gentog det bare. */}
            {rækker?.length !== 0 && <Gitter>
                <Kort titel="Reference/scenarie-par" afgraensning="nyeste sammenlignelige kørsel pr. scenarie, sorteret efter kategori og værdi"
                    budskab={rækker?.[0] ? `Øverst står "${rækker[0].p.scen.navn}" (${rækker[0].v.maerke.toLowerCase()}).` : undefined}
                    fod={<>Et par er to direkte sammenlignelige kørsler (differensmetoden), hvor scenariet har præcis én ændring i forhold til referencen.
                        Kategorierne og forbeholdene følger appens anbefalingsregler. Følsomheder og metodevalg får mærket
                        "Følsomhed": de beskriver noget, værket ikke selv vælger.</>}>
                    <DataTilstand h={h} højde={260}>
                        {() => (
                            <ul className="fjv-a-kand">
                                {(rækker ?? []).map(({ p, v, h: tekst }) => (
                                    <li key={p.scen.k.id}>
                                        <a className="fjv-a-kand-rk" href={rutehref("analyser", "sammenlign", p.ref.k.id, p.scen.k.id)} title="Se sammenligningen">
                                            <div className="fjv-a-kand-tekst">
                                                <div className="fjv-a-kand-navn">
                                                    <Maerke tone={v.tone}>{v.maerke}</Maerke>
                                                    <span>{p.scen.navn}</span>
                                                    <span className="fjv-a-svag" style={{ fontWeight: 400 }}>mod {p.ref.navn}</span>
                                                </div>
                                                <div className="fjv-a-kand-meta">{tekst}</div>
                                            </div>
                                            <div className="fjv-a-kand-tal">
                                                <div><span className="fjv-a-tal">{v.delta === null ? "–" : krRund(v.delta)}</span> {v.delta === null ? "" : v.delta < 0 ? "billigere" : "dyrere"}</div>
                                                <div className="fjv-a-svag">i perioden · {v.n === null ? (v.tolerance === 0 ? "løst til optimum" : "tolerance ukendt") : v.n > 100 ? "over 100 × tolerancen" : `${v.n} × tolerancen`}</div>
                                            </div>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </DataTilstand>
                </Kort>
            </Gitter>}
        </Side>
    );
}
