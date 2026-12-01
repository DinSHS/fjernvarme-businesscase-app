//-----------------------------------------------------------------------
// React-hooks over databasen — den API sideagenterne bygger på (se AGENTS.md).
//
// Hver hook: { data, fejl, indlæser, genindlæs }. Data er normaliseret og
// komplet (pagineret). En hook med et tomt id (undefined) henter ingenting.
// Ingen hook poller — undtagen useKoerselStatus, og kun efter §6-reglen.
//-----------------------------------------------------------------------

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FjvSchema } from "../../../rayfin/data/schema";
import { berigFejl } from "@/backend/fejl";
import { læs, læsÉn } from "./laes";
import { POLL_MS, erAktiv } from "./koersel-status";
import { useOpdateringsVersion } from "./opdatering";
import { hentDmiTemperatur, hentKildeYaml, hentTidsserie } from "./skriv";
import { læsTimer, timedeleAntal } from "./timedele";
import { MOTOR_ID } from "../../../rayfin/data/fjv.constants";

export interface Hentet<T> {
    /** Seneste svar for denne nøgle. Under en genindlæsning vises det forrige svar, til det nye er der. */
    data: T | undefined;
    fejl: Error | undefined;
    indlæser: boolean;
    genindlæs: () => void;
}

interface Svar<T> { stempel: string; data?: T; fejl?: Error }

/**
 * Generisk: henter med `hent` når `nøgle` ændres, når der trykkes "Opdatér"
 * (`opdaterAlt`), eller når `genindlæs()` kaldes; `nøgle = null` = hent ikke.
 * Et svar der kommer efter, at nøglen er skiftet, kasseres.
 */
export function useHent<T>(nøgle: string | null, hent: () => Promise<T>): Hentet<T> {
    const version = useOpdateringsVersion();
    const [runde, setRunde] = useState(0);
    const [svar, setSvar] = useState<Svar<T> & { nøgle: string | null }>({ stempel: "", nøgle: null });
    const hentRef = useRef(hent);
    useEffect(() => { hentRef.current = hent; });

    const stempel = `${nøgle}|${version}|${runde}`;
    useEffect(() => {
        if (nøgle === null) return;
        let annulleret = false;
        hentRef.current().then(
            (data) => { if (!annulleret) setSvar({ stempel, nøgle, data }); },
            async (e) => { const fejl = await berigFejl(e); if (!annulleret) setSvar({ stempel, nøgle, fejl }); },
        );
        return () => { annulleret = true; };
    }, [nøgle, stempel]);

    const genindlæs = useCallback(() => setRunde((r) => r + 1), []);
    const sammeNøgle = nøgle !== null && svar.nøgle === nøgle;
    return {
        data: sammeNøgle ? svar.data : undefined,
        fejl: sammeNøgle && svar.stempel === stempel ? svar.fejl : undefined,
        indlæser: nøgle !== null && svar.stempel !== stempel,
        genindlæs,
    };
}

type R<E extends keyof FjvSchema> = FjvSchema[E];

// ------------------------------------------------------------------ værker

export function useVaerker(medArkiverede = false): Hentet<R<"Vaerk">[]> {
    return useHent(`vaerker:${medArkiverede}`, () =>
        læs("Vaerk", { filter: medArkiverede ? undefined : { arkiveret: { eq: false } }, sortering: { navn: "asc" } }));
}

export function useVaerk(id: string | undefined): Hentet<R<"Vaerk"> | null> {
    return useHent(id ? `vaerk:${id}` : null, () => læsÉn("Vaerk", id!));
}

/** Alle værkets blade, i kildefilens rækkefølge. */
export function useVaerkParametre(vaerkId: string | undefined): Hentet<R<"VaerkParameter">[]> {
    return useHent(vaerkId ? `parametre:${vaerkId}` : null, () =>
        læs("VaerkParameter", { filter: { vaerk_id: { eq: vaerkId } }, sortering: { raekkefoelge: "asc" } }));
}

/** Revisionsloggen, nyeste først. */
export function useAendringslog(vaerkId: string | undefined): Hentet<R<"Aendringslog">[]> {
    return useHent(vaerkId ? `log:${vaerkId}` : null, () =>
        læs("Aendringslog", { filter: { vaerk_id: { eq: vaerkId } }, sortering: { tidspunkt: "desc" } }));
}

