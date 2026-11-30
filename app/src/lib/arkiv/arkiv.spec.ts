// @vitest-environment node
//-----------------------------------------------------------------------
// Arkivet i browseren (runde 13): xlsx-laget, dansk tid, Excels grænser og hele rundturen
// eksport -> .xlsx/.zip -> forhåndsvisning -> import -> identiske rækker og samme tal på sammenligningssiden.
// Databasen er rayfin/functions/test/arkiv-hukommelse.ts bag en datakilde, der paginerer som DAB.
//-----------------------------------------------------------------------

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { delTekst, importAnmodningJson, importerDel, kolonnenavne, sha256Tekst, tabelSha, type ImportTabel } from "../../../rayfin/functions/src/arkiv";
import {
    eksempelDb, gørBred, hukommelsesLager, ID, opretAnmodning, REF_KOERSEL, rækkerFra, tællerFor, tomDb, type Række, type Tabeller,
} from "../../../rayfin/functions/test/arkiv-hukommelse";
import { fletTimedele, timedeleAntal } from "@/lib/data/timedele";
import { sætLæseKilde, læs, type LæseKilde } from "@/lib/data/laes";
import { difference, maanedstabel, samlNoegletal } from "@/sider/analyser/beregn";
import { bygArkivBog, danskVægur, danskExcelSerie, læsArkivBog } from "./bog";
import { eksporterFamilie, eksporterSamling, familier, hentArkivindhold } from "./eksport";
import { importér, læsArkivfil, planlæg } from "./genimport";
import { EXCEL_MAKS_TEGN, fraXmlTekst, læsXlsx, skrivXlsx, tilXmlTekst } from "./xlsx";

// ------------------------------------------------------------------ en datakilde som DAB

/** `select().where().orderBy().first().after().executePaginated()` over en hukommelses-db. Uden first: 100 rækker (DAB's standard). */
function dabKilde(db: Tabeller, tæller?: { kald: number }): LæseKilde {
    const data: Record<string, { select(felter: readonly string[]): unknown }> = {};
    for (const t of [...Object.keys(db), "Motor"]) {
        data[t] = {
            select: () => {
                const q = { filter: {} as Record<string, { eq?: unknown }>, sort: null as null | [string, "asc" | "desc"], n: 100, efter: 0 };
                const api = {
                    where(f: Record<string, { eq?: unknown }>) { q.filter = f; return api; },
                    orderBy(s: Record<string, "asc" | "desc">) { q.sort = Object.entries(s)[0]; return api; },
                    first(n: number) { q.n = n; return api; },
                    after(m: string) { q.efter = Number(m); return api; },
                    async executePaginated() {
                        if (tæller) tæller.kald++;
                        let r = [...(db[t] ?? new Map<string, Række>()).values()].filter((x) => Object.entries(q.filter).every(([k, f]) => x[k] === f.eq));
                        if (q.sort) { const [k, o] = q.sort; r = r.sort((a, b) => (String(a[k]) < String(b[k]) ? -1 : 1) * (o === "asc" ? 1 : -1)); }
                        const side = r.slice(q.efter, q.efter + q.n).map((x) => ({ ...x }));
                        const slut = q.efter + side.length;
                        return { items: side, hasNextPage: slut < r.length, endCursor: String(slut) };
                    },
                };
                return api;
            },
        };
    }
    return { data } as LæseKilde;
}

afterEach(() => sætLæseKilde(null));

/** Skriv via importerDel mod mål-db'en — det samme forløb som Function'en og community-serveren. */
const skriverTil = (mål: Tabeller) => async (anm: string, del: string, bruger: string | undefined) =>
    importerDel(hukommelsesLager(mål), opretAnmodning(mål, anm, bruger ?? ""), del);

const IMPORT_TABELLER: ImportTabel[] = ["Scenarie", "ScenarieAendring", "Bestilling", "Koersel", "KoerselInput", "KoerselNoegletal", "KoerselMaaned", "KoerselTime", "KoerselTimeDel"];

function målMedVaerk(kilde: Tabeller): Tabeller {
    const m = tomDb();
    for (const t of ["Vaerk", "VaerkParameter", "Aendringslog", "Tidsserie"] as const) m[t] = new Map([...kilde[t]].map(([k, v]) => [k, { ...v }]));
    return m;
}

async function eksportérFra(kilde: Tabeller, scenarier = [ID.reference, ID.scenarie]) {
    sætLæseKilde(() => dabKilde(kilde));
    return eksporterFamilie({ scenarier, bruger: "eksportoer@example.org" }, undefined, tællerFor(kilde));
}

async function importérTil(mål: Tabeller, bytes: Uint8Array, filnavn = "arkiv.xlsx") {
    sætLæseKilde(() => dabKilde(mål));
    const [fil] = læsArkivfil(bytes, filnavn);
    const plan = await planlæg(fil);
    const resultat = await importér(plan, "importoer@example.org", undefined, skriverTil(mål));
    return { plan, resultat };
}

/** Månedstabellen er funktioner; sammenlign det, siden slår op i den. */
function månedstal(rækker: Parameters<typeof maanedstabel>[0]) {
    const t = maanedstabel(rækker);
    return { maaneder: t.maaneder, vaerdier: rækker.map((r) => [r.maaned, r.objekt, r.noegle, t.vaerdi(r.maaned, r.objekt ?? null, r.noegle), t.periode(r.objekt ?? null, r.noegle)]) };
}

