//-----------------------------------------------------------------------
// En parbestillings tilstand — uden for komponenten, så den overlever, at siden monteres på ny.
//
// Runde 17, review (Codex P2): ruten er sidens nøgle (E5), så browserens Tilbage og Frem monterer "Nyt scenarie" på ny.
// Spærringen, klientnøglen og det delvise resultat lå i komponenten (useState/useRef) og forsvandt med den: mens første
// bestilling var undervejs, stod knappen klar igen, og et tryk sendte en NY nøgle — ekstra scenarier og kørsler.
//
// Her huskes bestillingen pr. bruger og adresse: klientnøglen, det delvise resultat (`tilstand`, som parflowet
// muterer), den løbende status og FORMULAREN, som den stod, da bestillingen blev sendt. Formularen skal med: samme
// nøgle må kun sendes for samme indhold, og en genmonteret side ville ellers stå med adressens standardvalg.
// Ethvert nyt valg på siden glemmer bestillingen (et nyt par, en ny nøgle) — som før.
//
// Kun i hukommelsen (ikke sessionStorage): efter en genindlæsning er intet kald undervejs fra denne side, og et
// delvist par findes på oversigten. Enkeltbestillingerne (Kør scenariet, prøvekørsel) har deres eget lager
// (lib/data/bestillingsforsoeg.ts).
//-----------------------------------------------------------------------

import { useSyncExternalStore } from "react";
import type { Periodevalg } from "./nyt-rute";
import type { ParTilstand } from "./par";

/** Brugerens valg på siden, som de stod ved bestillingen. */
export interface Formvalg {
    vaerkKode: string | undefined;
    knapId: string | undefined;
    valgt: Record<string, string>;
    værdier: Record<string, string>;
    periode: Periodevalg;
    medBal: boolean | undefined;
    varmelast: string;
    maalt: string;
}

export interface Parbestilling {
    /** Én klientnøgle pr. brugerhandling; null = intet forsøg. */
    nøgle: string | null;
    /** Parflowets fremskridt — MUTERES af `opretOgBestilPar`, så "Prøv igen" fortsætter. */
    tilstand: ParTilstand;
    /** Et kald er undervejs: knappen er spærret, også på en genmonteret side. */
    sender: boolean;
    skridt?: string;
    fejl?: string;
    færdig?: ParTilstand;
    /** Er parret delvist oprettet (så knappen fortsætter i stedet for at starte forfra)? */
    påbegyndt: boolean;
    form?: Formvalg;
}

const TOM: Parbestilling = Object.freeze({ nøgle: null, tilstand: Object.freeze({}), sender: false, påbegyndt: false });
const lager = new Map<string, Parbestilling>();
const lyttere = new Set<() => void>();
const sigTil = () => lyttere.forEach((l) => l());

/** Pladsen: brugeren og adressen under #/scenarier (en anden periode i adressen er en anden bestilling). */
export const parplads = (bruger: string | undefined, sti: readonly string[]): string => `${bruger ?? ""}\n${sti.join("/")}`;

export const parbestilling = (plads: string): Parbestilling => lager.get(plads) ?? TOM;

export function saetParbestilling(plads: string, ændring: Partial<Parbestilling>): void {
    lager.set(plads, { ...(lager.get(plads) ?? { nøgle: null, tilstand: {}, sender: false, påbegyndt: false }), ...ændring });
    sigTil();
}

export function glemParbestilling(plads: string): void {
    if (lager.delete(plads)) sigTil();
}

export function useParbestilling(plads: string): Parbestilling {
    return useSyncExternalStore((l) => { lyttere.add(l); return () => { lyttere.delete(l); }; }, () => parbestilling(plads), () => TOM);
}

/** Kun til tests. */
export function nulstilParbestillinger(): void {
    lager.clear();
    sigTil();
}
