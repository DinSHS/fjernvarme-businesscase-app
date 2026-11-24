// Runde 17, trin 1: datoer, perioder og tal brydes ikke over to linjer. Målt før (skaermbilleder/maal.mjs ved 390 px):
// "24.11.2026, 11.25" over to linjer i tidsserielisten, "05-01-2026 – 16-01-2026" i scenariets forhåndsvisning.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tabel, Udelt } from "@/components/layout";
import { erUdelt } from "@/lib/format";

describe("Tabel: en kolonne kan være udelt", () => {
    const rækker = [{ id: "a", hvornaar: "24.11.2026, 11.25", tal: 12, tekst: "En længere forklaring, som gerne må ombrydes" }];
    const celler = () => {
        const { container } = render(<Tabel rækker={rækker} nøgle={(r) => r.id} kolonner={[
            { navn: "Hvornår", fast: true, vis: (r) => r.hvornaar },
            { navn: "Antal", tal: true, vis: (r) => r.tal },
            { navn: "Tekst", vis: (r) => r.tekst },
        ]} />);
        return [...container.querySelectorAll("tbody td")].map((td) => td.className);
    };
    it("giver datokolonnen klassen fjv-fast, talkolonnen fjv-h og lader teksten ombryde", () => {
        expect(celler()).toEqual(["fjv-fast", "fjv-h", ""]);
    });
});

describe("Udelt: en kort værdi, der kun er tal, dato eller periode, holdes på én linje", () => {
    it.each([
        "24.11.2026, 11.25", "05-01-2026 – 16-01-2026", "01-07-2025", "0,02 %", "100 kr.", "−329,4", "+23,5 t.kr.", "7.000 m³", "ca. 8 min", "12",
        // Datoer med månedsnavn (målt i Referencetal efter fund 6: "2." / "marts–" / "23. juni" / "2026" over fire linjer).
        "2. marts–23. juni 2026", "jul 2025–jun 2026", "5.–16. jan. 2026", "14. november 2026",
    ])("%s er udelt", (v) => {
        expect(erUdelt(v)).toBe(true);
        const { container } = render(<Udelt>{v}</Udelt>);
        expect(container.querySelector("span.fjv-fast")?.textContent).toBe(v);
    });
    it.each([
        "fra", "Følg værkets aktive tidsserie (indbygget profil)", "tank_lav", "",
        // Et tal fulgt af en sætning er tekst, ikke en dato: kun månedsnavne tæller som ord i en dato.
        "5 enheder er slået fra", "marts", "Spor B (Billund)",
        // Over 28 tegn: en lang værdi skal kunne ombrydes, også når den begynder med et tal.
        "2026-01-05 00:00 til 2026-01-16 23:00 lokal tid",
    ])("«%s» er almindelig tekst", (v) => {
        expect(erUdelt(v)).toBe(false);
        const { container } = render(<Udelt>{v}</Udelt>);
        expect(container.querySelector(".fjv-fast")).toBeNull();
        expect(container.textContent).toBe(v);
    });
});