/** Det, sammenligningssiden regner med for en kørsel (analyser/data.ts usePakke -> beregn.ts). Databasen lover ingen
 *  rækkefølge, så begge sider læses sorteret på id. */
async function sidensTal(db: Tabeller, kørsel: string) {
    sætLæseKilde(() => dabKilde(db));
    const k = (await læs("Koersel", { filter: { id: { eq: kørsel } } }))[0];
    return {
        k, samlet: samlNoegletal(await læs("KoerselNoegletal", { filter: { koersel_id: { eq: kørsel } }, sortering: { id: "asc" } })),
        maaneder: månedstal(await læs("KoerselMaaned", { filter: { koersel_id: { eq: kørsel } }, sortering: { id: "asc" } })),
        timer: await læs("KoerselTime", { filter: { koersel_id: { eq: kørsel } }, sortering: { tid: "asc" } }),
    };
}

// ------------------------------------------------------------------ xlsx

describe("xlsx-laget", () => {
    it("tekst kommer præcis tilbage: kontroltegn, \\r\\n, escape-lignende tekst, tom tekst, emoji", () => {
        const tekster = ["a\r\nb\tc", "\u0001\u001f", "_x0041_", "_x005F_x0041_", "__x0041__", "", "æøå 😀 <&>\"'", "_x00", "x".repeat(EXCEL_MAKS_TEGN)];
        for (const t of tekster) expect(fraXmlTekst(tilXmlTekst(t))).toBe(t);
        const b = skrivXlsx([{ navn: "A", rækker: [tekster, [0.1 + 0.2, 1e-7, -12.5, 2 ** 53, true, false, null, { dato: 46000.5 }]] }], { titel: "t" });
        const [a] = læsXlsx(b);
        expect([...a.celler.get(1)!.values()]).toEqual(tekster);
        expect([...a.celler.get(2)!.entries()]).toEqual([[1, 0.30000000000000004], [2, 1e-7], [3, -12.5], [4, 2 ** 53], [5, true], [6, false], [8, 46000.5]]);
    });
    it("afviser hellere end at afkorte: for lang celle, for mange kolonner, løs surrogat", () => {
        expect(() => skrivXlsx([{ navn: "A", rækker: [["x".repeat(EXCEL_MAKS_TEGN + 1)]] }], { titel: "t" })).toThrow(/højst 32767/);
        expect(() => skrivXlsx([{ navn: "A", rækker: [new Array(16_385).fill(1)] }], { titel: "t" })).toThrow(/16384/);
        expect(() => tilXmlTekst("a\uD800b")).toThrow(/surrogat/);
    });
    it("skjulte ark og rækker læses som skjulte", () => {
        const [a, b] = læsXlsx(skrivXlsx([{ navn: "Synlig", rækker: [["x"], ["y"]], skjulteRækker: [2] }, { navn: "_skjult", rækker: [["z"]], skjult: true }], { titel: "t" }));
        expect(a.skjulteRækker.has(2)).toBe(true);
        expect(b.skjult).toBe(true);
    });
});

describe("dansk tid (maskinen kører i UTC — assert på vægurets komponenter)", () => {
    const vu = (iso: string) => { const v = danskVægur(iso); return [v.år, v.måned, v.dag, v.time, v.minut]; };
    it("vinter +1, sommer +2, og overgangene i 2026", () => {
        expect(vu("2026-01-05T23:30:00.000Z")).toEqual([2026, 1, 6, 0, 30]);
        expect(vu("2026-07-01T22:00:00.000Z")).toEqual([2026, 7, 2, 0, 0]);
        expect(vu("2026-03-29T00:59:00.000Z")).toEqual([2026, 3, 29, 1, 59]);
        expect(vu("2026-03-29T01:00:00.000Z")).toEqual([2026, 3, 29, 3, 0]);
        expect(vu("2026-10-25T00:30:00.000Z")).toEqual([2026, 10, 25, 2, 30]);
        expect(vu("2026-10-25T01:30:00.000Z")).toEqual([2026, 10, 25, 2, 30]);     // den gentagne time — derfor er UTC data
    });
    it("Excel-serietallet er vægurets dato og tid", () => {
        const s = danskExcelSerie("2026-07-01T22:00:00.000Z");
        const d = new Date(Math.round((s - 25569) * 86_400_000));
        expect([d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours()]).toEqual([2026, 7, 2, 0]);
    });
});

// ------------------------------------------------------------------ eksport

