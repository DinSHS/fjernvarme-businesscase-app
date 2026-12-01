// Runde 20, tekst 3.3.1: ingen tankestreg i titlen på Side og Kort. Slutgennemgangen udvidede reglen til budskab og fod,
// efter at tankestregerne var taget ud af brødtekst, budskaber og kortfødder i sider/ og components/. Titel og afgrænsning er linje 1 og 3 i
// trelinjetitlen, og et indskud med "—" læser som skabelontekst ("Anbefalinger — hvad bør vi gøre?").
// Testen læser TSX-kilderne som syntakstræ og ser kun på tekst, der står i selve attributten. Tekst, der kommer fra en
// variabel, fx modelspejlets genererede strenge i lib/modelspejl.data.ts, er derfor undtaget af sig selv.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC = resolve(__dirname, "../..");
function filer(mappe: string): string[] {
    return readdirSync(mappe).flatMap((n) => {
        const sti = join(mappe, n);
        return statSync(sti).isDirectory() ? filer(sti) : /\.tsx$/.test(n) && !/\.spec\./.test(n) ? [sti] : [];
    });
}

/** Al bogstavelig tekst i et attributudtryk: strenge, skabelonstykker og JSX-tekst. */
function tekster(n: ts.Node): string[] {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return [n.text];
    if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) return [n.text];
    if (ts.isJsxText(n)) return [n.text];
    const ud: string[] = [];
    n.forEachChild((b) => { ud.push(...tekster(b)); });
    return ud;
}

/** Fundene i én kildetekst: "—" i titel, afgrænsning, budskab eller fod på Side eller Kort, som "sti:linje attribut". */
function fund(tekst: string, sti = "x.tsx"): string[] {
    const ud: string[] = [];
    const kilde = ts.createSourceFile(sti, tekst, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const gå = (n: ts.Node) => {
        if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && /^(Side|Kort)$/.test(n.tagName.getText(kilde))) {
            for (const a of n.attributes.properties) {
                if (!ts.isJsxAttribute(a) || !a.initializer || !/^(titel|afgraensning|budskab|fod)$/.test(a.name.getText(kilde))) continue;
                if (tekster(a.initializer).some((t) => t.includes("—"))) {
                    const linje = kilde.getLineAndCharacterOfPosition(a.getStart(kilde)).line + 1;
                    ud.push(`${sti}:${linje} ${a.getText(kilde)}`);
                }
            }
        }
        n.forEachChild(gå);
    };
    gå(kilde);
    return ud;
}

describe("titler, budskaber og fødder uden tankestreg", () => {
    it("ingen Side eller Kort har '—' i titel, afgrænsning, budskab eller fod", () => {
        const alle = filer(SRC).flatMap((sti) => fund(readFileSync(sti, "utf8"), relative(SRC, sti).replace(/\\/g, "/")));
        expect(alle).toEqual([]);
    });

    it("reglen fanger et indskud i titel og afgrænsning på Kort og Side, også i en skabelonstreng", () => {
        expect(fund("const x = <Kort titel={`A — ${n}`} />;")).toHaveLength(1);
        expect(fund('const x = <Side afgraensning="a — b">c</Side>;')).toHaveLength(1);
        expect(fund('const x = <Kort budskab="a — b" />;')).toHaveLength(1);
        expect(fund("const x = <Kort fod={<>a — <a>b</a></>} />;")).toHaveLength(1);
    });

    it("reglen ser ikke på andre attributter eller andre komponenter", () => {
        expect(fund('const x = <Kort handling="a — b" />;')).toEqual([]);
        expect(fund('const x = <IbcsFigur titel="a — b" />;')).toEqual([]);
        expect(fund('const x = <IbcsFigur budskab="a — b" />;')).toEqual([]);
    });
});
