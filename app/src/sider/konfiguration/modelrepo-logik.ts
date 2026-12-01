//-----------------------------------------------------------------------
// Logikken bag kortet "Modelrepoet" og feltkilderne (runde 8, fv-trofast). Ren, testet (modelrepo.spec.ts).
//-----------------------------------------------------------------------

import { createContext } from "react";
import { afdrift, harAfdrift, kildeMedCommit, koerselskilde, SPEJL_COMMIT, spejlcase, type Afdrift, type Spejlcase } from "@/lib/modelspejl";

export { afdrift, harAfdrift };
export const kort = (s: string | null | undefined) => (s ?? "").slice(0, 7);

/** Feltets værdikilde i modelrepoet: "cases/andeby.yaml:184 @ 939228a" — eller at værket afviger fra den. */
export function vaerdikilde(rod: string, sti: string, vaerdi_json: string): string | undefined {
    const c = spejlcase(rod);
    const b = c?.blade[sti];
    if (!c || !b) return undefined;
    return b[0] === vaerdi_json ? `Værdien: ${c.fil}:${b[1]} @ ${kort(SPEJL_COMMIT)}`
        : `Modelrepoet har ${b[0]} (${c.fil}:${b[1]} @ ${kort(SPEJL_COMMIT)}); værket afviger`;
}

/** Leveres af værkssiden; FeltListe viser kilden under hvert felt. */
export const VaerdikildeKontekst = createContext<(sti: string, vaerdi_json: string) => string | undefined>(() => undefined);

/**
 * Standardkørslen, når casefilen allerede er nævnt i budskabet: "casen" i stedet for filnavnet igen. Runde 19: filnavnet
 * stod tre gange i samme budskab; kørslen henviser til linjen i casefilen, når kilden er den. Runde 20: det gælder alle
 * grene, også kopier, rettede værker og en sprunget sammenligning, for metalinjen står i sidens hoved.
 */
function koerselICasen(c: Spejlcase): string {
    const s = c.standard;
    if (!s) return "Egen antagelse: modelrepoet angiver ingen kørsel af casen, så appen kører uden balancemarked og med syntetisk varmelast, indtil du vælger andet.";
    const kilde = s.kilde.startsWith(`${c.fil}:`) ? `linje ${s.kilde.slice(c.fil.length + 1)}` : kildeMedCommit(s.kilde);
    return `Modelrepoet kører casen ${s.med_balancering ? "med" : "uden"} balancemarked og med ${s.heat_csv ? `målt varmelast ${s.heat_csv}` : "syntetisk varmelast"} (${kilde}).`;
}

/** Budskabet for metalinjen: casefilen (fil @ commit) og "egen antagelse" står højst én gang. Rent, testet. */
export function modelrepoBudskab(vaerk: { kode: string; kilde: string; revision: number; repo_commit?: string | null }, a: Afdrift | undefined, rod: string): string {
    const c = spejlcase(rod);
    if (!c) return koerselskilde(rod);
    if (vaerk.kilde !== "repo") return `Kopi af ${c.fil} @ ${kort(SPEJL_COMMIT)}; værdierne er værkets egne. ${koerselICasen(c)}`;
    // K8 F3: en lighedserklæring kræver en gennemført sammenligning; uden den siges det.
    if (!a) return `Værket kunne ikke sammenlignes med ${c.fil} @ ${kort(SPEJL_COMMIT)} (værdierne er ikke hentet). ${koerselICasen(c)}`;
    const antal = a.afviger.length + a.mangler.length + a.ekstra.length;
    if (vaerk.revision > 1) {
        return `Værket er rettet i appen (revision ${vaerk.revision}): ${antal === 0 ? `alle felter er stadig ens med ${c.fil} @ ${kort(SPEJL_COMMIT)}`
            : `${antal} ${antal === 1 ? "felt afviger" : "felter afviger"} fra ${c.fil} @ ${kort(SPEJL_COMMIT)}`}; rettelser beskyttes mod genimport, `
            + `se revisionsloggen. ${koerselICasen(c)}`;
    }
    if (!harAfdrift(a)) {
        const gl = a.gammelCommit ? ` (importeret ved ${kort(vaerk.repo_commit)}; værdierne er de samme)` : "";
        return `Værket svarer felt for felt til ${c.fil} @ ${kort(SPEJL_COMMIT)}${gl}. ${koerselICasen(c)}`;
    }
    const dele = [
        a.gammelCommit ? `importeret ved ${kort(vaerk.repo_commit)}, men appen kører modelversion ${kort(SPEJL_COMMIT)}` : undefined,
        a.afviger.length ? `${a.afviger.length} ${a.afviger.length === 1 ? "felt afviger" : "felter afviger"} fra ${c.fil} @ ${kort(SPEJL_COMMIT)}` : undefined,
        a.mangler.length ? `${a.mangler.length} mangler` : undefined,
        a.ekstra.length ? `${a.ekstra.length} findes ikke længere i casen` : undefined,
    ].filter(Boolean);
    return `Værket følger ikke modelrepoet: ${dele.join("; ")}. Genimportér værkerne (Fabric: notebooken fjv_importer_vaerker; lokal udgave: --demo).`;
}

