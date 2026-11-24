//-----------------------------------------------------------------------
// Den rene del af fremdriften i "Nyt scenarie" (runde 17, del D, trin 9): hvilket trin man står på, og id'et på det
// kort, et trin hører til. Komponenterne står i forloeb.tsx.
//-----------------------------------------------------------------------

export interface NytTilstand { vaerk: boolean; spoergsmaal: boolean; opsaetning: boolean; bestilt: boolean }
export const NYT_TRIN = ["Værk", "Spørgsmål", "Opsætning", "Bekræft"] as const;

/** Det aktuelle trin (0–3): det første, der ikke er klaret. 4 = parret er bestilt. */
export function nytTrin(t: NytTilstand): number {
    if (!t.vaerk) return 0;
    if (!t.spoergsmaal) return 1;
    if (!t.opsaetning) return 2;
    return t.bestilt ? 4 : 3;
}

/** Id'et på det kort, et trin hører til (NytScenarie sætter det på kortets spalte). */
export const trinId = (i: number) => `nyt-trin-${i + 1}`;

/** Et trins tilstand i forhold til det aktuelle: bæres af tekst og form, ikke kun af farve. */
export const trinTilstand = (i: number, nu: number): "klaret" | "nu" | "senere" => (i < nu ? "klaret" : i === nu ? "nu" : "senere");
