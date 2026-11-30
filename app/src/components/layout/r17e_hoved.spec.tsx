// Runde 17, del E (B2, opfølgning): to ting, målingen med de nye krav fandt efter B2 og B4.
//
//   K2  Tabelhoveder må nu ombrydes — også et hoved, der er en dato: »jan. 2026« stod over to linjer i månedstabellerne på
//       sammenligningen ved 390 px. Et hoved, der er et tal eller en dato, brydes ikke (samme regel som cellerne: erUdelt).
//   K5  Kørselssidens »Hele det effektive input« rullede i sin ramme ved 1280–1440 px (1.150/1.204 ved 1440; også før
//       del E): værdierne er JSON og sha'er uden mellemrum, sat i monospace, og kunne ikke ombrydes.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Tabel } from "./index";

afterEach(cleanup);

describe("tabelhoveder: tal og datoer brydes ikke", () => {
    it("»jan. 2026« og »2026« står på én linje; »Driftsomkostning (t.kr.)« og »Hele perioden« må ombrydes", () => {
        const { container } = render(<Tabel rækker={["a"]} nøgle={(x) => x} kolonner={[
            { navn: "Enhed", vis: (x) => x },
            { navn: "jan. 2026", tal: true, vis: () => "1" },
            { navn: "2026", vis: () => "1" },
            { navn: "Driftsomkostning (t.kr.)", tal: true, vis: () => "1" },
            { navn: "Hele perioden", tal: true, vis: () => "1" },
        ]} />);
        expect([...container.querySelectorAll("th")].map((th) => [th.textContent, th.classList.contains("fjv-fast")])).toEqual([
            ["Enhed", false], ["jan. 2026", true], ["2026", true], ["Driftsomkostning (t.kr.)", false], ["Hele perioden", false]]);
    });
});

describe("kørselssidens frosne input", () => {
    it("værdierne må ombrydes hvor som helst (JSON og sha'er har ingen mellemrum)", () => {
        const kilde = readFileSync(resolve(__dirname, "../../sider/analyser/koersel.tsx"), "utf8");
        expect(kilde).toMatch(/\{ navn: "Værdi", vis: \(x\) => <span className="fjv-a-tag fjv-a-tag-bryd">/);
        const css = readFileSync(resolve(__dirname, "../../sider/analyser/analyser.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        expect(css).toMatch(/\.fjv-a-tag-bryd\s*\{[^}]*overflow-wrap:\s*anywhere/);
    });
});
