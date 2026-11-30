// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): valideringsfejl i Konfiguration.
//  * Et tekst-/talfelt med fejl var markeret ugyldigt, men fejlteksten var ikke koblet til feltet (aria-describedby), så
//    en skærmlæser med fokus i feltet fik ikke at vide, hvorfor (Felt.tsx:67-70).
//  * En celle i en liste/tabel (fx COP-tabellen) fik hverken aria-invalid eller rød ramme; kun listens fælles tekst stod
//    under tabellen (Felt.tsx:138).
// Skrevet FØR rettelsen: ingen beskrivelse, ingen aria-invalid på cellen.
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FeltInput } from "./Felt";
import { findFelt } from "./katalog";
import type { Kladde } from "./redigering";

afterEach(cleanup);

function Med({ sti, gammel }: { sti: string; gammel: string }) {
    const [k, setK] = useState<Kladde | undefined>();
    return <FeltInput sti={sti} post={findFelt(sti)} gammel={gammel} k={k} sæt={(x) => setK(x ?? undefined)} />;
}

describe("fejlen er knyttet til feltet", () => {
    it("talfelt: aria-invalid og aria-describedby peger på fejlteksten", () => {
        render(<Med sti="units.h.p_max_heat" gammel="12.0" />);
        const felt = screen.getByLabelText("Maks. varmeeffekt");
        fireEvent.change(felt, { target: { value: "tolv" } });
        expect(felt).toHaveAttribute("aria-invalid", "true");
        expect(felt).toHaveAccessibleDescription(/ikke et tal/);                      // før: ingen beskrivelse
        fireEvent.change(felt, { target: { value: "13" } });
        expect(felt).not.toHaveAttribute("aria-invalid");
        expect(felt).not.toHaveAttribute("aria-describedby");
    });

    it("tabelcelle: kun den ugyldige celle er ugyldig, og den er beskrevet af listens fejl", () => {
        const gammel = '[{"t_ambient":-10.0,"heat_mw":2.55,"el_mw":1.062},{"t_ambient":0.0,"heat_mw":3.4,"el_mw":1.169}]';
        render(<Med sti="units.vp.cop_curve.points" gammel={gammel} />);
        const celle = screen.getByLabelText(/række 2, heat_mw/);
        fireEvent.change(celle, { target: { value: "tre" } });
        expect(celle).toHaveAttribute("aria-invalid", "true");                         // før: ingen markering
        expect(celle).toHaveAccessibleDescription(/række 2, heat_mw/);
        expect(screen.getByLabelText(/række 1, heat_mw/)).not.toHaveAttribute("aria-invalid");
        fireEvent.change(celle, { target: { value: "3,5" } });
        expect(celle).not.toHaveAttribute("aria-invalid");
    });
});
