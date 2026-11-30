// Runde 18, spor logik (frontend-review fund 3): et nyt element i en TOM liste får listens elementtype fra kataloget,
// ikke altid decimaltal. Før: skabelonen var `base: "0.0"`, så en dato eller et enhedsnavn kastede "… er ikke et tal",
// og en heltalsliste (måneder) blev gemt som [10.0].
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FeltInput } from "./Felt";
import { findFelt } from "./katalog";

function tilføjEt(sti: string, tekst: string) {
    const sæt = vi.fn();
    const { unmount } = render(<FeltInput sti={sti} post={findFelt(sti)} gammel="[]" k={undefined} sæt={sæt} etiket="liste" />);
    fireEvent.click(screen.getByRole("button", { name: "Tilføj element" }));
    fireEvent.change(screen.getByLabelText("liste: element 0"), { target: { value: tekst } });
    unmount();
    return sæt.mock.calls.at(-1)?.[0];
}

describe("tom liste: nyt element efter katalogets elementtype (r18 fund 3)", () => {
    it("ekstra helligdage er datoer (tekst)", () => {
        expect(tilføjEt("electricity.tariff_consumption.extra_holidays", "2026-05-14")).toEqual({ tekst: '["2026-05-14"]', json: '["2026-05-14"]', fejl: null });
    });
    it("en gruppes enheder er enhedsnavne (tekst)", () => {
        expect(tilføjEt("ancillary_groups.elkedler.units", "elkedel")).toMatchObject({ json: '["elkedel"]', fejl: null });
    });
    it("sæsonens måneder er heltal, ikke decimaltal", () => {
        expect(tilføjEt("electricity.tariff_consumption.net_tariff.seasons.vinter.months", "10")).toMatchObject({ json: "[10]", fejl: null });
        expect(tilføjEt("units.vp.ancillary.bid_window.months", "4")).toMatchObject({ json: "[4]", fejl: null });
        expect(tilføjEt("units.vp.ancillary.bid_window.hours_local", "6")).toMatchObject({ json: "[6]", fejl: null });
    });
    it("grundlastprofilen er decimaltal (katalogets standard)", () => {
        expect(tilføjEt("heat_load_params.baseline_profile_mw", "6")).toMatchObject({ json: "[6.0]", fejl: null });
    });
});