describe("eksport", () => {
    it("pagineret og fuldstændig: 250 timer (> 100, DAB's standardside) — rækketallet er databasens", async () => {
        const db = eksempelDb(250, true);
        const tæller = { kald: 0 };
        sætLæseKilde(() => dabKilde(db, tæller));
        const ind = await hentArkivindhold({ scenarier: [ID.reference, ID.scenarie], bruger: "x@example.org" }, undefined, tællerFor(db));
        expect(ind.tabeller.KoerselTime.length).toBe(db.KoerselTime.size);
        expect(ind.tabeller.KoerselTime.length).toBe(500);
        expect(tabelSha(ind.tabeller.KoerselTime)).toBe(tabelSha(rækkerFra(db, "KoerselTime")));
        expect(tæller.kald).toBeGreaterThan(10);
    });

    it("stopper, hvis en kørsel får færre timer end den selv siger (en afkortet læsning)", async () => {
        const db = eksempelDb(250);
        sætLæseKilde(() => {
            const k = dabKilde(db);
            const sel = k.data.KoerselTime.select.bind(k.data.KoerselTime);
            type Q = { first(n: number): Q; executePaginated(): Promise<{ items: unknown[]; hasNextPage: boolean; endCursor?: string | null }> };
            // Som `execute()` uden `first:`: én side på 100 rækker og intet om, at der er flere.
            k.data.KoerselTime = {
                select: (f: readonly string[]) => {
                    const q = sel(f) as Q;
                    const first = q.first.bind(q), e = q.executePaginated.bind(q);
                    q.first = () => first(100);
                    q.executePaginated = async () => ({ ...(await e()), hasNextPage: false });
                    return q;
                },
            };
            return k;
        });
        await expect(hentArkivindhold({ scenarier: [ID.reference, ID.scenarie], bruger: "x" }, undefined, tællerFor(db))).rejects.toThrow(/timerækker: læst 100 rækker, men databasen har 250/);
    });

    it("springer kørsler over, der ikke er afsluttede, og siger det i Læs mig", async () => {
        const db = eksempelDb(10);
        db.Koersel.get(ID.koersel)!.status = "koerer";
        const e = await eksportérFra(db);
        expect(e.manifest.tabeller.Koersel.raekker).toBe(0);
        expect(e.manifest.meta.udeladt).toEqual([{ id: ID.koersel, scenarie_id: ID.scenarie, status: "koerer" }]);
        const læsmig = læsXlsx(e.bytes)[0];
        expect([...læsmig.celler.values()].some((r) => String(r.get(2) ?? "").includes("ikke afsluttede"))).toBe(true);
    });

    it("arket: danske overskrifter, skjult række med feltnavne, dansk tid ved siden af UTC, tal som tal, skjult _manifest", async () => {
        const e = await eksportérFra(eksempelDb(5));
        const ark = læsXlsx(e.bytes);
        expect(ark.map((a) => a.navn)).toEqual(["Læs mig", "Scenarier", "Ændringer", "Bestillinger", "Kørsler", "Input", "Nøgletal", "Måneder", "Timer", "Timedele", "Værksændringer", "Værker", "Værksrevisioner", "Tidsserier", "_manifest"]);
        const timer = ark.find((a) => a.navn === "Timer")!;
        expect(timer.skjulteRækker.has(2)).toBe(true);
        const navne = [...timer.celler.get(2)!.values()];
        expect(navne.slice(0, 4)).toEqual(["id", "koersel_id", "~dk:tid", "tid"]);
        expect(navne).toContain("~json:p_halmkedel_mw");
        expect([...timer.celler.get(1)!.values()].slice(2, 4)).toEqual(["Interval start (dansk tid)", "Interval start (UTC)"]);
        const r3 = timer.celler.get(3)!;
        expect(r3.get(4)).toBe("2026-03-28T22:00:00.000Z");
        expect(typeof r3.get(3)).toBe("number");                 // Excel-dato
        expect(typeof r3.get(5)).toBe("number");                 // varmelast_mw som tal
        expect(ark.at(-1)!.skjult).toBe(true);
    });

    it("Excels rækkegrænse: en tabel deles i flere ark og læses tilbage uden tab", async () => {
        const db250 = eksempelDb(250);
        sætLæseKilde(() => dabKilde(db250));
        const ind = await hentArkivindhold({ scenarier: [ID.reference, ID.scenarie], bruger: "x" }, undefined, tællerFor(db250));
        const { bytes, manifest } = bygArkivBog(ind, { maksDatarækker: 100 });
        expect(manifest.tabeller.KoerselTime.ark).toEqual(["Timer", "Timer (2)", "Timer (3)"]);
        expect(tabelSha(læsArkivBog(bytes).indhold.tabeller.KoerselTime)).toBe(tabelSha(ind.tabeller.KoerselTime));
    });

    it("familier: et scenarie og dets reference hører sammen", () => {
        expect(familier([
            { id: "a", reference_scenarie_id: null, navn: "A ref" }, { id: "b", reference_scenarie_id: "a", navn: "B" },
            { id: "c", reference_scenarie_id: null, navn: "C alene" },
        ])).toEqual([["a", "b"], ["c"]]);
    });
});

// ------------------------------------------------------------------ skemaversion 1

describe("et arkiv fra skemaversion 1 (før runde 14b)", () => {
    // Eksporteret af appen ved cd77e79 over eksempelDb(24, true) - se testdata/KILDE.md.
    const v1 = new Uint8Array(readFileSync(resolve(import.meta.dirname, "testdata/arkiv_skemaversion1.xlsx")));

    it("læses: manifestet og arkivets sha256 er over version 1's tabeller, og der er ingen timedele", () => {
        const { indhold, manifest } = læsArkivBog(v1);
        expect(manifest.skemaversion).toBe(1);
        expect(læsXlsx(v1).some((a) => a.navn === "Timedele")).toBe(false);
        expect(indhold.tabeller.KoerselTimeDel).toEqual([]);
        expect(indhold.tabeller.KoerselTime).toHaveLength(48);           // 24 timer for hver af de to kørsler
    });

    it("importeres i en installation ved version 2 med de samme rækker som kilden", async () => {
        const kilde = eksempelDb(24, true);
        const mål = målMedVaerk(kilde);
        const { plan } = await importérTil(mål, v1, "arkiv_skemaversion1.xlsx");
        expect(plan.poster.map((p) => p.udfald)).toEqual(["opret", "opret", "opret", "opret"]);
        for (const t of IMPORT_TABELLER) expect(tabelSha(rækkerFra(mål, t)), t).toBe(tabelSha(rækkerFra(kilde, t)));
    });

    it("et arkiv fra en NYERE version end appen afvises med en tekst", () => {
        const filer = unzipSync(v1);
        const sti = Object.keys(filer).find((f) => /worksheets\/sheet\d+\.xml$/.test(f) && strFromU8(filer[f]).includes(">skemaversion<"))!;
        const xml = strFromU8(filer[sti]);
        filer[sti] = strToU8(xml.replace(/(>skemaversion<\/t><\/is><\/c><c[^>]*><v>)1(<\/v>)/, "$199$2"));
        expect(strFromU8(filer[sti])).not.toBe(xml);
        expect(() => læsArkivBog(zipSync(filer))).toThrow(/skemaversion 99; appen her læser version 1–2/);
    });
});

