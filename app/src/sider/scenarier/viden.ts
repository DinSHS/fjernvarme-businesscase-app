//-----------------------------------------------------------------------
// Typer for fagstoffet fra fv-ekspert (viden/knapper.json, viden/felt_katalog.json).
// Selve dataene står i viden.data.ts (genereret af _byg/byg_viden.py).
//-----------------------------------------------------------------------

export interface Regel { regel: string; kilde: string }

export interface FastVindue { navn: string; periode_start: string; periode_slut: string; note: string; kilde: string }

/** Et valg brugeren skal træffe for en knap (fx hvilken enhed). */
export interface KnapValg {
    pladsholder: string;
    /** `units`/`storage`/`prices` = navne fra værket; `modelrepo data/` = filer. */
    fra?: string;
    /** `enabled = true` / `enabled = false`. */
    filter?: string;
    tilladte?: string[];
}

export interface KnapAendring {
    type: "set" | "enable" | "disable";
    sti: string;
    vaerdi_json?: string;
    gentag_for?: string;
    kun_hvis_stien_findes?: boolean;
}

export interface KnapSide {
    med_balancering?: boolean;
    balancing_method?: "legacy" | "activation_value";
    ekstra_flag?: string;
    heat_csv?: string | null;
    note?: string;
    aendringer: KnapAendring[];
}

export interface Knap {
    id: string;
    spoergsmaal: string;
    gruppe: string;
    forklaring: string;
    valg: KnapValg[];
    reference: KnapSide;
    scenarie: KnapSide;
    kraever_stier: string[];
    tilgaengelig_i: string[];
    advarsler?: string[];
    /** Fagtekst når knappen ikke kan bruges i et værk (fv-ekspert); den rå sti står i tooltip. */
    utilgaengelig_tekst?: string;
    noter?: string[];
    sweep?: { sti: string; eksempel_vaerdier: number[]; kilde: string };
    kilde: string;
}

/**
 * Appens egen visning af spørgsmålene (viden/spoergsmaal_visning.json; runde 17, del G, G2). Egen antagelse: udvælgelsen
 * *Mest brugt*, gruppernes navne og de korte forklaringer er appens, ikke modelrepoets. Modelrepoets forklaring og kilde
 * (Knap.forklaring, Knap.kilde) står uændret under *Grundlag og antagelser*.
 */
export interface Spoergsmaalsvisning {
    beskrivelse: string;
    egen_antagelse: string;
    mest_brugt: string[];
    grupper: { gruppe: string; navn: string }[];
    korte: Record<string, string>;
    /** Grunden, når et spørgsmål ikke kan stilles; `{vaerk}` er værkets navn. Nævner aldrig et andet værk (fund 11). */
    kan_ikke: Record<string, string>;
    /** Værkets fane, hvor det, der mangler, kan tilføjes (#/konfiguration/<kode>/<fane>). */
    kan_ikke_fane: Record<string, string>;
    /** Svaret i spørgsmålets retning (del H, H9): hvad skabelonerne betyder. */
    svar_betyder: string;
    /** Pr. spørgsmål: tekst for Δ = scenarie − reference > 0 (`positiv`) og < 0 (`negativ`); {beløb} uden fortegn. */
    svar: Record<string, { positiv: string; negativ: string } | undefined>;
    /** Del I (I2): hvad gengivelserne af knappens advarsler er. */
    advarsler_betyder: string;
    /** Pr. spørgsmål: knappens advarsler i driftssprog, én pr. advarsel i knapper.json og i samme rækkefølge. */
    advarsler: Record<string, string[] | undefined>;
}

export interface Feltpost {
    sti: string;
    sektion: string;
    etiket: string;
    enhed: string | null;
    type: string | null;
    tilladte: unknown[] | null;
    min: number | null;
    max: number | null;
    forklaring: string | null;
    avanceret: boolean | null;
    kan_saettes_i_scenarie: boolean | null;
}
