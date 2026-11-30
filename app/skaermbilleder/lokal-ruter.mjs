// Ruterne i en KØRENDE lokal udgave (`python -m fjernvarme_app --demo`), fundet gennem serverens eget API — aldrig med
// et fast række-id, så listen virker mod enhver datamappe. Ruter, der kræver kørsler, som ikke findes, udelades.
// Bruges af maal.mjs (et udsnit: én rute pr. sidetype) og tag_lokal.mjs (alle).
//
// De sider, der kræver et par, findes på scenariernes navne, som appen selv giver dem under *Scenarier › Nyt scenarie*
// ("Hvad er tanken værd?" → "… reference" og "… scenarie"). Bestil parret for Andeby i vintervinduet først, hvis
// sammenligningssiden skal med.

const hent = async (grund, sti) => {
    const svar = await fetch(grund + sti);
    if (!svar.ok) throw new Error(`${grund}${sti}: HTTP ${svar.status}`);
    return (await svar.json()).items;
};

/** Læs kørsler og scenarier og peg de rækker ud, ruterne bygges af. */
export async function data(grund) {
    const koersler = await hent(grund, "/api/data/Koersel?first=200");
    const scenarier = await hent(grund, "/api/data/Scenarie?first=200");
    const scen = (re) => scenarier.find((s) => re.test(s.navn));
    const faerdig = (s) => koersler.find((k) => k.scenarie_id === s?.id && k.status === "faerdig");
    const tankRefScen = scen(/tanken værd.*reference/), tankScenScen = scen(/tanken værd.*scenarie/);
    const iPar = new Set(scenarier.filter((s) => /(reference|scenarie)\)?$/.test(s.navn)).map((s) => s.id));
    return {
        tankRefScen, tankScenScen,
        tankRef: faerdig(tankRefScen), tankScen: faerdig(tankScenScen),
        balScen: faerdig(scen(/balancemarkedet værd.*scenarie/)),
        // En færdig kørsel uden for et par (fx den hurtige kørsel af Andeby i to døgn).
        enkelt: koersler.find((k) => k.status === "faerdig" && !iPar.has(k.scenarie_id)),
    };
}

const FANER = ["enheder", "lagre", "priser", "el", "balancering", "varmelast", "tid", "meta", "tidsserier", "log", "aendringer", "kilde", "eksport"];
const EMNER = ["hvad-er-modellen", "differensmetoden", "ordliste", "referencetal", "datadaekning", "begraensninger", "fabric-og-kapacitet"];
const DOKUMENTER = ["saadan_bruger_du_appen", "arkitektur", "koersel", "om", "licens", "rapport_v4"];