// ------------------------------------------------------------------ manipulation

/** Ændrer én celles XML i et ark og pakker filen igen (som en bruger, der retter i arket). */
function retCelle(bytes: Uint8Array, ark: number, fra: RegExp, til: string): Uint8Array {
    const f = unzipSync(bytes);
    const sti = `xl/worksheets/sheet${ark}.xml`;
    const før = strFromU8(f[sti]);
    const efter = før.replace(fra, til);
    expect(efter).not.toBe(før);
    f[sti] = strToU8(efter);
    return zipSync(f);
}

describe("et rettet arkiv afvises før noget skrives", () => {
    it("et tal i Timer, en dato i dansk tid, en slettet række, en udfoldet kolonne", async () => {
        const e = await eksportérFra(eksempelDb(20));
        const timer = 9;          // Læs mig = 1, Scenarier = 2 … Timer = 9
        expect(() => læsArkivBog(retCelle(e.bytes, timer, /(<c r="E3"><v>)([^<]+)/, "$13.6"))).toThrow(/sha256/);
        expect(() => læsArkivBog(retCelle(e.bytes, timer, /(<c r="C3" s="2"><v>)([^<]+)/, "$146000"))).toThrow(/dansk tid.*rettet/);
        expect(() => læsArkivBog(retCelle(e.bytes, timer, /<row r="22">[\s\S]*?<\/row>/, ""))).toThrow(/rækker, manifestet/);
        expect(() => læsArkivBog(retCelle(e.bytes, timer, /(<c r="I3"><v>)([^<]+)/, "$17"))).toThrow(/passer ikke med "Øvrige værdier/);
    });
    it("en .zip, hvor en fil er ændret eller mangler", async () => {
        const db = eksempelDb(5);
        sætLæseKilde(() => dabKilde(db));
        const z = await eksporterSamling([[ID.reference, ID.scenarie]], "x", undefined, tællerFor(db));
        expect(læsArkivfil(z.bytes, z.navn)).toHaveLength(1);
        const f = unzipSync(z.bytes);
        const navn = z.manifest.filer[0].navn;
        f[navn] = retCelle(f[navn], 9, /(<c r="E3"><v>)([^<]+)/, "$13.6");
        expect(() => læsArkivfil(zipSync(f), "x.zip")).toThrow(/ændret eller beskadiget/);
        delete f[navn];
        expect(() => læsArkivfil(zipSync(f), "x.zip")).toThrow(/mangler/);
    });
});

// ------------------------------------------------------------------ rundturen

describe("rundtur eksport -> import", () => {
    it("i en tom installation med samme værk: identiske rækker i alle tabeller (inkl. 500 timer) og samme tal på sammenligningssiden", async () => {
        const kilde = eksempelDb(250, true);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        const { plan, resultat } = await importérTil(mål, e.bytes, e.navn);
        expect(plan.poster.map((p) => p.udfald)).toEqual(["opret", "opret", "opret", "opret"]);
        expect(resultat.oprettet).toBe(IMPORT_TABELLER.reduce((s, t) => s + kilde[t].size, 0));
        for (const t of IMPORT_TABELLER) expect(tabelSha(rækkerFra(mål, t)), t).toBe(tabelSha(rækkerFra(kilde, t)));

        const [fa, fb, ea, eb] = [await sidensTal(kilde, REF_KOERSEL), await sidensTal(kilde, ID.koersel), await sidensTal(mål, REF_KOERSEL), await sidensTal(mål, ID.koersel)];
        for (const [x, y] of [[ea, fa], [eb, fb]] as const) {
            expect(JSON.stringify(x.k)).toBe(JSON.stringify(y.k));
            expect(x.samlet).toEqual(y.samlet);
            expect(x.maaneder).toEqual(y.maaneder);
            expect(JSON.stringify(x.timer)).toBe(JSON.stringify(y.timer));
        }
        expect(difference(ea.k, eb.k)).toEqual(difference(fa.k, fb.k));
        expect(difference(ea.k, eb.k)!.delta).toBeCloseTo(-170, 6);       // scenariet er 170 kr. billigere end referencen
    });

    it("et bredt værk (runde 14b): timedelene rejser med, Timer-arket folder dem ud, og intervallerne er hele efter importen", async () => {
        const kilde = eksempelDb(30, true);
        const n = gørBred(kilde);
        const e = await eksportérFra(kilde);
        const ark = læsXlsx(e.bytes);
        expect(e.manifest.tabeller.KoerselTimeDel.raekker).toBe(n);
        const timer = ark.find((a) => a.navn === "Timer")!;
        expect([...timer.celler.get(2)!.values()]).toContain("~json:solgt");       // fra del 1, foldet ud ved sin time
        expect(læsArkivBog(e.bytes).indhold.tabeller.KoerselTimeDel).toHaveLength(n);

        const mål = målMedVaerk(kilde);
        const { plan } = await importérTil(mål, e.bytes, e.navn);
        expect(plan.poster.map((p) => p.udfald)).toEqual(["opret", "opret", "opret", "opret"]);
        for (const t of IMPORT_TABELLER) expect(tabelSha(rækkerFra(mål, t)), t).toBe(tabelSha(rækkerFra(kilde, t)));
        sætLæseKilde(() => dabKilde(mål));
        const k = (await læs("Koersel", { filter: { id: { eq: ID.koersel } } }))[0];
        const tm = await læs("KoerselTime", { filter: { koersel_id: { eq: ID.koersel } }, sortering: { tid: "asc" } });
        const td = await læs("KoerselTimeDel", { filter: { koersel_id: { eq: ID.koersel } } });
        expect(timedeleAntal(k.manifest_json)).toBe(n);
        expect(fletTimedele(tm, td).map((r) => Object.keys(JSON.parse(r.vaerdier_json)))).toEqual(tm.map(() => ["p_halmkedel_mw", "soc_tank_mwh", "solgt"]));
    });

    it("eksporten afviser en time uden sin sidste del, selv når det samlede antal passer (Codex, runde 14-review)", async () => {
        const kilde = eksempelDb(5);
        gørBred(kilde);
        // Udefra: én times del er slettet, og en anden time har fået en ekstra - antallet er det samme som før.
        const [første, anden] = [...kilde.KoerselTimeDel.values()];
        kilde.KoerselTimeDel.delete(String(første.id));
        const id = `${String(anden.id).slice(0, 9)}e0e0${String(anden.id).slice(13)}`;
        kilde.KoerselTimeDel.set(id, { ...anden, id, delnr: 2, vaerdier_json: '{"ekstra":1.0}' });
        await expect(eksportérFra(kilde)).rejects.toThrow(/ufuldstændige: 2 af 3 kolonner/);
    });

    it("et bredt værks Timedele-ark, der ikke passer med Timer, afvises", async () => {
        const kilde = eksempelDb(5);
        gørBred(kilde);
        const e = await eksportérFra(kilde);
        const filer = unzipSync(e.bytes);
        const sti = Object.keys(filer).find((f) => /worksheets\/sheet\d+\.xml$/.test(f) && strFromU8(filer[f]).includes('{"solgt":true}'))!;
        filer[sti] = strToU8(strFromU8(filer[sti]).replace('{"solgt":true}', '{"solgt":false}'));
        expect(() => læsArkivBog(zipSync(filer))).toThrow(/rettet/);
    });

    it("anden import: alt findes og springes over; intet skrives", async () => {
        const kilde = eksempelDb(30, true);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        await importérTil(mål, e.bytes);
        const før = IMPORT_TABELLER.map((t) => tabelSha(rækkerFra(mål, t)));
        const { plan, resultat } = await importérTil(mål, e.bytes);
        expect(plan.poster.every((p) => p.udfald === "findes")).toBe(true);
        expect(resultat.dele).toBe(0);
        expect(IMPORT_TABELLER.map((t) => tabelSha(rækkerFra(mål, t)))).toEqual(før);
    });

    it("konflikt: et scenarie, der er rettet her, vises og røres ikke; dets kørsler importeres stadig", async () => {
        const kilde = eksempelDb(10);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        mål.Scenarie.set(ID.scenarie, { ...kilde.Scenarie.get(ID.scenarie)!, navn: "Rettet her" });
        const { plan } = await importérTil(mål, e.bytes);
        const s = plan.poster.find((p) => p.id === ID.scenarie)!;
        expect(s.udfald).toBe("konflikt");
        expect(s.grund).toMatch(/navn/);
        expect(mål.Scenarie.get(ID.scenarie)!.navn).toBe("Rettet her");
        expect(mål.Koersel.has(ID.koersel)).toBe(true);
        expect(mål.ScenarieAendring.size).toBe(0);           // et eksisterende scenaries ændringer røres ikke
    });

    it("en afbrudt import vises som 'genoptag' og sender kun de manglende rækker", async () => {
        const kilde = eksempelDb(250);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        sætLæseKilde(() => dabKilde(mål));
        const [fil] = læsArkivfil(e.bytes, "a.xlsx");
        let dele = 0;
        const skriv = skriverTil(mål);
        await expect(importér(await planlæg(fil), "i@example.org", undefined, async (a, d, b) => {
            if (++dele > 4) throw new Error("netværket forsvandt");
            return skriv(a, d, b);
        })).rejects.toThrow(/netværket/);
        expect(mål.Koersel.size).toBe(0);
        const plan = await planlæg(fil);
        const k = plan.poster.find((p) => p.slags === "koersel")!;
        expect(k.udfald).toBe("genoptag");
        expect(k.rækker).toBe(5 + 2 + 2 + 250 + 1 - 5 - 2);     // input og nøgletal nåede at blive skrevet; resten sendes
        await importér(plan, "i@example.org", undefined, skriv);
        for (const t of IMPORT_TABELLER) expect(tabelSha(rækkerFra(mål, t)), t).toBe(tabelSha(rækkerFra(kilde, t)));
    });

    it("ny installation: værket uploadet igen (nyt id, revision 1) og tidsserien igen (nyt id, samme sha256)", async () => {
        const kilde = eksempelDb(10);
        const e = await eksportérFra(kilde);
        const mål = tomDb();
        const nytVaerk = "12121212-1212-4121-8121-121212121212";
        const nySerie = "34343434-3434-4343-8343-343434343434";
        mål.Vaerk.set(nytVaerk, { ...kilde.Vaerk.get(ID.vaerk)!, id: nytVaerk, revision: 1, kilde: "app" });
        // Værksarket fra revision 2 (den kørslen bygger på): straw 250, p_max 4.
        for (const [i, [sti, v]] of ([["prices.straw.value", "250.0"], ["units.halmkedel.p_max", "4.0"], ["storage.tank.enabled", "true"]] as const).entries()) {
            mål.VaerkParameter.set(`p${i}`, { id: `p${i}`, vaerk_id: nytVaerk, sti, vaerdi_json: v });
        }
        mål.Tidsserie.set(nySerie, { ...kilde.Tidsserie.get(ID.tidsserie)!, id: nySerie, vaerk_id: nytVaerk });
        const { plan } = await importérTil(mål, e.bytes);
        expect(plan.poster.every((p) => p.udfald === "opret")).toBe(true);
        const k = mål.Koersel.get(ID.koersel)!;
        expect([k.vaerk_id, k.vaerk_revision]).toEqual([nytVaerk, 1]);
        expect(mål.Scenarie.get(ID.scenarie)!.vaerk_id).toBe(nytVaerk);
        const valg = [...mål.ScenarieAendring.values()].find((a) => a.sti === "_tidsserie.varmelast")!;
        expect(valg.vaerdi_json).toBe(JSON.stringify(nySerie));
        // Kørslens frosne input er uændret (input_hash gælder stadig): den gamle tidsseries id står der.
        expect(tabelSha(rækkerFra(mål, "KoerselInput"))).toBe(tabelSha(rækkerFra(kilde, "KoerselInput")));
    });

    it("afviser med grund, når værket mangler, eller værket her ikke har kørslens revision", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const { plan } = await importérTil(tomDb(), e.bytes).catch(() => ({ plan: null }));
        void plan;
        sætLæseKilde(() => dabKilde(tomDb()));
        const p = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        expect(p.poster.every((x) => x.udfald === "afvist")).toBe(true);
        expect(p.poster[0].grund).toMatch(/Upload værksarket/);

        const mål = målMedVaerk(kilde);
        mål.Aendringslog.clear();
        sætLæseKilde(() => dabKilde(mål));
        const p2 = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        expect(p2.poster.find((x) => x.slags === "koersel")!.grund).toMatch(/aldrig haft de parametre/);
        // Runde 17, del I (I7): før blev scenariet oprettet uden sine kørsler ("opret"); nu springes familien over.
        expect(p2.poster.find((x) => x.slags === "scenarie" && x.id === ID.scenarie)!.udfald).toBe("afvist");
    });
});

