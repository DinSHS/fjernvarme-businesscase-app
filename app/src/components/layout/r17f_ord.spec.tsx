// Runde 17, del F (opfølgning på P2.2): da layout.mjs fik alle sider, fandt R1 med værst tænkelige data en
// sammenligningsside, der rullede vandret ved 320 px (340 > 320). To tekster i kort — budskabet i »Scenariet fortalt« og
// et punkt i »Anbefaling« — indeholdt et ord uden mellemrum (en kode på 60 tegn), og overflow-wrap var normal, så teksten
// flød ud over kortet. Ældre end del F; den håndskrevne ruteliste målte ikke den side.
//
// Tekst i et kort må nu bryde et ord, der ellers ikke kan være der (break-word: ændrer ikke en tabels kolonnebredder,
// som anywhere gør). Målt på den beregnede stil med appens stilark; negativ kontrol med en regel, der slår det fra.
import { cleanup, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { indsaetRegel, indsaetStilark } from "@/styles/stilark.testdata";
import { Kort } from "./index";

let fjern = () => {};
beforeAll(() => { fjern = indsaetStilark("styles/layout.css"); });
afterAll(() => fjern());
afterEach(cleanup);

describe("et langt ord i et kort flyder ikke ud over kortet", () => {
    it("kortet bryder et ord, der ellers ikke kan være der (beregnet stil)", () => {
        const { container } = render(<Kort titel="Scenariet fortalt" budskab="I dette scenarie slår vi en_kode_paa_tres_tegn_uden_mellemrum_xxxxxxxxxxxxxxxxxxxxxx fra."><p>tekst</p></Kort>);
        const kort = container.querySelector("[data-layout=kort]")!;
        expect(getComputedStyle(kort).overflowWrap).toBe("break-word");          // før: "" (normal)
        const slaaFra = indsaetRegel("[data-layout=kort] { overflow-wrap: normal !important }");
        try { expect(getComputedStyle(kort).overflowWrap).toBe("normal"); } finally { slaaFra(); }
    });
});