export function useAendringsanmodninger(vaerkId: string | undefined): Hentet<R<"Aendringsanmodning">[]> {
    return useHent(vaerkId ? `anmodninger:${vaerkId}` : null, () =>
        læs("Aendringsanmodning", { filter: { vaerk_id: { eq: vaerkId } }, sortering: { anmodet: "desc" } }));
}

/** Værkets oprindelige YAML fra lakehouset (via Function). `data.ok === false` + `data.fejl` hvis den ikke findes. */
export function useKildeYaml(vaerkId: string | undefined) {
    return useHent(vaerkId ? `kildeyaml:${vaerkId}` : null, () => hentKildeYaml(vaerkId!));
}

// ------------------------------------------------------------------ tidsserier og værksark (KONTRAKT §6d)

/**
 * Værkets tidsserier (alle statusser), nyeste upload først. `rolle` filtrerer. Højst én er `aktiv` pr. rolle —
 * håndhævet af backend, men læsevejen skal TÅLE to (vis det, som `Afdelingsstamdata`-mønstret).
 */
export function useTidsserier(vaerkId: string | null | undefined, rolle?: "varmelast" | "solprofil"): Hentet<R<"Tidsserie">[]> {
    return useHent(vaerkId ? `tidsserier:${vaerkId}:${rolle ?? "alle"}` : null, () => læs("Tidsserie", {
        filter: { and: [{ vaerk_id: { eq: vaerkId } }, ...(rolle ? [{ rolle: { eq: rolle } }] : [])] },
        sortering: { uploadet: "desc" },
    }));
}

/**
 * Tidsserier efter id (fx de frosne `_koersel.tidsserie.<rolle>.id` i et sæt kørsler). Tom liste = intet kald.
 * En slettet række mangler bare i svaret — vis da det frosne sha256. (fv-analyse2, ønske 2.)
 */
export function useTidsserierEfterId(ider: readonly string[]): Hentet<R<"Tidsserie">[]> {
    const ids = [...new Set(ider)].sort();
    return useHent(ids.length ? `tidsserier-id:${ids.join(",")}` : null, async () => {
        const ud: R<"Tidsserie">[] = [];
        for (const del of iBidder(ids)) ud.push(...await læs("Tidsserie", { filter: { or: del.map((id) => ({ id: { eq: id } })) } }));
        return ud;
    });
}

export function useTidsserie(id: string | null | undefined): Hentet<R<"Tidsserie"> | null> {
    return useHent(id ? `tidsserie:${id}` : null, () => læsÉn("Tidsserie", id!));
}

/** En GYLDIG tidsseries værdier (Function `hentTidsserie`): `{ ok, start, oploesning, vaerdier }`, null i huller. */
export function useTidsseriedata(id: string | null | undefined, vindue: { fra?: string; til?: string } = {}) {
    return useHent(id ? `tidsseriedata:${id}:${vindue.fra ?? ""}:${vindue.til ?? ""}` : null, () => hentTidsserie(id!, vindue));
}

/** DMI-temperatur (rå, hour_utc) for et område og en periode (ÅÅÅÅ-MM-DD, højst 366 døgn) — til målt mod syntetisk. */
export function useDmiTemperatur(omraade: string | null | undefined, fra: string | null | undefined, til: string | null | undefined, kolonne = "temp_mean_past1h") {
    return useHent(omraade && fra && til ? `dmi:${omraade}:${fra}:${til}:${kolonne}` : null, () => hentDmiTemperatur(omraade!, fra!, til!, kolonne));
}

/** Værksark-importer, nyeste først. */
export function useVaerksarkimporter(): Hentet<R<"Vaerksarkimport">[]> {
    return useHent("vaerksarkimporter", () => læs("Vaerksarkimport", { sortering: { uploadet: "desc" } }));
}

export function useVaerksarkimport(id: string | null | undefined): Hentet<R<"Vaerksarkimport"> | null> {
    return useHent(id ? `vaerksarkimport:${id}` : null, () => læsÉn("Vaerksarkimport", id!));
}