// ------------------------------------------------------------------ runde 17, del I, I7 (ekstra test N1)

describe("en familie, hvis kørsler ikke kan importeres, springes helt over (I7)", () => {
    // Ekstra test N1: værket var uploadet igen, men dets parametre passede ikke med kørslernes revision. Importen oprettede
    // 7 Andeby-scenarier uden kørsler, som stod som "ikke kørt" under Scenarier (samme slags tomme rækker som fund 3.2).
    it("ingen tomme scenarier: hele familien er afvist med én grund, og intet skrives", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        mål.Aendringslog.clear();                                                        // værket her har aldrig haft kørslernes parametre
        const { plan } = await importérTil(mål, e.bytes);
        const kørsler = plan.poster.filter((x) => x.slags === "koersel");
        expect(plan.poster.every((x) => x.udfald === "afvist")).toBe(true);              // før: scenarierne "opret"
        expect(plan.trin).toEqual([]);
        expect(plan.oversprunget).toMatch(new RegExp(`${kørsler.length} af ${kørsler.length} kørsler kan ikke importeres`));
        expect(plan.oversprunget).toMatch(/aldrig haft de parametre/);
        for (const s of plan.poster.filter((x) => x.slags === "scenarie")) expect(s.grund).toMatch(/Familien springes over/);
        expect(mål.Scenarie.size).toBe(0);                                               // før: scenarierne uden kørsler
        expect(mål.ScenarieAendring.size).toBe(0);
    });
    // Runde 17, del J, J4 (Codex 5, P2.4): en kørsel i KONFLIKT kan heller ikke skrives. Før sprang planen kun familien
    // over ved "afvist": med en afvigende, allerede gemt KoerselInput-række (en tidligere delimport fra et andet arkiv)
    // gav forhåndsvisningen to scenarier og én kørsel til oprettelse og én konflikt, og importen skrev dem.
    it("en kørsel i konflikt stopper hele familien; konfliktgrunden bevares (J4)", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        const fremmede = rækkerFra(kilde, "KoerselInput").filter((r) => r[kolonnenavne("KoerselInput").indexOf("koersel_id")] === ID.koersel).slice(0, 1);
        fremmede[0][kolonnenavne("KoerselInput").indexOf("vaerdi_json")] = "\"afviger\"";
        await skriverTil(mål)(...((): [string, string, string] => {
            const tekst = delTekst({ arkiv: "d".repeat(64), tabel: "KoerselInput", raekker: fremmede });
            return [importAnmodningJson({ arkiv: "d".repeat(64), sha256: sha256Tekst(tekst), tabel: "KoerselInput", nr: 1, af: 1, koersel_ider: [], filnavn: "a" }), tekst, "i@example.org"];
        })());
        const scenarierFør = mål.Scenarie.size, kørslerFør = mål.Koersel.size;
        const { plan } = await importérTil(mål, e.bytes);
        const k = plan.poster.find((x) => x.id === ID.koersel)!;
        expect(k.udfald).toBe("konflikt");                                               // konfliktgrunden bevares
        expect(k.grund).toMatch(/tidligere import afviger/);
        expect(plan.poster.filter((x) => x !== k).every((x) => x.udfald === "afvist")).toBe(true);   // før: "opret"
        expect(plan.oversprunget).toMatch(/i konflikt/);
        expect(plan.oversprunget).toMatch(/tidligere import afviger/);
        expect(plan.trin).toEqual([]);
        expect([mål.Scenarie.size, mål.Koersel.size]).toEqual([scenarierFør, kørslerFør]);       // før: 2 scenarier og 1 kørsel skrevet
    });
    it("kontrol: kan alle kørsler importeres, skrives familien som før", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        const { plan } = await importérTil(mål, e.bytes);
        expect(plan.oversprunget).toBeUndefined();
        expect(mål.Scenarie.size).toBe(kilde.Scenarie.size);
    });
});

