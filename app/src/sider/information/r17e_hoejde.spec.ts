// Runde 17, del E (leads afgørelse B5): Information får egen højde på de to rækker med mest tom flade.
//
// Målt efter B2 (C:\fjv17\vaerktoej\maal_r2.mjs ved 1440 px, demo): Data og datadækning 792 px tom flade (emnets tekst
// 1.022 px ved siden af »Versioner i kørslerne« på 230 px) og Fabric og kapacitet 453 px (641 ved siden af »Køen lige
// nu« på 188). Referencetallenes række med Spor B (1.665 px efter del D) findes ikke længere: B2 gav teksten hele bredden.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const kilde = readFileSync(resolve(__dirname, "DriftSide.tsx"), "utf8");

describe("Information: de to rækker med mest tom flade har egen højde", () => {
    it("Data og datadækning og Fabric og kapacitet: emnets tekst og kortet ved siden af står i et gitter med egen højde", () => {
        const raekker = [...kilde.matchAll(/<Gitter form="6-6"([^>]*)>\s*<EmneTekstKort/g)].map((m) => m[1].trim());
        expect(raekker).toEqual(['hoejde="egen"', 'hoejde="egen"']);
    });
});
