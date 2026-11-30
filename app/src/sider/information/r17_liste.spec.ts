// Runde 17: i Information › Referencetal stod "… alle kørsler, der omfatter perioden fra" efterfulgt af en nummereret
// liste med ét punkt: "1. oktober 2025, også vinduerne nedenfor. …". Emnetekstens linje 11 begyndte med "1. oktober",
// og en linje, der begynder med et tal og et punktum, starter en liste i markdown — også midt i et afsnit.
// Teksten er appens egen (viden/app_tekster), så den rettes ved kilden: linjeskiftet flyttes, ordlyden er uændret.
//
// Testen læser de tekster, appen bundter (indhold/viden, kopieret af kopier-indhold.mjs), og finder hver linje, der
// starter en nummereret liste MIDT I ET AFSNIT. En rigtig liste står efter en tom linje eller efter et andet punkt.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parsMarkdown, type Blok } from "../dokumentation/markdown/parse";

const VIDEN = resolve(__dirname, "../dokumentation/indhold/viden");
function filer(mappe: string): string[] {
    return readdirSync(mappe).flatMap((n) => {
        const sti = join(mappe, n);
        return statSync(sti).isDirectory() ? filer(sti) : n.endsWith(".md") ? [sti] : [];
    });
}

/** Linjer, der begynder med "<tal>. " lige efter en linje med løbende tekst (ikke tom, ikke selv et punkt, ikke i en kodeblok). */
function utilsigtedeLister(kilde: string): string[] {
    const ud: string[] = [];
    const linjer = kilde.split(/\r?\n/);
    let kode = false;
    for (let i = 0; i < linjer.length; i++) {
        if (/^\s*(```|~~~)/.test(linjer[i])) { kode = !kode; continue; }
        if (kode || i === 0) continue;
        const forrige = linjer[i - 1];
        const erPunkt = (l: string) => /^\s*(\d+[.)]|[-*+])\s/.test(l);
        if (/^\d+[.)]\s+\S/.test(linjer[i]) && forrige.trim() !== "" && !erPunkt(forrige) && !/^\s*(#|\||>)/.test(forrige) && !/^\s{2,}\S/.test(forrige))
            ud.push(`linje ${i + 1}: «${linjer[i].slice(0, 40)}» efter «…${forrige.slice(-30)}»`);
    }
    return ud;
}

describe("appens egne tekster: en dato først på linjen bliver ikke til en liste", () => {
    const alle = filer(VIDEN);
    it("finder teksterne", () => {
        expect(alle.length).toBeGreaterThan(10);
    });

    it("ingen linje starter en nummereret liste midt i et afsnit", () => {
        const fund = alle.flatMap((sti) => utilsigtedeLister(readFileSync(sti, "utf8")).map((f) => `${relative(VIDEN, sti).replace(/\\/g, "/")} ${f}`));
        expect(fund).toEqual([]);                    // før: information/08_referencetal.md linje 11: «1. oktober 2025, også vinduerne nedenfor…»
    });

    it("Referencetal: sætningen om spotrettelsen er ét afsnit, og ordlyden er uændret", () => {
        const blokke = parsMarkdown(readFileSync(join(VIDEN, "information/08_referencetal.md"), "utf8"));
        const tekst = (b: Blok): string => (b.t === "afsnit" ? JSON.stringify(b.b) : "");
        const afsnit = blokke.find((b) => b.t === "afsnit" && tekst(b).includes("Fire af tabellens fem tal"))!;
        // Hele sætningen står i afsnittet (før: afsnittet sluttede ved "perioden fra", resten var listens ene punkt).
        expect(tekst(afsnit).replace(/\\n/g, " ")).toContain("Det ændrer alle kørsler, der omfatter perioden fra 1. oktober 2025, også vinduerne nedenfor.");
        expect(tekst(afsnit).replace(/\\n/g, " ")).toContain("en afvigelse fra dem er derfor ikke en fejl.");
        // Emnet har ingen nummereret liste med ét punkt lige efter det afsnit.
        const i = blokke.indexOf(afsnit);
        expect(blokke[i + 1]?.t).not.toBe("liste");
    });
});
