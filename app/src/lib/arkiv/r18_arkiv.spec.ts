// @vitest-environment node
//-----------------------------------------------------------------------
// Runde 18, spor logik (frontend-review fund 2): et ark med flere rækker, end V8 tillader som argumenter til
// Math.max(...), skal kunne læses igen. Målt: 131.402 nøgler kastede "RangeError: Maximum call stack size exceeded".
//-----------------------------------------------------------------------

import { describe, expect, it } from "vitest";
import { tabelSha } from "../../../rayfin/functions/src/arkiv";
import { eksempelDb, ID, tællerFor, type Række, type Tabeller } from "../../../rayfin/functions/test/arkiv-hukommelse";
import { sætLæseKilde, type LæseKilde } from "@/lib/data/laes";
import { bygArkivBog, læsArkivBog } from "./bog";
import { hentArkivindhold } from "./eksport";

/** Som dabKilde i arkiv.spec.ts, men med store sider (kun indholdet er vigtigt her). */
function kilde(db: Tabeller): LæseKilde {
    const data: Record<string, { select(): unknown }> = {};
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

describe("arkivet: et stort ark kan læses igen (r18 fund 2)", () => {
    it("140.000 timerækker i ét ark giver ingen RangeError ved genimport", async () => {
        const db = eksempelDb(10);
        sætLæseKilde(() => kilde(db));
        try {
            const ind = await hentArkivindhold({ scenarier: [ID.reference, ID.scenarie], bruger: "x" }, undefined, tællerFor(db));
            const skabelon = ind.tabeller.KoerselTime;
            expect(skabelon.length).toBeGreaterThan(0);
            const mange = Array.from({ length: 140_000 }, (_, i) => skabelon[i % skabelon.length]);
            const stor = { ...ind, tabeller: { ...ind.tabeller, KoerselTime: mange } };
            const { bytes, manifest } = bygArkivBog(stor);
            expect(manifest.tabeller.KoerselTime.ark).toEqual(["Timer"]);
            const læst = læsArkivBog(bytes);
            expect(læst.indhold.tabeller.KoerselTime.length).toBe(140_000);
            expect(tabelSha(læst.indhold.tabeller.KoerselTime)).toBe(tabelSha(mange));
        } finally {
            sætLæseKilde(null);
        }
    }, 120_000);
});
