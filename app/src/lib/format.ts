//-----------------------------------------------------------------------
// Danske (da-DK) formatterere for tal, procenter og datoer.
//-----------------------------------------------------------------------

const int0 = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 0 });

function dec(v: number, d: number): string {
    return new Intl.NumberFormat("da-DK", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
    }).format(v);
}

/** Full integer with da-DK thousands separators, e.g. 168089 → "168.089". */
/**
 * Antal med navneord i ental eller flertal: "1 reference", "0 referencer", "2 referencer" (runde 17, del E, B3: indledningerne
 * skrev »1 referencer« og »1 enkeltkørsler«). Tallet står uden tusindtalsskilletegn — det er små antal.
 */
export function flertal(n: number, ental: string, flere: string): string {
    return `${n} ${n === 1 ? ental : flere}`;
}

export function tal(v: number): string {
    return int0.format(Math.round(v));
}

/** Compact magnitude in Danish, e.g. 19006002 → "19,0 mio.", 168089 → "168 t.". */
export function kompakt(v: number): string {
    const a = Math.abs(v);
    if (a >= 1_000_000_000) return dec(v / 1_000_000_000, 1) + " mia.";
    if (a >= 1_000_000) return dec(v / 1_000_000, 1) + " mio.";
    if (a >= 10_000) return int0.format(Math.round(v / 1_000)) + " t.";
    return int0.format(Math.round(v));
}

/** Compact kroner, e.g. 19006002 → "19,0 mio. kr.". */
export function kr(v: number): string {
    return kompakt(v) + " kr.";
}

/** Signed percent, e.g. 0.081 → "+8,1 %", -0.02 → "−2,0 %". */
export function pct(v: number): string {
    const sign = v > 0 ? "+" : v < 0 ? "−" : "";
    return sign + dec(Math.abs(v) * 100, 1) + " %";
}

/** Unsigned percent, e.g. 0.025 → "2,5 %". */
export function procent(v: number): string {
    return dec(v * 100, 1) + " %";
}

/**
 * Dato fra modellen, fx "2025-10-13T00:00:00" → "13-10-2025".
 * Læses fra strengens egne cifre og IKKE via `new Date()`: modellens datoer er
 * uden zone, og en zone-konvertering kan flytte dem en dag (denne maskine kører UTC).
 */
export function modelDato(v: string | null | undefined): string {
    const m = v ? /^(\d{4})-(\d{2})-(\d{2})/.exec(v) : null;
    return m ? `${m[3]}-${m[2]}-${m[1]}` : "–";
}

/**
 * Er værdien en kort tekst, der kun er et tal, en dato eller en periode (evt. med enhed)? Så må den ikke deles over to
 * linjer: "0,109" og "%" på hver sin linje kan læses som to tal (målt i Referencetal, runde 17). Samme regel som
 * DOM-målets krav K2 (skaermbilleder/maal.mjs). Over 28 tegn er det løbende tekst, som skal kunne ombrydes.
 */
const UDELT = /^(ca\. )?[\d\s.,:%+−–/-]*\d[\d\s.,:%+−–/-]*( ?[%a-zA-ZæøåÆØÅ³°./]{1,8}){0,2}$/;
/** En dato eller periode skrevet med månedsnavn: "2. marts–23. juni 2026", "jul 2025–jun 2026". Kun månedsnavne tæller som ord. */
const MAANED = "(?:jan(?:uar)?|feb(?:ruar)?|mar(?:ts)?|apr(?:il)?|maj|juni?|juli?|aug(?:ust)?|sep(?:tember)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const DATO = new RegExp(`^(?:[\\d.,:]+|${MAANED})(?:[\\s\\u2013-]+(?:[\\d.,:]+|${MAANED})|[\\u2013-](?:[\\d.,:]+|${MAANED}))*$`, "i");
export function erUdelt(v: string): boolean {
    return v.length > 0 && v.length <= 28 && /\d/.test(v) && (UDELT.test(v) || DATO.test(v));
}

/** Tidspunkt fra databasen (UTC med zone) vist i brugerens lokale tid, fx "13-10-2026 09.12". */
export function tidspunkt(v: Date | string | null | undefined): string {
    if (!v) return "–";
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return "–";
    return d.toLocaleString("da-DK", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
