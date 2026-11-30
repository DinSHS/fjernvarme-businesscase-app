// Runde 18, spor logik (frontend-review fund 5): gem af scenariets ændringer er ikke atomisk. Fejlede oprettelsen af B,
// efter at A var oprettet, blev siden ikke genindlæst, og næste gem regnede forskellen mod den forældede (tomme) liste:
// A blev oprettet igen, og hvert senere gem afvistes med "A står to gange". Nu genindlæses listen også efter en fejl.
import { afterEach, describe, expect, it } from "vitest";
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
    it("andet gem efter en halv første gang opretter ikke A igen", async () => {
        const { rækker, st } = lager();
        // Siden: `eksisterende` er det, den sidst har læst; genindlæsningen læser tabellen igen.
        let eksisterende: ScenarieAendring[] = [];
        const genindlæs = () => { eksisterende = [...rækker.values()]; };
        const nye: ÆndringUdkast[] = ["a", "b", "c"].map((sti) => ({ type: "disable", sti }));

        st.fejlVed = "b";
        await expect(gemOgGenindlæs(() => gemÆndringer("s", nye, async () => eksisterende), genindlæs)).rejects.toThrow(/netværket/);
        await gemOgGenindlæs(() => gemÆndringer("s", nye, async () => eksisterende), genindlæs);

        expect([...rækker.values()].map((r) => r.sti).sort()).toEqual(["a", "b", "c"]);
        expect(eksisterende).toHaveLength(3);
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
});
