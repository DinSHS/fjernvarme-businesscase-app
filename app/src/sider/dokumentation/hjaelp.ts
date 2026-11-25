//-----------------------------------------------------------------------
// Hjælpere (hooks og rene funktioner) til Dokumentation og Information. Ligger for sig selv, fordi en fil med både
// komponenter og hjælpere ikke kan genindlæses hurtigt under udvikling (react-refresh).
//-----------------------------------------------------------------------

import { useEffect, useMemo, useState } from "react";
import type { Hentet } from "@/lib/data/hooks";
import { ANKER_PREFIX, parsMarkdown, type Blok } from "./markdown/parse";
import { useTekst } from "./tekster";

/** Er viewporten mindst `px` bred? (CSS-brudpunktet for gitteret er 900 px.) Uden matchMedia (jsdom) regnes den som bred. */
export function useMinBredde(px = 900): boolean {
    const mq = typeof window !== "undefined" && typeof window.matchMedia === "function" ? `(min-width: ${px}px)` : null;
    const [bred, setBred] = useState(() => (mq ? window.matchMedia(mq).matches : true));
    useEffect(() => {
        if (!mq) return;
        const m = window.matchMedia(mq);
        const l = () => setBred(m.matches);
        m.addEventListener("change", l);
        l();
        return () => m.removeEventListener("change", l);
    }, [mq]);
    return bred;
}

/**
 * Det afsnit, man læser (runde 17, trin 10; I8: indholdslisten viste ikke, hvor i dokumentet man var): det sidste,
 * hvis overskrift er nået `graense` px fra vinduets top (under kontekstlinjen). Før første overskrift: den første.
 *
 * Nær bunden (del E, Codex P3.3): de sidste overskrifter kan aldrig nå grænsen — der er ikke mere side at rulle. Målt: et
 * klik på »Output« rullede til bunden, overskriften stod ved y = 258 px, og det forrige afsnit var stadig markeret.
 * `bund` giver vinduets højde og `rest`, de px der er tilbage at rulle. I den sidste skærmfuld flytter grænsen sig
 * gradvist ned til vinduets bund, så hvert afsnit får sin tur. I den sidste skærmfuld vinder `valgt` (afsnittet fra
 * adressen), så længe dets overskrift er synlig: den, der lige har trykket på et afsnit nær bunden, skal se DET markeret
 * (målt i Chrome efter første udgave af reglen: et tryk på tredjesidste afsnit markerede det sidste).
 */
export function aktivtAfsnit(toppe: readonly { id: string; top: number }[], graense: number, bund?: { vindue: number; rest: number; valgt?: string }): string | undefined {
    let eff = graense;
    if (bund && bund.rest < bund.vindue) {
        const rest = Math.max(0, bund.rest);
        if (bund.valgt) {
            const v = toppe.find((t) => t.id === bund.valgt);
            if (v && v.top >= 0 && v.top < bund.vindue) return v.id;
        }
        eff = graense + (bund.vindue - graense) * (1 - rest / bund.vindue);
    }
    let ud = toppe[0]?.id;
    for (const t of toppe) if (t.top <= eff) ud = t.id;
    return ud;
}

/** Følger rullet og giver id'et på det afsnit, man læser. Overskrifterne findes på `prefix + id`; `valgt` er adressens afsnit. */
export function useAktivtAfsnit(ider: readonly string[], klar: boolean, prefix: string = ANKER_PREFIX, valgt?: string): string | undefined {
    const [aktivt, setAktivt] = useState<string | undefined>(undefined);
    const noegle = ider.join("\n");
    useEffect(() => {
        if (!klar || !noegle || typeof window === "undefined") return;
        const liste = noegle.split("\n");
        let ramme = 0;
        // Adressens anker vinder kun, indtil brugeren selv ruller (del F, Codex P3.4: efter et klik på et afsnit nær bunden
        // og 32 px rul stod det klikkede afsnit stadig markeret, selv om de to næste overskrifter var synlige). Ankerets
        // rulleposition aflæses ved første måling — rulningen til ankeret er sket da (useRulTilAnker, uden blød rulning) —
        // og flytter siden sig mere end 2 px derfra, gælder rullepositionen alene.
        let ankerY: number | null = null, ankerGaelder = valgt !== undefined;
        const maal = () => {
            ramme = 0;
            if (ankerGaelder) {
                if (ankerY === null) ankerY = window.scrollY;
                else if (Math.abs(window.scrollY - ankerY) > 2) ankerGaelder = false;
            }
            const toppe = liste.flatMap((id) => { const el = document.getElementById(prefix + id); return el ? [{ id, top: el.getBoundingClientRect().top }] : []; });
            // 76 px = kontekstlinjen (44) + rulmargenen (16) + lidt luft, så et afsnit, der lige er rullet til, er det aktuelle.
            const rod = document.documentElement;
            setAktivt(aktivtAfsnit(toppe, 76, { vindue: window.innerHeight, rest: rod.scrollHeight - window.innerHeight - window.scrollY, valgt: ankerGaelder ? valgt : undefined }));
        };
        const ved = () => { if (!ramme) ramme = window.requestAnimationFrame(maal); };
        ved();
        window.addEventListener("scroll", ved, { passive: true });
        window.addEventListener("resize", ved);
        return () => { window.removeEventListener("scroll", ved); window.removeEventListener("resize", ved); if (ramme) window.cancelAnimationFrame(ramme); };
    }, [noegle, klar, prefix, valgt]);
    return aktivt;
}

/**
 * Ruller til et anker (eller til toppen), når teksten er klar. Hash-routing bruger sit eget `#`, så browseren
 * ruller ikke af sig selv til et `#anker` efter ruten — det gør vi.
 */
export function useRulTilAnker(anker: string | undefined, nøgle: string, klar: boolean, prefix: string = ANKER_PREFIX): void {
    useEffect(() => {
        if (!klar) return;
        const el = anker ? document.getElementById(prefix + anker) : null;
        if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "start" });
        else if (typeof window.scrollTo === "function") window.scrollTo(0, 0);
    }, [anker, nøgle, klar, prefix]);
}

/** "dokumentation/readme#helår" -> ["readme", "helår"]. Ankeret står efter ruteleddets egen `#`. */
export function delAnker(led: string | undefined): [string | undefined, string | undefined] {
    if (!led) return [undefined, undefined];
    const i = led.indexOf("#");
    if (i < 0) return [led, undefined];
    return [led.slice(0, i) || undefined, led.slice(i + 1) || undefined];
}

/** Indlæser og parser en bundtet markdowntekst; formen er en `Hentet`, så `DataTilstand` kan bruges. */
export function useMarkdown(rel: string | undefined): Hentet<{ blokke: Blok[]; tekst: string }> & { tekst?: string } {
    const t = useTekst(rel);
    const data = useMemo(() => (t.tekst === undefined ? undefined : { tekst: t.tekst, blokke: parsMarkdown(t.tekst) }), [t.tekst]);
    return { data, fejl: t.fejl, indlæser: !data && !t.fejl, genindlæs: () => {}, tekst: t.tekst };
}