// ------------------------------------------------------------------ scenarier

export function useScenarier(vaerkId?: string, medArkiverede = false): Hentet<R<"Scenarie">[]> {
    return useHent(`scenarier:${vaerkId ?? "alle"}:${medArkiverede}`, () => {
        const og = [
            ...(vaerkId ? [{ vaerk_id: { eq: vaerkId } }] : []),
            ...(medArkiverede ? [] : [{ arkiveret: { eq: false } }]),
        ];
        return læs("Scenarie", { filter: og.length ? { and: og } : undefined, sortering: { oprettet: "desc" } });
    });
}

export function useScenarie(id: string | undefined): Hentet<R<"Scenarie"> | null> {
    return useHent(id ? `scenarie:${id}` : null, () => læsÉn("Scenarie", id!));
}

export function useScenarieAendringer(scenarieId: string | undefined): Hentet<R<"ScenarieAendring">[]> {
    return useHent(scenarieId ? `scenarieaendringer:${scenarieId}` : null, () =>
        læs("ScenarieAendring", { filter: { scenarie_id: { eq: scenarieId } }, sortering: { raekkefoelge: "asc" } }));
}

/** Deler en id-liste i bidder, så et OR-filter ikke bliver uendeligt langt. */
function iBidder<T>(xs: readonly T[], n = 50): T[][] {
    const ud: T[][] = [];
    for (let i = 0; i < xs.length; i += n) ud.push(xs.slice(i, i + n));
    return ud;
}

/** Ændringerne for flere scenarier i ét (pagineret) kald pr. 50 id'er. Rækkefølge: raekkefoelge. */
export function useScenarieAendringerFor(scenarieIds: readonly string[] | undefined): Hentet<R<"ScenarieAendring">[]> {
    const ids = scenarieIds ? [...new Set(scenarieIds)].sort() : undefined;
    return useHent(ids ? `scenarieaendringer-for:${ids.join(",")}` : null, async () => {
        const ud: R<"ScenarieAendring">[] = [];
        for (const del of iBidder(ids!)) {
            ud.push(...await læs("ScenarieAendring", { filter: { or: del.map((id) => ({ scenarie_id: { eq: id } })) }, sortering: { raekkefoelge: "asc" } }));
        }
        return ud;
    });
}

/**
 * Alle scenarie-ændringer på et værk (også arkiverede scenarier), parret med deres scenarie — fx til at
 * advare, før en enhed fjernes, som et scenarie stadig slår til/fra eller sætter værdier på.
 */
export function useScenarieAendringerForVaerk(vaerkId: string | undefined): Hentet<{ scenarie: R<"Scenarie">; aendring: R<"ScenarieAendring"> }[]> {
    return useHent(vaerkId ? `scenarieaendringer-vaerk:${vaerkId}` : null, async () => {
        const scenarier = await læs("Scenarie", { filter: { vaerk_id: { eq: vaerkId } } });
        const efterId = new Map(scenarier.map((s) => [s.id, s]));
        const ud: { scenarie: R<"Scenarie">; aendring: R<"ScenarieAendring"> }[] = [];
        for (const del of iBidder(scenarier.map((s) => s.id))) {
            for (const a of await læs("ScenarieAendring", { filter: { or: del.map((id) => ({ scenarie_id: { eq: id } })) } })) {
                const s = efterId.get(a.scenarie_id);
                if (s) ud.push({ scenarie: s, aendring: a });
            }
        }
        return ud;
    });
}

export interface Objekttal { enheder: number; enhederTil: number; lagre: number; lagreTil: number }