// ------------------------------------------------------------------ Codex K10 (runde 13b)

/** Rækketallene fra kilden, men én tabel læses afkortet: 100 rækker og intet om, at der er flere. */
function afkortet(db: Tabeller, tabel: string): LæseKilde {
    const k = dabKilde(db);
    const sel = k.data[tabel].select.bind(k.data[tabel]);
    type Q = { first(n: number): Q; executePaginated(): Promise<{ items: unknown[]; hasNextPage: boolean; endCursor?: string | null }> };
    k.data[tabel] = {
        select: (f: readonly string[]) => {
            const q = sel(f) as Q;
            const first = q.first.bind(q), e = q.executePaginated.bind(q);
            q.first = () => first(100);
            q.executePaginated = async () => ({ ...(await e()), hasNextPage: false });
            return q;
        },
    };
    return k;
}

function flereRækker(db: Tabeller, tabel: "KoerselMaaned" | "ScenarieAendring", antal: number) {
    const gammel = [...db[tabel].values()][0];
    for (let i = 0; i < antal; i++) {
        const id = `aaaaaaaa-0000-4000-8000-${i.toString(16).padStart(12, "0")}`;
        db[tabel].set(id, { ...gammel, id, ...(tabel === "KoerselMaaned" ? { noegle: `syntetisk_${i}` } : { sti: `syntetisk_${i}` }) });
    }
}

