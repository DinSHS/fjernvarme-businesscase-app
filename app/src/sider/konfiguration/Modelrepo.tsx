//-----------------------------------------------------------------------
// "Modelrepoet": hvor værkets tal og standardkørsel kommer fra (runde 8, fv-trofast).
// Et værk fra modelrepoet holdes op mod casefilen ved den pinnede commit (modelspejl.data.ts);
// afviger det (fx importeret ved en ældre commit), siges det her, med fil:linje.
//
// Runde 20 (designplanen 3.2.1): budskabet er en metalinje under sidens budskab (Side meta), ikke et kort med én sætning.
// Afdrift og "egen antagelse" står synligt i linjen; kun parolen om, hvordan værdierne læses, ligger bag ⓘ. Afviger
// værket, er tabellen over felterne stadig et kort: den er data, ikke prosa.
//-----------------------------------------------------------------------

import { Gitter, Kort, Maerke, Tabel } from "@/components/layout";
import { Hjaelp } from "@/components/layout/Hjaelp";
import { SPEJL_COMMIT, spejlcase } from "@/lib/modelspejl";
import { afdrift, harAfdrift, kort, modelrepoBudskab } from "./modelrepo-logik";

type ModelrepoVaerk = { kode: string; kilde: string; revision: number; repo_commit?: string | null };

const PAROLE = "Værdierne er læst fra casefilen ved den pinnede commit. Standardkørslen (balancemarked og varmelast) er modelrepoets egen kommando for casen. Hvor appen afviger, står der »egen antagelse«.";

/** Metalinjen: kilden (casefil @ commit eller egen antagelse), budskabet og ⓘ med parolen. */
export function ModelrepoLinje({ vaerk, blade, rod }: { vaerk: ModelrepoVaerk; blade: ReadonlyMap<string, string> | undefined; rod: string }) {
    const a = afdrift(vaerk, blade);
    const c = spejlcase(rod);
    return (
        <span data-layout="modelrepo">
            {harAfdrift(a) && <Maerke tone="advarsel">Afviger fra modelrepoet</Maerke>}
            <span className="fjv-mono">{c ? `${c.fil} @ ${kort(SPEJL_COMMIT)}` : "egen antagelse"}</span>: {modelrepoBudskab(vaerk, a, rod)}{" "}
            <Hjaelp navn="Om modelrepoet">{PAROLE}</Hjaelp>
        </span>
    );
}

/** Felterne, der afviger fra casefilen — kun når der er nogen. */
export function ModelrepoAfvigelser({ vaerk, blade, rod }: { vaerk: ModelrepoVaerk; blade: ReadonlyMap<string, string> | undefined; rod: string }) {
    const a = afdrift(vaerk, blade);
    const c = spejlcase(rod);
    const rækker = [
        ...(a?.afviger ?? []).map((x) => ({ sti: x.sti, vaerk: x.vaerk, model: `${x.model} (linje ${x.linje})` })),
        ...(a?.mangler ?? []).map((sti) => ({ sti, vaerk: "–", model: `${c?.blade[sti]?.[0] ?? ""} (linje ${c?.blade[sti]?.[1] ?? "?"})` })),
        ...(a?.ekstra ?? []).map((sti) => ({ sti, vaerk: blade?.get(sti) ?? "", model: "–" })),
    ];
    if (rækker.length === 0) return null;
    return (
        <Gitter>
            <Kort titel="Afvigelser fra modelrepoet" afgraensning={c ? `${c.fil} @ ${kort(SPEJL_COMMIT)}` : "egen antagelse"}
                budskab={`${rækker.length} ${rækker.length === 1 ? "felt afviger" : "felter afviger"} fra casefilen${rækker.length > 50 ? "; de første 50 står her" : ""}.`}>
                <Tabel rækker={rækker.slice(0, 50)} nøgle={(r) => r.sti}
                    kolonner={[{ navn: "Felt", vis: (r) => <span className="kf-sti">{r.sti}</span> },
                        { navn: "Værket", vis: (r) => <span className="fjv-mono">{r.vaerk}</span> },
                        { navn: "Modelrepoet", vis: (r) => <span className="fjv-mono">{r.model}</span> }]} />
            </Kort>
        </Gitter>
    );
}