/** Ren optælling af enheder/lagre ud fra blade (testet). En enhed uden `enabled`-blad tæller som slået til. */
export function tælObjekter(blade: readonly Pick<R<"VaerkParameter">, "vaerk_id" | "sektion" | "objekt" | "sti" | "vaerdi_json">[]): Map<string, Objekttal> {
    const objekter = new Map<string, Map<string, { sektion: string; til: boolean }>>();
    for (const b of blade) {
        if ((b.sektion !== "units" && b.sektion !== "storage") || !b.objekt) continue;
        const pr = objekter.get(b.vaerk_id) ?? objekter.set(b.vaerk_id, new Map()).get(b.vaerk_id)!;
        const nøgle = `${b.sektion}:${b.objekt}`;
        const o = pr.get(nøgle) ?? pr.set(nøgle, { sektion: b.sektion, til: true }).get(nøgle)!;
        if (b.sti === `${b.sektion}.${b.objekt}.enabled`) o.til = b.vaerdi_json.trim() !== "false";
    }
    const ud = new Map<string, Objekttal>();
    for (const [v, pr] of objekter) {
        const t: Objekttal = { enheder: 0, enhederTil: 0, lagre: 0, lagreTil: 0 };
        for (const o of pr.values()) {
            if (o.sektion === "units") { t.enheder++; if (o.til) t.enhederTil++; } else { t.lagre++; if (o.til) t.lagreTil++; }
        }
        ud.set(v, t);
    }
    return ud;
}

/** Enheder og lagre pr. værk (til/i alt) for alle værker — ét pagineret kald over units/storage-bladene. */
export function useObjekttal(): Hentet<Map<string, Objekttal>> {
    return useHent("objekttal", async () => tælObjekter(await læs("VaerkParameter", {
        filter: { or: [{ sektion: { eq: "units" } }, { sektion: { eq: "storage" } }] },
    })));
}

// ------------------------------------------------------------------ kørsler

export interface KørselsFilter { vaerkId?: string; scenarieId?: string; status?: string[] }

/** Kørsler, nyeste bestilling først. `null` = hent ikke (fx når der ingen reference er). */
export function useKoersler(filter: KørselsFilter | null = {}): Hentet<R<"Koersel">[]> {
    const f = filter ?? {};
    const nøgle = filter === null ? null : `koersler:${f.vaerkId ?? ""}:${f.scenarieId ?? ""}:${(f.status ?? []).join(",")}`;
    return useHent(nøgle, () => {
        const og = [
            ...(f.vaerkId ? [{ vaerk_id: { eq: f.vaerkId } }] : []),
            ...(f.scenarieId ? [{ scenarie_id: { eq: f.scenarieId } }] : []),
            ...(f.status?.length ? [{ or: f.status.map((s) => ({ status: { eq: s } })) }] : []),
        ];
        return læs("Koersel", { filter: og.length ? { and: og } : undefined, sortering: { bestilt: "desc" } });
    });
}

/**
 * Regnemotorens tilstand (KONTRAKT §6c): de model-/data-pins en NY kørsel vil få frosset, og hvornår et
 * arbejderjob sidst blev startet. `null` før motoren har registreret sig.
 */
export function useMotor(): Hentet<R<"Motor"> | null> {
    return useHent("motor", () => læsÉn("Motor", MOTOR_ID));
}

export function useKoersel(id: string | undefined): Hentet<R<"Koersel"> | null> {
    return useHent(id ? `koersel:${id}` : null, () => læsÉn("Koersel", id!));
}

/** Det frosne input for én kørsel. */
export function useKoerselInput(koerselId: string | undefined): Hentet<R<"KoerselInput">[]> {
    return useHent(koerselId ? `input:${koerselId}` : null, () =>
        læs("KoerselInput", { filter: { koersel_id: { eq: koerselId } }, sortering: { sti: "asc" } }));
}

export function useNoegletal(koerselId: string | undefined): Hentet<R<"KoerselNoegletal">[]> {
    return useHent(koerselId ? `noegletal:${koerselId}` : null, () =>
        læs("KoerselNoegletal", { filter: { koersel_id: { eq: koerselId } } }));
}

/** Månedsrækker inkl. `periode`-rækken (brug den til totaler — summér aldrig viste celler). */
export function useMaaneder(koerselId: string | undefined): Hentet<R<"KoerselMaaned">[]> {
    return useHent(koerselId ? `maaneder:${koerselId}` : null, () =>
        læs("KoerselMaaned", { filter: { koersel_id: { eq: koerselId } }, sortering: { maaned: "asc" } }));
}

