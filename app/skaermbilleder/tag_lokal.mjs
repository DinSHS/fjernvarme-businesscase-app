// Skærmbilleder af alle sidetyper i en KØRENDE app (ingen harness): lyst og mørkt, 1440 px og 390 px med touch, hele siden.
//   FJV_URL=http://127.0.0.1:8000 node skaermbilleder/tag_lokal.mjs <udmappe> [filter-regex] [--vaerk <kode>]
//   FJV_TOM=http://127.0.0.1:8001  (valgfri) en tom installation: dens tom-tilstande fotograferes også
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
    for (const [bredde, hoejde, mobil] of [[1440, 1000, false], [390, 844, true]]) {
        const s = await side(b, { bredde, hoejde, mobil });
        for (const modus of ["lys", "moerk"]) {
            for (const [navn, hash, grund] of RUTER) {
                // Frisk indlæsning pr. rute, så et billede aldrig bærer tilstand fra den forrige side.
                await s.gå(`${grund}/?tema=nordisk&modus=${modus}${hash}`);
                await s.ventPå(`document.querySelector('main [data-layout="kort"], main .fjv-tilstand, main [data-layout="side"]')`, 15000);
                await s.ventPå(`!document.querySelector('main .fjv-skelet')`, 12000);
                await s.ro(300, 5000);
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