/** Alle sidetyper: [navn, hash]. `vaerk` er værkskoden (standard: kursets Andeby). */
export function alle(d, vaerk = "andeby") {
    return [
        ["konfiguration", "#/konfiguration"],
        ["konfiguration-nyt", "#/konfiguration/nyt"],
        [`konfiguration-${vaerk}`, `#/konfiguration/${vaerk}`],
        ...FANER.map((f) => [`konfiguration-${vaerk}-${f}`, `#/konfiguration/${vaerk}/${f}`]),
        [`konfiguration-${vaerk}-ny-enhed`, `#/konfiguration/${vaerk}/ny-enhed`],
        ["konfiguration-findes-ikke", "#/konfiguration/findes_ikke"],
        ["scenarier", "#/scenarier"],
        ["scenarier-nyt", "#/scenarier/nyt"],
        // Uden et valgt spørgsmål: R8 i layout.mjs vælger et og måler, om noget springer (runde 17, del G).
        [`scenarier-nyt-${vaerk}`, `#/scenarier/nyt/${vaerk}`],
        [`scenarier-nyt-${vaerk}-tank`, `#/scenarier/nyt/${vaerk}/tankens_vaerdi/vinter`],
        [`scenarier-nyt-${vaerk}-ny-enhed`, `#/scenarier/nyt/${vaerk}/ny_enhed/vinter`],
        d.tankScenScen && ["scenarier-scenarie-tank", `#/scenarier/${d.tankScenScen.id}`],
        d.tankRefScen && ["scenarier-reference-tank", `#/scenarier/${d.tankRefScen.id}`],
        ["scenarier-arkiv", "#/scenarier/arkiv"],
        ["analyser", "#/analyser"],
        ["analyser-kronologisk", "#/analyser/kronologisk"],
        ["analyser-anbefalinger", "#/analyser/anbefalinger"],
        d.enkelt && ["analyser-koersel-enkelt", `#/analyser/${d.enkelt.id}`],
        d.tankRef && ["analyser-koersel-12doegn", `#/analyser/${d.tankRef.id}`],
        d.tankRef && ["analyser-koersel-sammenlign-liste", `#/analyser/${d.tankRef.id}/sammenlign`],
        d.tankRef && d.tankScen && ["analyser-sammenlign-tank", `#/analyser/sammenlign/${d.tankRef.id}/${d.tankScen.id}`],
        d.tankRef && d.balScen && ["analyser-sammenlign-balance", `#/analyser/sammenlign/${d.tankRef.id}/${d.balScen.id}`],
        d.tankRef && d.enkelt && ["analyser-sammenlign-usammenlignelig", `#/analyser/sammenlign/${d.tankRef.id}/${d.enkelt.id}`],
        ["analyser-koersel-findes-ikke", "#/analyser/00000000-0000-0000-0000-000000000000"],
        ["information", "#/information"],
        ...EMNER.map((e) => [`information-${e}`, `#/information/${e}`]),
        ["dokumentation", "#/dokumentation"],
        ...DOKUMENTER.map((x) => [`dokumentation-${x}`, `#/dokumentation/${x}`]),
        ["ukendt-rute", "#/findes/ikke"],
    ].filter(Boolean);
}

/** En tom installation (ingen værker, ingen kørsler): de sider, hvor tom-tilstanden er noget andet end en tom tabel. */
export const TOMME = [
    ["tom-konfiguration", "#/konfiguration"], ["tom-scenarier", "#/scenarier"], ["tom-scenarier-nyt", "#/scenarier/nyt"],
    ["tom-analyser", "#/analyser"], ["tom-analyser-anbefalinger", "#/analyser/anbefalinger"], ["tom-scenarier-arkiv", "#/scenarier/arkiv"],
];

/** DOM-målets udsnit: én rute pr. sidetype (navnene er nøgler i målefilen og må ikke ændres uden at måle om). */
export function maalte(d, vaerk = "andeby") {
    return [
        ["konfiguration", "#/konfiguration"], ["vaerk", `#/konfiguration/${vaerk}`], ["vaerk-el", `#/konfiguration/${vaerk}/el`],
        ["vaerk-tidsserier", `#/konfiguration/${vaerk}/tidsserier`], ["nyt-vaerk", "#/konfiguration/nyt"],
        ["scenarier", "#/scenarier"], ["nyt-scenarie", `#/scenarier/nyt/${vaerk}/tankens_vaerdi/vinter`],
        d.tankScenScen && ["scenarie", `#/scenarier/${d.tankScenScen.id}`], ["arkiv", "#/scenarier/arkiv"],
        ["analyser", "#/analyser"], ["anbefalinger", "#/analyser/anbefalinger"], d.tankRef && ["koersel", `#/analyser/${d.tankRef.id}`],
        d.tankRef && d.tankScen && ["sammenlign", `#/analyser/sammenlign/${d.tankRef.id}/${d.tankScen.id}`],
        ["information", "#/information"], ["ordliste", "#/information/ordliste"], ["referencetal", "#/information/referencetal"],
        ["dokumentation", "#/dokumentation"], ["dok-koersel", "#/dokumentation/koersel"],
    ].filter(Boolean);
}
