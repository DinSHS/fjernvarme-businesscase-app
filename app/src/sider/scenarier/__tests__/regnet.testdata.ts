// Testdata (runde 17, del G): kørsler af Andeby, hvis frosne input er præcis det, *Nyt scenarie* vil fryse for et
// spørgsmål — så siden kan finde en genbrugelig reference (trin 2) og et færdigt par, der er regnet før (trin 7).
//
// Det frosne input regnes med sidens egne funktioner (bygPar, anvendVarmelast, frossetRækker) og standardvalgene: værkets
// første mulighed for hvert valg, modelrepoets kørsel af casen for balancemarked og varmelast, ingen tidsserier.
import { MODELSPEJL } from "@/lib/modelspejl.data";
import { modelKoersel } from "@/lib/modelspejl";
import type { Koersel } from "../../../../rayfin/data/Koersel";
import { bygPar, frossetRækker, PINS, STRAMT_GAB, type InputRad, type Scenariefelter } from "../logik";
import { periodeFelter, periodeFraRute } from "../nyt-rute";
import { anvendVarmelast, standardVarmelastvalg, varmelastMuligheder } from "../varmelast";
import { KNAPPER } from "../viden.data";

export const PARAMETRE = Object.entries(MODELSPEJL.cases.andeby.blade).map(([sti, [v]]) => ({ sti, vaerdi_json: v }));
export const BLADE = new Map(PARAMETRE.map((p) => [p.sti, p.vaerdi_json]));
export const PINS_NU = { model_commit: "90fb16e", data_commit: "106b9fc" };

/** Det frosne input (uden værkets rækker), som siden vil give referencen og scenariet for `knapId` i `periode`. */
export function frosneSider(knapId: string, periode = "vinter", medBal?: boolean): { reference: InputRad[]; scenarie: InputRad[] } {
    const knap = KNAPPER.find((k) => k.id === knapId)!;
    const mk = modelKoersel("andeby");
    const p = bygPar(knap, BLADE, {}, {}, medBal ?? mk?.med_balancering ?? false);
    const valg = standardVarmelastvalg(mk, [], varmelastMuligheder([], "andeby"));
    anvendVarmelast(p, valg, valg, []);
    const pf = periodeFelter(periodeFraRute(periode).valg);
    const fælles = { periode_start: pf.start, periode_slut: pf.slut, ...STRAMT_GAB, tidsgraense_s: null };
    const rækker = (f: typeof p.reference) => frossetRækker(f.aendringer, { ...fælles, ...f.felter } as Scenariefelter, BLADE, []);
    const pins: InputRad[] = PINS.map((sti, i) => ({ kilde: "scenarie", sti, vaerdi_json: JSON.stringify(i ? PINS_NU.data_commit : PINS_NU.model_commit) }));
    return { reference: [...rækker(p.reference), ...pins], scenarie: [...rækker(p.scenarie), ...pins] };
}

let n = 0;
/** En kørsel af Andeby (revision 1) med stramt gab og dagens pins. */
export function andebyKoersel(over: Partial<Koersel> = {}): Koersel {
    n++;
    return {
        id: `k${n}`, scenarie_id: `s${n}`, vaerk_id: "v1", vaerk_revision: 1, status: "faerdig", solve_status: "optimal", oploesning: "1h",
        oensket_rel_gap: STRAMT_GAB.mip_rel_gap, oensket_abs_gap: STRAMT_GAB.mip_abs_gap, ...PINS_NU,
        bestilt: new Date(Date.UTC(2026, 10, 24, 10, n)), afsluttet: new Date(Date.UTC(2026, 10, 24, 10, n + 1)), bestilt_af: "a@example.org",
        ...over,
    } as Koersel;
}
