// Skærmbilleder af alle sidetyper i en KØRENDE app (ingen harness): lyst og mørkt, 1440 px og 390 px med touch, hele siden.
//   FJV_URL=http://127.0.0.1:8000 node skaermbilleder/tag_lokal.mjs <udmappe> [filter-regex] [--vaerk <kode>]
//   FJV_TOM=http://127.0.0.1:8001  (valgfri) en tom installation: dens tom-tilstande fotograferes også
//   FJV_BREDDER=1440,1280,390      (valgfri) andre bredder end 1440 og 390; under 500 px emuleres en telefon med touch
// Ruterne findes gennem serverens API (lokal-ruter.mjs). Skriver <udmappe>/maal.json: pr. billede sidens højde, vandret
// overløb, elementer ud over kanten, skeletter der blev stående, og konsolfejl. Exit 1 ved vandret overløb.
import { writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { start, side } from "./cdp.mjs";
import { alle, data, TOMME } from "./lokal-ruter.mjs";

const arg = process.argv.slice(2);
const iVaerk = arg.indexOf("--vaerk");
const vaerk = iVaerk < 0 ? "andeby" : arg[iVaerk + 1];
const frie = arg.filter((a, i) => !a.startsWith("--") && (iVaerk < 0 || i !== iVaerk + 1));
const GRUND = (process.env.FJV_URL ?? "").replace(/\/+$/, "");
if (!frie[0] || !GRUND) { console.error("Brug: FJV_URL=<adresse> node skaermbilleder/tag_lokal.mjs <udmappe> [filter-regex] [--vaerk <kode>]"); process.exit(2); }
const ud = resolve(frie[0]);
const filter = frie[1] ? new RegExp(frie[1]) : null;
const TOM = process.env.FJV_TOM?.replace(/\/+$/, "");
// FJV_TEMA=<id>: fotografér et andet tema end Nordisk (standard, så billeder fra før runde 17, del C kan gentages).
const TEMA = process.env.FJV_TEMA ?? "nordisk";
mkdirSync(ud, { recursive: true });

const RUTER = [...alle(await data(GRUND), vaerk).map((r) => [...r, GRUND]), ...(TOM ? TOMME.map((r) => [...r, TOM]) : [])]
    .filter(([n]) => !filter || filter.test(n));

// iw er den EMULEREDE bredde: på en emuleret telefon vokser window.innerWidth med indholdet (se layout.mjs).
const MAAL = (BREDDE) => `JSON.stringify({ h: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, iw: ${BREDDE},
    kort: document.querySelectorAll('[data-layout="kort"]').length, skelet: document.querySelectorAll('main .fjv-skelet').length,
    brede: [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > ${BREDDE} + 1 && !e.closest('.fjv-tabelrul, .kf-tabelramme, .kf-faner, .fjv-nav, svg, .kf-pre, pre')).slice(0, 5).map((e) => e.tagName + '.' + e.className.toString().slice(0, 40)) })`;

const maal = [];
let overloeb = 0;
const b = await start();
try {
    // Runde 17, del D: bredderne kan vælges (slutbillederne tages også ved 1280 px, den bredde skinnen kostede fanelinjen plads ved).
    const BREDDER = (process.env.FJV_BREDDER ? process.env.FJV_BREDDER.split(",").map(Number).filter((x) => x >= 240) : [1440, 390]).map((x) => [x, x < 500 ? 844 : 1000, x < 500]);
    for (const [bredde, hoejde, mobil] of BREDDER) {
        const s = await side(b, { bredde, hoejde, mobil });
        for (const modus of ["lys", "moerk"]) {
            for (const [navn, hash, grund] of RUTER) {
                // Frisk indlæsning pr. rute, så et billede aldrig bærer tilstand fra den forrige side.
                await s.gå(`${grund}/?tema=${TEMA}&modus=${modus}${hash}`);
                await s.færdig();
                await s.billede(join(ud, `${navn}-${bredde}-${modus}.png`));
                const m = JSON.parse(await s.js(MAAL(bredde)));
                if (m.sw > m.iw + 1) overloeb++;
                maal.push({ navn, bredde, modus, ...m, konsol: s.konsol.splice(0) });
                console.log(`${navn}-${bredde}-${modus}  h=${m.h}${m.sw > m.iw + 1 ? "  OVERLØB " + (m.sw - m.iw) : ""}${m.brede.length ? "  bred: " + m.brede.join(" | ") : ""}${m.skelet ? "  SKELET" : ""}`);
            }
        }
    }
} finally { await b.luk(); }
writeFileSync(join(ud, "maal.json"), JSON.stringify(maal, null, 1));
console.log(`${maal.length} billeder i ${ud}; ${overloeb} med vandret overløb`);
process.exit(overloeb ? 1 : 0);