describe("K10: genimporten", () => {
    it("F1: afbrudt efter scenarierne — de har deres ændringer (samme del), og genoptagelsen er komplet", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        sætLæseKilde(() => dabKilde(mål));
        const [fil] = læsArkivfil(e.bytes, "a.xlsx");
        let n = 0;
        const skriv = skriverTil(mål);
        await expect(importér(await planlæg(fil), "i@example.org", undefined, async (a, d, b) => { if (++n === 2) throw new Error("AFBRUDT"); return skriv(a, d, b); }))
            .rejects.toThrow(/AFBRUDT/);
        expect(mål.Scenarie.size).toBe(2);
        expect(mål.ScenarieAendring.size).toBe(2);
        await importér(await planlæg(fil), "i@example.org", undefined, skriv);
        for (const t of IMPORT_TABELLER) expect(tabelSha(rækkerFra(mål, t)), t).toBe(tabelSha(rækkerFra(kilde, t)));
    });

    it("F1: et scenarie, hvis ændringer er rettet her, er en konflikt — ikke 'findes'", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        await importérTil(mål, e.bytes);
        mål.ScenarieAendring.delete([...mål.ScenarieAendring.keys()][0]);
        sætLæseKilde(() => dabKilde(mål));
        const p = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        const s = p.poster.find((x) => x.id === ID.scenarie)!;
        expect(s.udfald).toBe("konflikt");
        expect(s.grund).toMatch(/ændringerne/);
    });

    it("F2: rækker fra et andet arkiv med samme id'er giver konflikt ved genoptagelse — aldrig en blandet kørsel", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        const fremmede = rækkerFra(kilde, "KoerselNoegletal");
        fremmede[0][kolonnenavne("KoerselNoegletal").indexOf("vaerdi")] = 123456789;
        await skriverTil(mål)(...((): [string, string, string] => {
            const tekst = delTekst({ arkiv: "d".repeat(64), tabel: "KoerselNoegletal", raekker: fremmede });
            return [importAnmodningJson({ arkiv: "d".repeat(64), sha256: sha256Tekst(tekst), tabel: "KoerselNoegletal", nr: 1, af: 1, koersel_ider: [], filnavn: "a" }), tekst, "i@example.org"];
        })());
        sætLæseKilde(() => dabKilde(mål));
        const p = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        const k = p.poster.find((x) => x.id === ID.koersel)!;
        expect(k.udfald).toBe("konflikt");
        expect(k.grund).toMatch(/tidligere import afviger/);
        await importér(p, "i@example.org", undefined, skriverTil(mål));
        expect(mål.Koersel.has(ID.koersel)).toBe(false);
    });

    it("F2: en eksisterende kørsel med et ændret nøgletal vises som konflikt, ikke 'findes'", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        await importérTil(mål, e.bytes);
        [...mål.KoerselNoegletal.values()][0].vaerdi = 999999;
        sætLæseKilde(() => dabKilde(mål));
        const p = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        expect(p.poster.find((x) => x.id === ID.koersel)!.udfald).toBe("konflikt");
    });

    it("F6: en solprofil med samme sha256 bruges ikke som scenariets varmelast", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        const s = mål.Tidsserie.get(ID.tidsserie)!;
        mål.Tidsserie.clear();
        mål.Tidsserie.set("aaaaaaaa-3333-4333-8333-333333333333", { ...s, id: "aaaaaaaa-3333-4333-8333-333333333333", rolle: "solprofil" });
        sætLæseKilde(() => dabKilde(mål));
        const p = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        const sc = p.poster.find((x) => x.id === ID.scenarie)!;
        expect(sc.udfald).toBe("afvist");
        expect(sc.grund).toMatch(/som varmelast/);
    });

    it("F6: samme id men anden rolle her tæller ikke som samme serie", async () => {
        const kilde = eksempelDb(5);
        const e = await eksportérFra(kilde);
        const mål = målMedVaerk(kilde);
        mål.Tidsserie.get(ID.tidsserie)!.rolle = "solprofil";
        sætLæseKilde(() => dabKilde(mål));
        const p = await planlæg(læsArkivfil(e.bytes, "a.xlsx")[0]);
        expect(p.poster.find((x) => x.id === ID.scenarie)!.udfald).toBe("afvist");
    });
});