/**
 * Intervaldispatch i et vindue [fra, til). ALTID med vindue (KONTRAKT §3.10) —
 * hooken nægter et vindue over 31 døgn, så ingen side kommer til at hente et helt år.
 * Et bredt værks KoerselTimeDel sættes på (runde 14b, `læsTimer`): én vaerdier_json pr. interval.
 */
export const MAKS_VINDUE_DOEGN = 31;
export function useTimer(koersel: Pick<R<"Koersel">, "id" | "manifest_json"> | undefined, fra: Date | undefined, til: Date | undefined): Hentet<R<"KoerselTime">[]> {
    const gyldigt = !!(koersel && fra && til && til > fra);
    const dele = timedeleAntal(koersel?.manifest_json);
    const nøgle = gyldigt ? `timer:${koersel!.id}:${dele}:${fra!.toISOString()}:${til!.toISOString()}` : null;
    return useHent(nøgle, async () => {
        if ((til!.getTime() - fra!.getTime()) / 86_400_000 > MAKS_VINDUE_DOEGN) {
            throw new Error(`Tidsvinduet er for langt (højst ${MAKS_VINDUE_DOEGN} døgn ad gangen).`);
        }
        return læsTimer(koersel!, fra!, til!);
    });
}

// ------------------------------------------------------------------ statusopdatering

const abonnérSynlighed = (l: () => void) => {
    document.addEventListener("visibilitychange", l);
    return () => document.removeEventListener("visibilitychange", l);
};

export function useFaneSynlig(): boolean {
    return useSyncExternalStore(abonnérSynlighed, () => document.visibilityState === "visible", () => true);
}

/**
 * Holder de viste kørsler opdaterede efter §6: genlæser KUN de aktive rækker,
 * højst hvert 20. sekund, kun mens fanen er synlig. Når ingen er aktive,
 * stopper den helt. Returnerer kørslerne med de friske rækker flettet ind.
 *
 * Runde 18 (frontend-review fund 8): en afstemt kopi gælder kun, så længe siden viser SAMME række, som den blev hentet
 * oven på. Genhenter siden listen (Annullér, Opdatér), vinder den nye række — før blev den gamle kopi vist i op til
 * POLL_MS, så "Annullering anmodet" udeblev, og Annullér-knappen stod aktiv. Rækkens objekt sammenlignes, ikke listens:
 * analyser/data.ts sender en ny liste ved hver tegning. Bliver fanen synlig igen (eller skifter de aktive), spørges der
 * med det samme, når der er gået mindst POLL_MS siden sidst — samme loft som skalPolle.
 */
export function useKoerselStatus(koersler: readonly R<"Koersel">[] | undefined): R<"Koersel">[] {
    const [friske, setFriske] = useState<Map<string, { basis: R<"Koersel"> | undefined; ny: R<"Koersel"> }>>(new Map());
    const synlig = useFaneSynlig();
    const viste = useRef(new Map<string, R<"Koersel">>());
    // Opdateres efter hver tegning (ikke under den: react-hooks/refs). Pollen læser den først, når den SENDES.
    useLayoutEffect(() => { viste.current = new Map((koersler ?? []).map((k) => [k.id, k])); });
    const sidst = useRef<number | null>(null);

    const flettet = useMemo(() => (koersler ?? []).map((k) => { const f = friske.get(k.id); return f && f.basis === k ? f.ny : k; }), [koersler, friske]);
    const aktive = useMemo(() => flettet.filter((k) => erAktiv(k.status)).map((k) => k.id), [flettet]);
    const aktivNøgle = aktive.join(",");

    useEffect(() => {
        if (!synlig || !aktivNøgle) return;
        const ids = aktivNøgle.split(",");
        const hent = async () => {
            if (document.visibilityState !== "visible") return;
            sidst.current = Date.now();
            // Basis fanges, når forespørgslen SENDES: genhenter siden rækken, mens svaret er undervejs, er svaret ældre end
            // den nye række og må ikke flettes oven på den.
            const basis = new Map(viste.current);
            try {
                const rækker = await læs("Koersel", { filter: { or: ids.map((id) => ({ id: { eq: id } })) } });
                setFriske((m) => { const n = new Map(m); for (const r of rækker) n.set(r.id, { basis: basis.get(r.id), ny: r }); return n; });
            } catch { /* næste tik prøver igen; fejlen vises ikke som et sidebrud */ }
        };
        // Første gang regnes listen som netop hentet (siden har lige læst den); derefter loftet fra sidste forespørgsel.
        if (sidst.current === null) sidst.current = Date.now();
        else if (Date.now() - sidst.current >= POLL_MS) void hent();
        // setInterval med POLL_MS ER 20-sekunders-loftet; skalPolle (koersel-status.ts) beskriver reglen og er testet.
        const tik = window.setInterval(hent, POLL_MS);
        return () => window.clearInterval(tik);
    }, [synlig, aktivNøgle]);

    return flettet;
}

