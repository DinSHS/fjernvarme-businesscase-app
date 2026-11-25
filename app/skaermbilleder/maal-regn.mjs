// De rene dele af DOM-målet (maal.mjs): nøgletal af en måling, sammenligning af to målefiler og kravene.
// Ingen browser her — testes med `node --test skaermbilleder/` (maal-regn.test.mjs).

/** Mindste skriftstørrelse for tekst uden for grafer (runde 17, trin 1). */
export const MINDSTE_SKRIFT = 12;

/** Andel (0–100, hele procent) af tegnene i `skrift` ({ "11.5": antal tegn, … }), der står under `grænse` px. */
export function andelUnder(skrift, grænse = MINDSTE_SKRIFT) {
    const alle = Object.values(skrift).reduce((a, v) => a + v, 0);
    if (alle === 0) return 0;
    const små = Object.entries(skrift).filter(([px]) => Number(px) < grænse).reduce((a, [, v]) => a + v, 0);
    // Rundes OP, så ét tegn under grænsen ikke forsvinder som 0 %: kravet er 0, ikke "næsten 0".
    return Math.ceil((100 * små) / alle);
}

/** Nøgletallene af én sides måling — det, der sammenlignes før og efter. */
export function noegletal(m) {
    return {
        hoejde: m.hojde,
        under12: andelUnder(m.skrift),
        mindste: Math.min(...Object.keys(m.skrift).map(Number)),
        under24: m.under24,
        under44: m.under44,
        maal: m.antalMaal,
        tegnPrLinje: m.maksTegnPrLinje,
        brudteCeller: m.brudteCeller ?? null,
        overloeb: m.overloeb ?? null,
    };
}

/** Én linje pr. side og nøgletal, der har ændret sig: [side, nøgletal, før, efter]. Sider, der kun findes i den ene, meldes. */
export function sammenlign(foer, efter) {
    const ud = [];
    for (const side of new Set([...Object.keys(foer), ...Object.keys(efter)])) {
        if (!foer[side] || !efter[side]) { ud.push([side, "side", foer[side] ? "målt" : "–", efter[side] ? "målt" : "–"]); continue; }
        const a = noegletal(foer[side]), b = noegletal(efter[side]);
        for (const k of Object.keys(a)) if (a[k] !== b[k] && a[k] !== null && b[k] !== null) ud.push([side, k, a[k], b[k]]);
    }
    return ud;
}

/**
 * Kravene, en måling skal holde (tom liste = holdt). De er bevidst få og målbare:
 *   K1 ingen tekst under 12 px uden for grafer
 *   K2 ingen kort tal-, dato- eller kodecelle over flere linjer
 *   K3 ingen vandret rul på siden
 *   K4 på touch (390 px) er ingen kontrol lavere end 40 px — hver knap i et segment tæller for sig (runde 17, review:
 *      før blev segmentets ramme på 40 px målt, mens knapperne i den var 34 px)
 *   K5 ved 1440 px ruller ingen tabel vandret i sin ramme (runde 17, del E, B2). K3 ser det ikke: dokumentet er ikke
 *      bredere, det er rammen, der ruller. Kravet gælder demo-installationen; mod værst tænkelige data må en tabel rulle
 *      (kør da uden --krav). Telefonens stablede tabeller måles af layout.mjs R7.
 *   K6 intet klikmål under 24 × 24 px (WCAG 2.5.8; runde 17, del E, B4). Undtagelserne står i maal.mjs: et link i løbende
 *      tekst, et felt i en etiket på mindst 24 × 24 px og et visuelt skjult element.
 */
export function brud(maaling) {
    const ud = [];
    for (const [side, m] of Object.entries(maaling)) {
        const små = Object.entries(m.skrift).filter(([px]) => Number(px) < MINDSTE_SKRIFT);
        if (små.length) ud.push(`${side}: K1 tekst under ${MINDSTE_SKRIFT} px (${små.map(([px, n]) => `${px} px: ${n} tegn`).join(", ")})${m.smaaEks?.length ? " fx " + m.smaaEks.slice(0, 3).join(" | ") : ""}`);
        if (m.brudteCeller) ud.push(`${side}: K2 ${m.brudteCeller} korte celler over flere linjer, fx ${(m.brudteEks ?? []).slice(0, 3).join(" | ")}`);
        if (m.overloeb) ud.push(`${side}: K3 vandret rul (${m.overloeb} px bredere end vinduet)`);
        // K4 gælder touch-målingen (siderne hedder "<navn>@<bredde>"; 390 px er telefonen). Ved mus er kontrolhøjden 32 px.
        if (m.under24) ud.push(`${side}: K6 ${m.under24} klikmål under 24 px, fx ${(m.under24eks ?? []).slice(0, 3).join(" | ")}`);
        if (/@1440$/.test(side) && m.tabellerDerRuller) ud.push(`${side}: K5 ${m.tabellerDerRuller} ${m.tabellerDerRuller === 1 ? "tabel ruller" : "tabeller ruller"} vandret i sin ramme`);
        if (/@390$/.test(side) && m.kontrollerUnder40) ud.push(`${side}: K4 ${m.kontrollerUnder40} kontroller under 40 px på touch, fx ${(m.kontrollerUnder40eks ?? []).slice(0, 3).join(" | ")}`);
    }
    return ud;
}
