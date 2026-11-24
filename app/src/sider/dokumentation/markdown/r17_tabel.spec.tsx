// Runde 17, fund 6: markdown-tabeller brød tal og flag midt i. Målt før i DOM: i Information › Referencetal stod gabet
// "0,109 %" over to linjer i en celle på 45 px (fem celler), og i Dokumentation › Kørsel var flag og filnavne delt
// ("--start YYYY-" / "MM-DD", "_manifest.jso" / "n"): 4 celler ved 1440 px og 52 ved 390 px.
// Årsagen var `overflow-wrap: anywhere` på hele .fjv-md: den lader tabellens kolonner krympe til ét tegns bredde.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownBlokke } from "./Markdown";
import { parsMarkdown } from "./parse";

const css = readFileSync(resolve(__dirname, "markdown.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const krop = (vaelger: RegExp) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => vaelger.test(m[1].trim())).map((m) => m[2]).join(" ");

const KILDE = `
| Kørsel | Gab | Løsetid | Flag |
|---|---|---:|---|
| Andeby helår, med balancering | 0,109 % | 17 min | \`--start YYYY-MM-DD\` |
| Spor A-anker (Billund) | under 0,02 % af objektivet | 2–3 min | se \`_manifest.json\` |
`;

function celler() {
    const { container } = render(<MarkdownBlokke blokke={parsMarkdown(KILDE)} link={(href) => ({ href, ekstern: false })} />);
    return [...container.querySelectorAll("tbody tr")].map((tr) => [...tr.querySelectorAll("td")].map((td) => td.className));
}

describe("markdown-tabel: tal, datoer og kode deles ikke", () => {
    it("holder en celle, der kun er et tal med enhed, på én linje", () => {
        const [r1, r2] = celler();
        expect(r1[1]).toBe("fjv-fast");              // "0,109 %"
        expect(r2[1]).toBe("");                      // "under 0,02 % af objektivet" er tekst og må ombrydes
        expect(r1[0]).toBe("");                      // navnet må ombrydes ved mellemrum
    });
    it("lader en højrestillet kolonne være en talcelle som før (den er udelt i forvejen)", () => {
        expect(celler().map((r) => r[2])).toEqual(["fjv-h", "fjv-h"]);
    });
    it("lader ikke tabellens kolonner krympe til ét tegn: ord deles kun i løbende tekst", () => {
        // `anywhere` må kun gælde afsnit og lister (lange stier i løbende tekst), ikke tabelceller.
        expect(krop(/^\.fjv-md-tabel th, \.fjv-md-tabel td$/)).toMatch(/overflow-wrap:\s*normal/);
    });
    it("deler ikke kode i en tabelcelle (flag med argument, filnavne)", () => {
        expect(krop(/^\.fjv-md-tabel \.fjv-md-kode$/)).toMatch(/white-space:\s*nowrap/);
    });
});
