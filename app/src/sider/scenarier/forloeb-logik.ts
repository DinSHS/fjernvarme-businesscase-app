//-----------------------------------------------------------------------
// Den rene del af en kørsels forløb (runde 17, del D, trin 9): et trins tilstand i forhold til det aktuelle. Komponenten
// står i forloeb.tsx. Trinlinjen (Værk › Spørgsmål › Opsætning › Bekræft) er fjernet i del G, trin 5: fire trin for én
// beslutning, og den styrede intet (UX-gennemgangens fund 3).
//-----------------------------------------------------------------------

/** Et trins tilstand i forhold til det aktuelle: bæres af tekst og form, ikke kun af farve. */
export const trinTilstand = (i: number, nu: number): "klaret" | "nu" | "senere" => (i < nu ? "klaret" : i === nu ? "nu" : "senere");
