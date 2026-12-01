//-----------------------------------------------------------------------
// Redigeringstilstand for ét værk: udkast, validering af udkastet og
// afsendelse som ÉN anmodning (gemVaerksaendringer) med værkets revision.
//-----------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useState } from "react";
import { gemVaerksaendringer, type Parameterændring } from "@/lib/data/skriv";
import { opdaterAlt } from "@/lib/data/opdatering";
import { kvitter } from "@/lib/kvittering";
import { meldVagt, type Rute } from "@/lib/rute";
import { opslag, type Blad } from "./gruppering";
import { validerVaerk, type Fund } from "./validering";
import { anmodningsLængde, anvend, ændringerFraUdkast, MAKS_ANMODNING, type Kladde } from "./redigering";

export interface Svar { tone: "ok" | "fejl"; tekst: string; konflikt?: boolean }

const nøgle = (f: Fund) => `${f.sti}|${f.besked}`;

/** Fejl der findes efter ændringerne, men ikke før — kun de blokerer (et importeret værk med en arvet fejl kan stadig rettes). */
export function nyeFejl(før: readonly Fund[], efter: readonly Fund[]): Fund[] {
    const gamle = new Set(før.filter((f) => f.alvor === "fejl").map(nøgle));
    return efter.filter((f) => f.alvor === "fejl" && !gamle.has(nøgle(f)));
}

/** Fører skiftet fra en side i værket `kode` til en side uden for det? */
export function forladerVaerk(kode: string, fra: Rute, til: Rute): boolean {
    const iVaerket = (r: Rute) => r.omraade === "konfiguration" && r.sti[0] === kode;
    return iVaerket(fra) && !iVaerket(til);
}

export function forladSpoergsmaal(antal: number, navn: string): string {
    return `Du har ${antal} ${antal === 1 ? "ugemt ændring" : "ugemte ændringer"} i ${navn}. Forlad siden og kassér ${antal === 1 ? "den" : "dem"}?`;
}

export function useRedigering(vaerk: { id: string; revision: number; kode?: string; navn?: string } | undefined,blade: readonly Blad[] | undefined, bruger: string | undefined) {
    const [aktiv, setAktiv] = useState(false);
    const [udkast, setUdkast] = useState<Map<string, Kladde>>(new Map());
    const [svar, setSvar] = useState<Svar | undefined>();
    const [sender, setSender] = useState(false);

    const nu = useMemo(() => opslag(blade ?? []), [blade]);
    const grundFund = useMemo(() => validerVaerk(nu), [nu]);
    const { ændringer, fejl: inputFejl } = useMemo(() => ændringerFraUdkast(udkast, nu), [udkast, nu]);
    const effektiv = useMemo(() => anvend(nu, ændringer), [nu, ændringer]);
    const fund = useMemo(() => (ændringer.length ? validerVaerk(effektiv) : grundFund), [ændringer, effektiv, grundFund]);
    const blokerende = useMemo(() => nyeFejl(grundFund, fund), [grundFund, fund]);

    // Runde 19: et udkast forsvandt tavst, når fanen blev lukket eller genindlæst. Browseren spørger nu først.
    const harUdkast = udkast.size > 0;
    useEffect(() => {
        if (!harUdkast) return;
        const vagt = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
        window.addEventListener("beforeunload", vagt);
        return () => window.removeEventListener("beforeunload", vagt);
    }, [harUdkast]);
    // Runde 20 (designplanen 3.5.1): også et ruteskift inde i appen spørger, når det fører ud af værket. Fanerne inden for
    // samme værk deler udkastet og er undtaget.
    const kode = vaerk?.kode;
    const navn = vaerk?.navn ?? kode;
    const antal = udkast.size;
    useEffect(() => {
        if (!antal || !kode) return;
        return meldVagt((fra, til) => (forladerVaerk(kode, fra, til) ? forladSpoergsmaal(antal, navn ?? kode) : null));
    }, [antal, kode, navn]);

    const sæt = useCallback((sti: string, k: Kladde | null) => {
        setUdkast((m) => { const n = new Map(m); if (k) n.set(sti, k); else n.delete(sti); return n; });
    }, []);

    /** Sender ændringer som én anmodning. Returnerer true ved succes. */
    const send = useCallback(async (æ: readonly Parameterændring[]): Promise<boolean> => {
        if (!vaerk) return false;
        setSvar(undefined);
        if (anmodningsLængde(æ) > MAKS_ANMODNING) {
            setSvar({ tone: "fejl", tekst: `For mange ændringer i én gem (over ${MAKS_ANMODNING} tegn). Gem i flere omgange.` });
            return false;
        }
        setSender(true);
        try {
            const r = await gemVaerksaendringer(vaerk, æ, bruger);
            if (r.ok && r.status === "udfoert") {
                setSvar({ tone: "ok", tekst: `${r.svar}${r.revision ? ` Værket er nu revision ${r.revision}.` : ""}` });
                // Runde 17: feltlisten er lang (værkssiden er over 3.000 px), og svaret i kortets fod ses ikke altid.
                // Kvitteringen er `stille`: kortets fod (RedigerSvar, role="status") annoncerer selv svaret.
                kvitter({ titel: r.revision ? `Gemt som revision ${r.revision}` : "Gemt", tekst: `${æ.length} ${æ.length === 1 ? "ændring" : "ændringer"} er gemt.`, stille: true });
                opdaterAlt();
                return true;
            }
            // Ordret fra udfoerAendring — fx revisionskonflikten.
            setSvar({ tone: "fejl", tekst: r.svar || "Ændringen blev afvist.", konflikt: /revision/i.test(r.svar ?? "") });
            return false;
        } catch (e) {
            setSvar({ tone: "fejl", tekst: e instanceof Error ? e.message : String(e) });
            return false;
        } finally {
            setSender(false);
        }
    }, [vaerk, bruger]);

    const gem = useCallback(async () => {
        if (await send(ændringer)) { setUdkast(new Map()); setAktiv(false); }
    }, [send, ændringer]);

    const start = useCallback(() => { setAktiv(true); setSvar(undefined); }, []);
    const fortryd = useCallback(() => { setUdkast(new Map()); setAktiv(false); setSvar(undefined); }, []);

    return {
        red: { aktiv, udkast, sæt },
        ændringer, inputFejl, fund, grundFund, blokerende, effektiv, nu,
        svar, sender, send, gem, start, fortryd, setSvar,
    };
}

export type RedigeringsTilstand = ReturnType<typeof useRedigering>;
