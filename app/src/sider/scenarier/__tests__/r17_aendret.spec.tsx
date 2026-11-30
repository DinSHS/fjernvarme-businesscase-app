// Runde 17, E4: i tabellen over parrets forskelle (Nyt scenarie, trin 3) var referencens "Uden" markeret som ændret,
// selv om den var lig værkets værdi — fordi "Uden" blev sammenlignet som tekst med "Uden (modelrepoet)". Markeringen
// skal følge VÆRDIEN, ikke teksten i kolonnen ved siden af.
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Modelkoersel } from "@/lib/modelspejl";
import type { Forslag } from "../logik";
import { Parforskel } from "../NytScenarie";

const felter = { med_balancering: false, balancing_method: null, ekstra_flag: null, heat_csv: null };
const reference: Forslag = { felter, aendringer: [] } as unknown as Forslag;
const scenarie: Forslag = { felter, aendringer: [{ type: "disable", sti: "tank_lav" }] } as unknown as Forslag;
const blade = new Map<string, string>([["storage.tank_lav.enabled", "true"]]);
const uden = { med_balancering: false } as Modelkoersel;

function celler(par: { reference: Forslag; scenarie: Forslag }, mk: Modelkoersel | undefined, hvad: string) {
    render(<Parforskel par={par} blade={blade} serier={[]} mk={mk} standardVarmelast={{ type: "syntetisk" }} />);
    const række = screen.getByText(hvad).closest("tr")!;
    const [, vaerk, ref, scen] = [...række.querySelectorAll("td")];
    return { vaerk: vaerk.textContent, ref: ref.textContent, scen: scen.textContent, refÆndret: !!ref.querySelector(".fs-ny"), scenÆndret: !!scen.querySelector(".fs-ny") };
}

describe("Parforskel: kun det, der afviger, er markeret", () => {
    it("markerer ikke referencens balancemarked, når det er som modelrepoets kørsel af casen", () => {
        const c = celler({ reference, scenarie }, uden, "Balancemarked");
        expect(c).toMatchObject({ vaerk: "Uden (modelrepoet)", ref: "Uden", scen: "Uden" });
        expect(c.refÆndret).toBe(false);
        expect(c.scenÆndret).toBe(false);
    });

    it("markerer heller ikke, når værket ingen modelkørsel har (egen antagelse: uden)", () => {
        const c = celler({ reference, scenarie }, undefined, "Balancemarked");
        expect(c).toMatchObject({ vaerk: "Uden (egen antagelse)", ref: "Uden" });
        expect(c.refÆndret).toBe(false);
    });

    it("markerer referencen, når den faktisk afviger fra værket", () => {
        const med = { felter: { ...felter, med_balancering: true }, aendringer: [] } as unknown as Forslag;
        const c = celler({ reference: med, scenarie: med }, uden, "Balancemarked");
        expect(c).toMatchObject({ ref: "Med", scen: "Med" });
        expect(c.refÆndret).toBe(true);
        // Scenariet er som referencen: det er ikke parrets forskel.
        expect(c.scenÆndret).toBe(false);
    });

    it("markerer scenariets ændring og lader referencen stå, når den er som værket", () => {
        const c = celler({ reference, scenarie }, uden, "tank_lav i drift");
        expect(c).toMatchObject({ vaerk: "Til", ref: "Til", scen: "Fra" });
        expect(c.refÆndret).toBe(false);
        expect(c.scenÆndret).toBe(true);
    });
});
