// node --test skaermbilleder/
import { test } from "node:test";
import assert from "node:assert/strict";
import { andelUnder, brud, noegletal, sammenlign } from "./maal-regn.mjs";

const side = (skrift, ekstra = {}) => ({ hojde: 1000, skrift, under24: 0, under44: 0, antalMaal: 10, maksTegnPrLinje: 80, brudteCeller: 0, overloeb: 0, ...ekstra });

test("andelUnder: tegn under grænsen i hele procent", () => {
    assert.equal(andelUnder({ "11.5": 68, "13.0": 32 }), 68);
    assert.equal(andelUnder({ "12.0": 50, "13.0": 50 }), 0);
    assert.equal(andelUnder({}), 0);
});

test("andelUnder: ét tegn under grænsen bliver ikke rundet ned til 0", () => {
    // Uden oprunding ville "i" i 11 px på en side med 5.000 tegn stå som 0 % — og kravet (K1) se opfyldt ud.
    assert.equal(andelUnder({ "11.0": 1, "13.0": 4999 }), 1);
});

test("noegletal: mindste skriftstørrelse og andel", () => {
    const n = noegletal(side({ "11.0": 10, "12.5": 90 }));
    assert.equal(n.mindste, 11);
    assert.equal(n.under12, 10);
});

test("brud K5: en tabel, der ruller i sin ramme, er et brud ved 1440 px — siden selv er ikke bredere (K3 ser det ikke)", () => {
    // Runde 17, del E: scenarielisten var 769 px i en ramme på 750 px ved 1440 px; dokumentets bredde var 1440.
    const m = side({ "13.0": 1 }, { tabellerDerRuller: 1, overloeb: 0 });
    assert.deepEqual(brud({ "scenarier@1440": m }), ["scenarier@1440: K5 1 tabel ruller vandret i sin ramme"]);
    assert.deepEqual(brud({ "scenarier@1440": side({ "13.0": 1 }, { tabellerDerRuller: 2 }) }), ["scenarier@1440: K5 2 tabeller ruller vandret i sin ramme"]);
    assert.deepEqual(brud({ "scenarier@390": m }), []);                       // telefonens tabeller måles af layout.mjs R7
    assert.deepEqual(brud({ "scenarier@1440": side({ "13.0": 1 }, { tabellerDerRuller: 0 }) }), []);
});

test("brud K6: et klikmål under 24 px er et brud ved alle bredder", () => {
    // Runde 17, del E: scenariesiden havde 31 og kørselslisten 17 (målt efter del D).
    const m = side({ "13.0": 1 }, { under24: 2, under24eks: ["button.fjv-a-kl-sort 36x16 «Rolle ↕»", "a.fjv-lnk 14x19 «Se»"] });
    assert.deepEqual(brud({ "analyser@1440": m }), ["analyser@1440: K6 2 klikmål under 24 px, fx button.fjv-a-kl-sort 36x16 «Rolle ↕» | a.fjv-lnk 14x19 «Se»"]);
    assert.deepEqual(brud({ "analyser@390": side({ "13.0": 1 }, { under24: 1, under24eks: ["a 23x24 «FCR»"] }) }), ["analyser@390: K6 1 klikmål under 24 px, fx a 23x24 «FCR»"]);
    assert.deepEqual(brud({ "analyser@1440": side({ "13.0": 1 }) }), []);
});

test("brud K4: en kontrol under 40 px er et brud på touch (390 px), ikke ved 1440 px", () => {
    // Runde 17, review: tælleren målte segmentets RAMME (40 px) og ikke dets knapper (34 px), så kravet så opfyldt ud.
    const m = side({ "13.0": 1 }, { kontrollerUnder40: 2, kontrollerUnder40eks: ["button 96x34 «Kronologisk»"] });
    assert.deepEqual(brud({ "liste@390": m }), ["liste@390: K4 2 kontroller under 40 px på touch, fx button 96x34 «Kronologisk»"]);
    assert.deepEqual(brud({ "liste@1440": m }), []);
    assert.deepEqual(brud({ "liste@390": side({ "13.0": 1 }, { kontrollerUnder40: 0 }) }), []);
});

test("sammenlign: kun ændrede nøgletal, og sider der mangler i den ene fil", () => {
    const foer = { "vaerk@1440": side({ "11.5": 68, "13.0": 32 }), "kun-foer@1440": side({ "13.0": 1 }) };
    const efter = { "vaerk@1440": side({ "12.0": 68, "13.0": 32 }, { hojde: 1100 }) };
    assert.deepEqual(sammenlign(foer, efter), [
        ["vaerk@1440", "hoejde", 1000, 1100],
        ["vaerk@1440", "under12", 68, 0],
        ["vaerk@1440", "mindste", 11.5, 12],
        ["kun-foer@1440", "side", "målt", "–"],
    ]);
});

test("sammenlign: et nøgletal, den gamle målefil ikke har, tæller ikke som ændring", () => {
    const gammel = side({ "13.0": 1 }); delete gammel.brudteCeller; delete gammel.overloeb;
    assert.deepEqual(sammenlign({ a: gammel }, { a: side({ "13.0": 1 }) }), []);
});

test("brud: de tre krav", () => {
    assert.deepEqual(brud({ ok: side({ "12.0": 5 }) }), []);
    const b = brud({
        lille: side({ "11.0": 3, "13.0": 97 }, { smaaEks: ["span.fjv-maerke «Færdig»"] }),
        celle: side({ "13.0": 1 }, { brudteCeller: 2, brudteEks: ["«0,109 %» 2 linjer"] }),
        bred: side({ "13.0": 1 }, { overloeb: 40 }),
    });
    assert.equal(b.length, 3);
    // Nøglen er størrelsen med én decimal, som målingen skriver den ("11.0").
    assert.match(b[0], /^lille: K1 .*11\.0 px: 3 tegn.*Færdig/);
    assert.match(b[1], /^celle: K2 2 korte celler/);
    assert.match(b[2], /^bred: K3 vandret rul \(40 px/);
});
