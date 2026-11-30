// Til prøver, der måler den BEREGNEDE stil i jsdom med appens rigtige stilark (runde 17, del F, Codex P3.5: prøverne læste
// CSS-reglerne som tekst og bestod med et stilark, der gjorde bruddet; jsdom anvender et indsat stilark i getComputedStyle,
// også `!important`). jsdom har intet layout: om en tabel ruller i sin ramme, måles af layout.mjs R7 og maal.mjs K5.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Indsæt stilarkene (stier fra app/src) i dokumentet; returnerer en funktion, der fjerner dem igen. */
export function indsaetStilark(...filer: string[]): () => void {
    const el = filer.map((f) => {
        const st = document.createElement("style");
        st.textContent = readFileSync(resolve(__dirname, "..", f), "utf8");
        document.head.append(st);
        return st;
    });
    return () => el.forEach((st) => st.remove());
}

/** Indsæt en regel (fx et bevidst brud i en negativ kontrol); returnerer en funktion, der fjerner den. */
export function indsaetRegel(css: string): () => void {
    const st = document.createElement("style");
    st.textContent = css;
    document.head.append(st);
    return () => st.remove();
}
