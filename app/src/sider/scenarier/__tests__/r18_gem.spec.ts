// Runde 18, spor logik (frontend-review fund 5): gem af scenariets ændringer er ikke atomisk. Fejlede oprettelsen af B,
// efter at A var oprettet, regnede næste gem forskellen mod sidens forældede (tomme) liste: A blev oprettet igen, og hvert
// senere gem afvistes med "A står to gange". Nu regnes forskellen mod databasens liste, og et fejlet gem genindlæser ikke
// siden (det kasserede kladden og fejlbeskeden).
import { afterEach, describe, expect, it, vi } from "vitest";
import { sætSkriveKilde, type ÆndringUdkast } from "@/lib/data/skriv";
import type { ScenarieAendring } from "../../../../rayfin/data/ScenarieAendring";
import { gemOgGenindlæs, gemÆndringer } from "../gem";

/** En ScenarieAendring-tabel i hukommelsen; `fejlVed` får én oprettelse til at fejle (netværket faldt ud). */
function lager() {
    const rækker = new Map<string, ScenarieAendring>();
    let n = 0;
    const st = { fejlVed: null as string | null };
    const api = {
        async create(r: Record<string, unknown>) {
            if (r.sti === st.fejlVed) { st.fejlVed = null; throw new Error("netværket svarede ikke"); }
            const id = `id-${n++}`;
            rækker.set(id, { id, ...r } as unknown as ScenarieAendring);
            return rækker.get(id);
        },
        async update(w: { id: string }, d: Record<string, unknown>) { rækker.set(w.id, { ...rækker.get(w.id)!, ...d }); return {}; },
        async delete(w: { id: string }) { rækker.delete(w.id); return {}; },
    };
    sætSkriveKilde(() => ({ data: { ScenarieAendring: api }, functions: {} }));
    return { rækker, st };
}

afterEach(() => sætSkriveKilde(null));

describe("gem af scenariets ændringer efter en fejl (r18 fund 5)", () => {
    it("andet gem efter en halv første gang opretter ikke A igen (uden genindlæsning imellem)", async () => {
        const { rækker, st } = lager();
        // Siden: `vist` er det, den sidst har læst, og genindlæsningen sker kun efter et lykket gem.
        let vist: ScenarieAendring[] = [];
        const genindlæs = () => { vist = [...rækker.values()]; };
        const gemte = async () => [...rækker.values()];
        const nye: ÆndringUdkast[] = ["a", "b", "c"].map((sti) => ({ type: "disable", sti }));

        st.fejlVed = "b";
        await expect(gemOgGenindlæs(() => gemÆndringer("s", nye, gemte), genindlæs)).rejects.toThrow(/netværket/);
        expect(vist).toHaveLength(0);
        await gemOgGenindlæs(() => gemÆndringer("s", nye, gemte), genindlæs);

        expect([...rækker.values()].map((r) => r.sti).sort()).toEqual(["a", "b", "c"]);
        expect(vist).toHaveLength(3);
    });
    it("et andet gem, før en genlæsning er landet (siden ser stadig den tomme liste), opretter ikke A igen: forskellen regnes mod databasen", async () => {
        const { rækker, st } = lager();
        const gemte = async () => [...rækker.values()];       // databasens liste, læst ved gemmet
        const nye: ÆndringUdkast[] = ["a", "b", "c"].map((sti) => ({ type: "disable", sti }));

        st.fejlVed = "b";
        await expect(gemÆndringer("s", nye, gemte)).rejects.toThrow(/netværket/);
        await gemÆndringer("s", nye, gemte);

        expect([...rækker.values()].map((r) => r.sti).sort()).toEqual(["a", "b", "c"]);
    });
    it("et fejlet gem genindlæser IKKE siden: kladden og fejlbeskeden bliver stående (review af fund 5)", async () => {
        // En genindlæsning efter en fejl afmonterede Redigering: nede backend -> genlæsningen fejlede, data blev undefined og
        // siden viste Indlæser-kortet; delvist gem -> nyt stempel, ny nøgle, kladden nulstillet og fejlen væk med den.
        const genindlæs = vi.fn();
        await expect(gemOgGenindlæs(async () => { throw new Error("netværket svarede ikke"); }, genindlæs)).rejects.toThrow(/netværket/);
        expect(genindlæs).not.toHaveBeenCalled();
        await gemOgGenindlæs(async () => {}, genindlæs);
        expect(genindlæs).toHaveBeenCalledTimes(1);
    });
});
