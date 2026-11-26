//-----------------------------------------------------------------------
// En parbestillings tilstand — uden for komponenten, så den overlever, at siden monteres på ny.
//
// Runde 17, review (Codex P2): ruten er sidens nøgle (E5), så browserens Tilbage og Frem monterer "Nyt scenarie" på ny.
// Spærringen, klientnøglen og det delvise resultat lå i komponenten (useState/useRef) og forsvandt med den: mens første
// bestilling var undervejs, stod knappen klar igen, og et tryk sendte en NY nøgle — ekstra scenarier og kørsler.
//
// Her huskes bestillingen: klientnøglen, det delvise resultat (`tilstand`, som parflowet muterer), den løbende status
// og FORMULAREN, som den stod, da bestillingen blev sendt.
//
// Runde 17, del E (Codex' anden gennemgang, P2.1): pladsen var bruger + ADRESSE, og ethvert tryk på siden glemte
// bestillingen. Målt: fire bestillinger og fire kørsler for én uændret formular, ad to veje — et tryk på det allerede
// valgte spørgsmål, mens første svar ventede, og adressen uden periode, som er samme bestilling som `…/vinter`.
// Pladsen er nu bestillingens INDHOLD: bruger, værk, spørgsmål, den opløste periode og de to forslag
// (opsætningen), sådan som de ville blive sendt. Samme indhold = samme spærring og samme nøgle, uanset adresse og
// uanset hvad der er trykket på. Et andet indhold er en anden bestilling og rører ikke den første.
//
// Adressen huskes kun for én ting: formularen. En genmonteret side står ellers med adressens standardvalg, selv om
// brugeren havde valgt andet, før der blev bestilt (`formPaaAdresse`).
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
    /** Det OPLØSTE værk (del H, P2.1): før gemtes adressens kode, som kunne være tom og blev slået op igen ved genmontering. */
    vaerkKode: string | undefined;
    vaerkId?: string;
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

/** Adressen under #/scenarier for en bruger — kun til at finde formularen igen efter Tilbage og Frem. */
export const parplads = (bruger: string | undefined, sti: readonly string[]): string => `${bruger ?? ""}\n${sti.join("/")}`;

/**
 * Opsætningens aftryk: de to forslag, sådan som de ville blive sendt (balancemarked, varmelast, valg og værdier).
 *
 * Bestillingens plads i lageret er dens indhold — NytScenarie sætter den sammen af bruger, værk, spørgsmål, den
 * OPLØSTE periode (datoerne, så vintervinduet, adressen uden periode og de samme egne datoer er én bestilling) og dette
 * aftryk. Genbrug af en reference er IKKE med: det afgøres af serverens tilstand og skifter, mens parret bestilles.
 */
export const paraftryk = (par: { reference: unknown; scenarie: unknown }): string => JSON.stringify([par.reference, par.scenarie]);

const adresser = new Map<string, string>();

export const parbestilling = (indhold: string | undefined): Parbestilling => (indhold === undefined ? TOM : lager.get(indhold) ?? TOM);

export function saetParbestilling(indhold: string, ændring: Partial<Parbestilling>): void {
    lager.set(indhold, { ...(lager.get(indhold) ?? { nøgle: null, tilstand: {}, sender: false, påbegyndt: false }), ...ændring });
    sigTil();
}

export function glemParbestilling(indhold: string): void {
    if (lager.delete(indhold)) sigTil();
}

/** Husk, hvilken bestilling der sidst blev sendt fra adressen. */
export function huskAdresse(plads: string, indhold: string): void {
    adresser.set(plads, indhold);
}

/** Formularen, som den stod, da der sidst blev bestilt fra adressen — så længe den bestilling stadig huskes. */
export function formPaaAdresse(plads: string): Formvalg | undefined {
    const indhold = adresser.get(plads);
    return indhold === undefined ? undefined : lager.get(indhold)?.form;
}

export function useParbestilling(indhold: string | undefined): Parbestilling {
    return useSyncExternalStore((l) => { lyttere.add(l); return () => { lyttere.delete(l); }; }, () => parbestilling(indhold), () => TOM);
}

/** Kun til tests. */
export function nulstilParbestillinger(): void {
    lager.clear();
    adresser.clear();
    sigTil();
}
