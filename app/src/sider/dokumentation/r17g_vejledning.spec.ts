// Runde 17, del G, trin 9: *Sådan bruger du appen* §2 beskriver siden, som den er nu (retning B: én side). Før stod der
// fire trin (Værk › Spørgsmål › Reference og scenarie › Bekræft og kør), "vælg en knap" og "en grå knap" — trinlinjen,
// værkstabellen og de spærrede knapper er væk (del G, trin 3–5). Kopien i appen følger kilden (indhold.spec.ts, I4).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const kilde = readFileSync(resolve(__dirname, "../../../../viden/app_tekster/saadan_bruger_du_appen.md"), "utf8").replace(/\r\n/g, "\n");
const afsnit2 = kilde.slice(kilde.indexOf("## 2. Scenarier"), kilde.indexOf("## 3. "));

describe("vejledningens §2 følger spørgsmålssiden", () => {
    it("ingen fire trin, ingen knapper, ingen grå knap", () => {
        expect(afsnit2).not.toMatch(/fire trin/);
        expect(afsnit2).not.toMatch(/vælg en knap|grå knap|Én knap ad gangen/i);
        expect(afsnit2).not.toMatch(/\*\*Værk\*\* — vælg værket/);
    });
    it("spørgsmål og kør: Mest brugt, forslaget med Som i dag og Ændret, Regnet før og vejen fra værket", () => {
        for (const ord of ["Stil et spørgsmål", "Mest brugt", "Kan ikke stilles til", "Som i dag", "Ændret", "Justér", "Grundlag og antagelser", "Regnet før", "Se svaret", "Ét spørgsmål ad gangen"]) {
            expect(afsnit2).toContain(ord);
        }
        expect(afsnit2).toMatch(/appens egne/);                                  // Mest brugt og forklaringerne (G2)
    });
    it("kildehenvisningerne står stadig", () => {
        expect(afsnit2).toContain("(Kilde: doc/KOERSEL.md:109-110)");
        expect(afsnit2).toContain("(Kilde: doc/KOERSEL.md:43-44)");
    });
});
