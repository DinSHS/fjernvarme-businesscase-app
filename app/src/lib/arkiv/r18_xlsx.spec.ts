// Runde 18 (ultracode-reviewet af frontend, "Øvrige bekræftede fund"): arkivlæseren (lib/arkiv/xlsx.ts › læsXlsx)
// havde ingen øvre grænse for række- og kolonnenummer. Én celle som A999999999999 blev læst som række 999.999.999.999,
// og arkivets tabellæser (bog.ts › læsTabel) gennemløber alle rækkenumre fra 3 til den sidste — fanen frøs.
// Værksarkets læser afviser allerede det samme (eksport/xlsx.ts › delRef, "uden for et regnearks grænser"); arkivets
// læser gør nu det samme med Excels grænser: 1.048.576 rækker og 16.384 kolonner (XFD).
// Skrevet FØR rettelsen: læsXlsx læste cellen uden at sige noget.
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { læsXlsx } from "./xlsx";

function bog(celle: string): Uint8Array {
    return zipSync({
        "xl/workbook.xml": strToU8('<workbook><sheets><sheet name="Ark" sheetId="1" r:id="rId1"/></sheets></workbook>'),
        "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
        "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData><row r="1"><c r="${celle}"><v>1</v></c></row></sheetData></worksheet>`),
    });
}

describe("arkivlæseren afviser celler uden for et regnearks grænser", () => {
    for (const ref of ["A999999999999", "A1048577", "XFE1"]) {
        it(`${ref} afvises`, () => {
            expect(() => læsXlsx(bog(ref))).toThrow(/uden for et regnearks grænser/);       // før: læst uden fejl
        });
    }
    it("XFD1048576 (den sidste celle) læses", () => {
        expect(læsXlsx(bog("XFD1048576"))[0].celler.get(1_048_576)?.get(16_384)).toBe(1);
    });
});
