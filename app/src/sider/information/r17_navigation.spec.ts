// Runde 17, del D (leads afgørelse 2; Codex P3): appens egne tekster beskrev navigationen, som den var før skinnen:
// "Appen har fem områder i topmenuen: Dokumentation, Information, Konfiguration, Analyser og Scenarier" og "Tryk Opdatér
// øverst til højre". Fra trin 5 er der en arbejdsgang i tre trin og to opslag i en skinne (til venstre fra 1180 px,
// foldet til en top derunder), og Opdatér står i skinnen.
//
// Testen læser de tekster, appen bundter (indhold/viden, kopieret fra viden/app_tekster af kopier-indhold.mjs), og
// finder stedsangivelser, der ikke længere passer. Kun navigationsbeskrivelser — intet fagligt.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const VIDEN = resolve(__dirname, "../dokumentation/indhold/viden");
function filer(mappe: string): string[] {
    return readdirSync(mappe).flatMap((n) => {
        const sti = join(mappe, n);
        return statSync(sti).isDirectory() ? filer(sti) : n.endsWith(".md") ? [sti] : [];
    });
}
const FORAELDET = [/topmenu/i, /topbjælke/i, /fem områder/i, /Opdatér\*{0,2} øverst til højre/i];

describe("appens egne tekster beskriver navigationen, som den er", () => {
    it("ingen tekst henviser til en topmenu eller til Opdatér 'øverst til højre'", () => {
        const fund = filer(VIDEN).flatMap((f) => readFileSync(f, "utf8").split(/\r?\n/)
            .map((l, i) => (FORAELDET.some((m) => m.test(l)) ? `${relative(VIDEN, f).replaceAll("\\", "/")}:${i + 1}: ${l.trim()}` : null)).filter(Boolean));
        expect(fund).toEqual([]);
    });

    it("vejledningen nævner arbejdsgangens tre trin i rækkefølge og de to opslag", () => {
        const tekst = readFileSync(join(VIDEN, "saadan_bruger_du_appen.md"), "utf8").replace(/\s+/g, " ");
        expect(tekst).toMatch(/tre trin i arbejdsgangen — \*\*Konfiguration\*\*, \*\*Scenarier\*\* og \*\*Analyser\*\* — og to opslag: \*\*Information\*\* og \*\*Dokumentation\*\*/);
        // Den typiske vej er uændret (fagligt indhold røres ikke).
        expect(tekst).toContain("find et værk i Konfiguration → stil et spørgsmål under Scenarier → læs svaret under Analyser");
    });
});
