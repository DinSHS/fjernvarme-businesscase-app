// Databasen i det små til prøverne af parbestillingen gennem områdets indgang (runde 17): som den rigtige har den en unik
// klientnøgle pr. bestilling, så den rigtige `bestilKoersel` kan køre mod den. Fælles for r17_tilbage og r17e_*.
import { KildeFejl } from "@/lib/data/kilde";
import { sætSkriveKilde, type SkriveKilde } from "@/lib/data/skriv";

export type Svar = Record<string, unknown>;
export const ok = (kørsel: string): Svar => ({ ok: true, koersel_id: kørsel, status: "koe", ny: true, arbejder: { startet: true, grund: "" } });
export const TEKNISK: Svar = { ok: false, afvist: "Teknisk fejl i startBestilling: forbindelsen døde", teknisk: true };

/** `svar(nr, kørsel)` bestemmer, hvad klienten får for kald nr. `nr` — et løfte holder kaldet undervejs. */
export function lager(svar: (nr: number, kørsel: string) => Svar | Promise<Svar>) {
    const bestillinger: { id: string; scenarie_id: string; klient_noegle: string; bestilt_af: string }[] = [];
    const scenarier: string[] = [];
    const kørsler = new Map<string, string>();
    let kald = 0;
    const ingen = async () => ({});
    const andet = { create: ingen, update: ingen, delete: ingen };
    const kilde = {
        data: new Proxy({
            Scenarie: { create: async () => { scenarier.push(`s${scenarier.length + 1}`); return { id: scenarier.at(-1) }; }, update: ingen, delete: ingen },
            Bestilling: {
                create: async (r: { scenarie_id: string; klient_noegle: string; bestilt_af: string }) => {
                    if (bestillinger.some((b) => b.klient_noegle === r.klient_noegle)) throw new KildeFejl("unik", "Findes allerede (samme nøgle).", 409);
                    const b = { id: `b${bestillinger.length + 1}`, scenarie_id: r.scenarie_id, klient_noegle: r.klient_noegle, bestilt_af: r.bestilt_af };
                    bestillinger.push(b);
                    return b;
                },
                update: ingen, delete: ingen,
                select: () => {
                    let filter: { klient_noegle?: { eq: string } } = {};
                    const q = {
                        where(f: typeof filter) { filter = f; return q; }, orderBy() { return q; }, first() { return q; }, after() { return q; },
                        async executePaginated() { return { items: bestillinger.filter((b) => b.klient_noegle === filter.klient_noegle?.eq), hasNextPage: false }; },
                    };
                    return q;
                },
            },
        } as Record<string, unknown>, { get: (t, n: string) => t[n] ?? andet }),
        functions: {
            startBestilling: {
                invoke: async (i: { bestillingId: string }) => {
                    kald += 1;
                    if (!kørsler.has(i.bestillingId)) kørsler.set(i.bestillingId, `k${kørsler.size + 1}`);
                    return await svar(kald, kørsler.get(i.bestillingId)!);
                },
            },
        },
    } as unknown as SkriveKilde;
    sætSkriveKilde(() => kilde);
    /** De særskilte brugerhandlinger: klientnøglerne uden endelsen `-r`/`-s`. */
    const handlinger = () => [...new Set(bestillinger.map((b) => b.klient_noegle.slice(0, -2)))];
    return { bestillinger, scenarier, kørsler, kald: () => kald, handlinger };
}
