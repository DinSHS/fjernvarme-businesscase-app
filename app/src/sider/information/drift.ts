//-----------------------------------------------------------------------
// Driftsforhold: kapacitetens udløb (når installationen har oplyst det) og hvilke versioner af kode og data kørslerne er regnet med.
// Ren logik — ingen React.
//-----------------------------------------------------------------------

import type { FjvSchema } from "../../../rayfin/data/schema";
import { dageMellem } from "./tal";

type Koersel = FjvSchema["Koersel"];

/** En kapacitet med en udløbsdag — installationens egen oplysning. */
export interface Kapacitet { navn: string; udloeb: Date }

/**
 * Installationens kapacitet, eller `null`, når der ingen udløbsdag er oplyst (runde 16, punkt 3).
 *
 * Før stod én installations prøvekapacitet — navn, start og udløbsdag — som konstanter her, så enhver kopi af appen
 * (også den lokale udgave, der regner på egen maskine) fortalte, at "regnekapaciteten udløber" den dag. Nu kommer
 * værdierne fra `@/backend/installation` (Fabric: påført lokalt af `scripts/installation.py paafoer` fra
 * config/installation.json › kapacitet; lokal udgave: altid tomme). Uden en gyldig dato (ÅÅÅÅ-MM-DD, en dag der
 * findes) er der intet at vise, og siden tier: en skrivefejl må ikke blive til en opdigtet udløbsdag.
 */
export function kapacitet(navn: string, udloeb: string): Kapacitet | null {
    const dato = udloeb.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dato)) return null;
    const d = new Date(`${dato}T00:00:00Z`);
    // "2031-02-30" bliver ellers til 2. marts: kræv, at datoen læses tilbage, som den blev skrevet.
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== dato) return null;
    return { navn: navn.trim(), udloeb: d };
}

const MAANEDER = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
/** "15. marts 2031" (UTC — datoen er en kalenderdag, ikke et tidspunkt). */
export function udloebsdag(k: Kapacitet): string {
    return `${k.udloeb.getUTCDate()}. ${MAANEDER[k.udloeb.getUTCMonth()]} ${k.udloeb.getUTCFullYear()}`;
}

export function dageTilUdloeb(nu: Date, k: Kapacitet): number {
    return dageMellem(nu, k.udloeb);
}

/** "Kapaciteten udløber om 52 dage (15. marts 2031)." / "…udløb for 2 dage siden …". */
export function udloebsTekst(nu: Date, k: Kapacitet): string {
    const d = dageTilUdloeb(nu, k), dag = udloebsdag(k);
    if (d > 1) return `Kapaciteten udløber om ${d} dage (${dag}).`;
    if (d === 1) return `Kapaciteten udløber i morgen (${dag}).`;
    if (d === 0) return `Kapaciteten udløber i dag (${dag}).`;
    return `Kapaciteten udløb for ${-d} ${d === -1 ? "dag" : "dage"} siden (${dag}) — nye kørsler kan ikke regnes, før workspacet er flyttet til en kapacitet, der ikke er udløbet.`;
}

export interface Version { model: string; data: string; antal: number; seneste: Date | undefined }

const kort = (sha: string | null | undefined) => (sha ? sha.slice(0, 7) : "ukendt");
export { kort as kortSha };

/** Kørsler grupperet på (modelcommit, df-data-commit) — kun kørsler, der kom så langt, at de gemte versionerne. */
export function versioner(koersler: readonly Koersel[]): Version[] {
    const m = new Map<string, Version>();
    for (const k of koersler) {
        if (!k.model_commit && !k.data_commit) continue;
        const nøgle = `${k.model_commit ?? ""}|${k.data_commit ?? ""}`;
        const v = m.get(nøgle) ?? { model: k.model_commit ?? "", data: k.data_commit ?? "", antal: 0, seneste: undefined };
        v.antal++;
        const t = k.afsluttet ?? k.bestilt;
        if (t && (!v.seneste || new Date(t) > v.seneste)) v.seneste = new Date(t);
        m.set(nøgle, v);
    }
    return [...m.values()].sort((a, b) => (b.seneste?.getTime() ?? 0) - (a.seneste?.getTime() ?? 0));
}

/** Hvor mange kørsler regner nu (højst én ad gangen), og hvor mange venter? */
export function koeoversigt(koersler: readonly Koersel[]): { regner: number; venter: number } {
    const regner = koersler.filter((k) => k.status === "startet" || k.status === "koerer" || k.status === "indlaeser").length;
    const venter = koersler.filter((k) => k.status === "koe").length;
    return { regner, venter };
}