const INGEN_RAEKKER: ReadonlyMap<string, R<"Koersel">> = new Map();

/**
 * Status for kørsler, man kun kender ID'ET på — fx de to, et par netop har bestilt (runde 17, del E, Codex P2.3).
 *
 * `useKoerselStatus` kan kun holde rækker friske, der allerede er læst. Efter en bestilling kom rækkerne fra værkets
 * kørselsliste; svarede den 503 eller tomt, fandtes id'erne ikke i den, og der kom ALDRIG et statusopslag (målt: »I kø«
 * for begge efter 61 sekunder, 0 opslag). Her spørges der efter id'erne selv: straks, og derefter efter §6 (højst hvert
 * 20. sekund, kun mens fanen er synlig), så længe en af dem er ukendt eller aktiv. Et fejlet opslag prøves igen ved
 * næste tik. Er alle afsluttede, stopper den helt.
 *
 * Svarene anvendes i den rækkefølge, opslagene blev SENDT (del F, Codex P3.1): et langsomt svar fra et ældre opslag kom
 * efter et nyere og flyttede begge kørsler fra »Regner« tilbage til »I kø« (målt i Chrome). Hvert opslag får et
 * løbenummer, og et svar ældre end det sidst anvendte ignoreres — også hen over en ny liste af åbne id'er.
 *
 * Højst ét opslag pr. 20 s (del F, Codex P3.2): når én kørsel blev færdig, ændrede listen af åbne id'er sig, og effekten
 * spurgte STRAKS efter resten (målt: to opslag med 21 ms mellemrum). Tidspunktet for sidste opslag huskes, og en ny
 * liste venter resten af de 20 s.
 */
export function useKoerselStatusAf(ids: readonly string[]): ReadonlyMap<string, R<"Koersel">> {
    const [raekker, setRaekker] = useState<ReadonlyMap<string, R<"Koersel">>>(INGEN_RAEKKER);
    const synlig = useFaneSynlig();
    const loebenr = useRef({ sendt: 0, anvendt: 0 });
    const sidstSendt = useRef<number | null>(null);
    // De id'er, der stadig skal spørges efter: ukendte og aktive.
    const aabne = ids.filter((id) => { const r = raekker.get(id); return !r || erAktiv(r.status); }).join(",");

    useEffect(() => {
        if (!synlig || !aabne) return;
        const liste = aabne.split(",");
        let monteret = true;
        const hent = async () => {
            if (document.visibilityState !== "visible") return;
            const nr = ++loebenr.current.sendt;
            sidstSendt.current = Date.now();
            try {
                const svar = await læs("Koersel", { filter: { or: liste.map((id) => ({ id: { eq: id } })) } });
                if (nr < loebenr.current.anvendt) return;          // et nyere svar er allerede anvendt
                loebenr.current.anvendt = nr;
                if (monteret && svar.length) setRaekker((m) => { const n = new Map(m); for (const r of svar) n.set(r.id, r); return n; });
            } catch { /* næste tik prøver igen; fejlen vises ikke som et sidebrud */ }
        };
        let tik = 0, foerst = 0;
        const start = () => { void hent(); tik = window.setInterval(hent, POLL_MS); };
        const vent = sidstSendt.current === null ? 0 : sidstSendt.current + POLL_MS - Date.now();
        if (vent > 0) foerst = window.setTimeout(start, vent); else start();
        return () => { monteret = false; window.clearTimeout(foerst); window.clearInterval(tik); };
    }, [synlig, aabne]);

    return raekker;
}