describe("K10: eksporten", () => {
    it("F4: afkortede månedsrækker stopper eksporten, selv om timerne er komplette", async () => {
        const db = eksempelDb(5);
        flereRækker(db, "KoerselMaaned", 150);
        sætLæseKilde(() => afkortet(db, "KoerselMaaned"));
        await expect(hentArkivindhold({ scenarier: [ID.scenarie], bruger: "x" }, undefined, tællerFor(db))).rejects.toThrow(/månedsrækker: læst 100 rækker, men databasen har 152/);
    });
    it("F4: afkortede scenarieændringer stopper eksporten", async () => {
        const db = eksempelDb(5);
        flereRækker(db, "ScenarieAendring", 150);
        sætLæseKilde(() => afkortet(db, "ScenarieAendring"));
        await expect(hentArkivindhold({ scenarier: [ID.scenarie], bruger: "x" }, undefined, tællerFor(db))).rejects.toThrow(/ændringer: læst 100 rækker, men databasen har 152/);
    });
    it("F4: et input, der ikke passer med input_hash, stopper eksporten", async () => {
        const db = eksempelDb(5);
        [...db.KoerselInput.values()][0].vaerdi_json = "1.0";
        sætLæseKilde(() => dabKilde(db));
        await expect(hentArkivindhold({ scenarier: [ID.scenarie], bruger: "x" }, undefined, tællerFor(db))).rejects.toThrow(/input_hash/);
    });
    it("F4: rækketallene skal kunne hentes", async () => {
        const db = eksempelDb(5);
        sætLæseKilde(() => dabKilde(db));
        await expect(hentArkivindhold({ scenarier: [ID.scenarie], bruger: "x" }, undefined, async () => ({ ok: false, fejl: "nede" }))).rejects.toThrow(/Rækketallene kunne ikke hentes: nede/);
    });
    it("F5: Læs mig siger, hvad tal bevares med", async () => {
        const e = await eksportérFra(eksempelDb(2));
        const læsmig = [...læsXlsx(e.bytes)[0].celler.values()].map((r) => String(r.get(2) ?? "")).join(" ");
        expect(læsmig).toMatch(/dobbelt præcision/);
        expect(læsmig).toMatch(/arkivet gemmer den afrundede værdi/);
        expect(læsmig).not.toMatch(/stopper eksporten/);             // K10b: det løfte kunne normaliser.ts ikke holde
    });
});

describe("K10-F8: entydige afledte kolonner", () => {
    it("en JSON-nøgle med ~ og : kan eksporteres og læses igen", async () => {
        const db = eksempelDb(2);
        [...db.KoerselTime.values()][0].vaerdier_json = '{"p~varme":5,"a:b":1}';
        const e = await eksportérFra(db);
        expect(læsArkivfil(e.bytes, "a.xlsx")[0].arkiv.indhold.tabeller.KoerselTime).toHaveLength(2);
    });
    it("en rettet udfoldet værdi afvises, også når dens tekniske overskrift er slettet", async () => {
        const e = await eksportérFra(eksempelDb(2));
        const z = unzipSync(e.bytes);
        const sti = "xl/worksheets/sheet9.xml";
        const før = strFromU8(z[sti]);
        const efter = før.replace(/<c r="I2"[\s\S]*?<\/c>/, "").replace(/(<c r="I3"><v>)[^<]+/, "$1999");
        expect(efter).not.toBe(før);
        z[sti] = strToU8(efter);
        expect(() => læsArkivBog(zipSync(z))).toThrow(/mangler — arket er rettet/);
    });
});
