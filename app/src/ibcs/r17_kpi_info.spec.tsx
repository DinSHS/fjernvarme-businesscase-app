// Runde 17, del D (leads afgørelse 8): ⓘ-knappen i nøgletalskortet var en flex-genstand med fast bredde 18 px, men
// uden forbud mod at skrumpe. Set ved 390 px på sammenligningssiden: når navnet er langt ("Driftsomkostning"), klemtes
// knappen til en smal oval. Kun layout — kortets notation (værdi, varianser, farver) er uændret.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KpiCard } from "./index";

describe("nøgletalskortets ⓘ-knap", () => {
    it("må ikke skrumpe, når navnet er langt (align start: knappen står i samme række som navnet)", () => {
        const html = renderToStaticMarkup(<KpiCard label="Driftsomkostning" unit="i t.kr." value={3.4645e6} scale={{ factor: 1e3, prefix: "t", decimals: 1 }}
            align="start" definition="Modellens objektiv for perioden." variances={[]} />);
        const knap = /<button[^>]*aria-label="Om Driftsomkostning"[^>]*>/.exec(html)?.[0] ?? "";
        // Del E (B4): knappen er 24 × 24 px (klikmålet); cirklen inden i er 18 px (r17e_klikmaal.spec.tsx).
        expect(knap).toContain("width:24px");
        expect(knap).toContain("height:24px");
        expect(knap).toMatch(/flex-shrink:0/);                          // før: manglede — knappen blev en oval
    });
});
