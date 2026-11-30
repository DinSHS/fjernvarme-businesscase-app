//-----------------------------------------------------------------------
// Gem af et scenaries ændringsliste (flyttet fra ScenarieSide.tsx i runde 18, så forløbet kan testes uden siden).
//-----------------------------------------------------------------------

import { gemScenarieAendringer, type ÆndringUdkast } from "@/lib/data/skriv";
import { læs } from "@/lib/data/laes";
import { opdaterAlt } from "@/lib/data/opdatering";
import type { ScenarieAendring } from "../../../rayfin/data/ScenarieAendring";

/** Scenariets gemte ændringer, som databasen har dem NU (samme læsning som useScenarieAendringer). */
export const læsGemteÆndringer = (id: string): Promise<ScenarieAendring[]> =>
    læs("ScenarieAendring", { filter: { scenarie_id: { eq: id } }, sortering: { raekkefoelge: "asc" } });

/**
 * Gemmer ændringslisten. `gemScenarieAendringer` matcher eksisterende rækker på
 * sti og retter kun værdi/rækkefølge — ikke typen. En til/fra-ændring der skifter
 * type (enable <-> disable) slettes derfor først og oprettes så igen.
 *
 * Runde 18 (review af fund 5): forskellen regnes mod databasens liste, læst lige før gemmet — ikke mod sidens. Gemmet er
 * flere kald og ikke atomisk; fejlede B efter A, kendte siden ikke A, og et nyt gem (også et hurtigt andet klik, før en
 * genlæsning var landet) oprettede A igen, hvorefter hvert gem og startBestilling afviste "A står to gange".
 */
export async function gemÆndringer(
    id: string, nye: readonly ÆndringUdkast[], hentGemte: (id: string) => Promise<readonly ScenarieAendring[]> = læsGemteÆndringer,
): Promise<void> {
    const eksisterende = await hentGemte(id);
    const skift = new Set(eksisterende.filter((e) => e.type !== "set" && nye.some((n) => n.type !== "set" && n.sti === e.sti && n.type !== e.type)).map((e) => e.sti));
    if (skift.size === 0) return gemScenarieAendringer(id, eksisterende, nye);
    await gemScenarieAendringer(id, eksisterende, nye.filter((n) => !(n.type !== "set" && skift.has(n.sti))));
    await gemScenarieAendringer(id, [], nye.filter((n) => n.type !== "set" && skift.has(n.sti)));
}

/**
 * Kører et gem og genindlæser siden bagefter — KUN når det lykkes. Runde 18 genindlæste også efter en fejl (mod
 * dubletten ovenfor), men det kasserede kladden: var backenden nede, fejlede genlæsningen også, og siden viste
 * Indlæser-kortet i stedet for redigeringen; var gemmet delvist, gav de genlæste rækker et nyt stempel, Redigering blev
 * monteret på ny, og både de ugemte ændringer og fejlbeskeden forsvandt. Dubletten undgås nu i gemÆndringer, der regner
 * mod databasens liste, så en fejl lader kladden og beskeden stå, og brugeren kan prøve igen.
 */
export async function gemOgGenindlæs(gem: () => Promise<void>, genindlæs: () => void = opdaterAlt): Promise<void> {
    await gem();
    genindlæs();
}
