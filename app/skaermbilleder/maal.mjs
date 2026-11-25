// DOM-mål af en KØRENDE app (ingen harness): skriftstørrelser som andel af den synlige tekst, klikmål under 24 px
// (WCAG 2.5.8) og under 44 px, længste læselinje, korte tal-, dato- og kodeceller over flere linjer, vandret rul.
//   FJV_URL=http://127.0.0.1:8000 node skaermbilleder/maal.mjs <ud.json> [--mod <før.json>] [--krav] [--vaerk <kode>]
// Serveren startes først (`python -m fjernvarme_app --demo --data <kort mappe>`, se community/README.md); ruterne findes
// gennem dens API (lokal-ruter.mjs). Måles ved 1440 px og ved 390 px med touch (telefon), temaet Nordisk (eller FJV_TEMA=<id>), lyst.
//   --mod <før.json>  skriv hvert nøgletal, der har ændret sig siden en tidligere måling
//   --krav            exit 1, hvis en side bryder K1–K6 (maal-regn.mjs): tekst under 12 px, brudt talcelle, vandret rul, kontrol under
//                     40 px på touch, tabel der ruller i sin ramme ved 1440 px, klikmål under 24 px
// Negativ kontrol: FJV_INJICER='<js>' køres på hver side lige før målingen (et bevidst brud, som --krav SKAL finde), fx
//   FJV_INJICER='document.querySelector("main h1").style.fontSize="11px"'
import { readFileSync, writeFileSync } from "node:fs";
import { start, side } from "./cdp.mjs";
import { data, maalte } from "./lokal-ruter.mjs";
import { brud, noegletal, sammenlign } from "./maal-regn.mjs";

const arg = process.argv.slice(2);
const valg = (navn) => { const i = arg.indexOf(navn); return i < 0 ? undefined : arg[i + 1]; };
const ud = arg.find((a, i) => !a.startsWith("--") && !["--mod", "--vaerk"].includes(arg[i - 1]));
const GRUND = (process.env.FJV_URL ?? "").replace(/\/+$/, "");
if (!ud || !GRUND) { console.error("Brug: FJV_URL=<adresse> node skaermbilleder/maal.mjs <ud.json> [--mod <før.json>] [--krav] [--vaerk <kode>]"); process.exit(2); }
// FJV_TEMA=<id>: mål i et andet tema end Nordisk (standard, så tal fra før runde 17, del C kan gentages).
const TEMA = process.env.FJV_TEMA ?? "nordisk";
const RUTER = maalte(await data(GRUND), valg("--vaerk") ?? "andeby");

// Køres i siden. Grafer (svg) måles for sig: deres tekst skaleres med grafen og følger IBCS-tokens, ikke layoutets skala.
// BREDDE er den emulerede bredde: på en emuleret telefon vokser window.innerWidth med indholdet (Chrome zoomer ud), så
// vandret rul måles mod den bredde, der blev bedt om (målt 2026-11-24, se layout.mjs).
const MAAL = (BREDDE) => `(() => {
    const synlig = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const navn = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.split(" ")[0] : "");
    const main = document.querySelector("main");
    const skrift = {}; let tegn = 0; const smaaEks = [];
    const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const t = n.nodeValue.trim(); if (!t) continue; const p = n.parentElement; if (!p || !synlig(p) || p.closest("svg")) continue;
        const px = parseFloat(getComputedStyle(p).fontSize); const k = px.toFixed(1);
        skrift[k] = (skrift[k] || 0) + t.length; tegn += t.length;
        if (px < 12 && smaaEks.length < 8) smaaEks.push(navn(p) + " " + k + " px «" + t.slice(0, 24) + "»");
    }
    const svgskrift = {};
    for (const t of main.querySelectorAll("svg text")) { const k = parseFloat(getComputedStyle(t).fontSize).toFixed(1); svgskrift[k] = (svgskrift[k] || 0) + t.textContent.length; }

    // Klikmål. Undtaget fra mindstemålet:
    //   - et link inde i løbende tekst (WCAG 2.5.8, "inline");
    //   - et felt i en etiket, der selv er et klikmål på mindst g × g px: et klik på etiketten slår feltet til og fra, så
    //     etiketten er målet (appens fortolkning, runde 17, del E, B4 — etiketten måles for sig);
    //   - et visuelt skjult element på højst 1 × 1 px (en filvælger bag en knap): det synlige mål er etiketten.
    const mål = [...main.querySelectorAll("a, button, input, select, textarea, summary, [tabindex='0'], label:has(input)")].filter(synlig);
    const iEtiket = (e, g) => { const l = e.tagName === "INPUT" && e.closest("label"); if (!l) return false; const r = l.getBoundingClientRect(); return r.width >= g && r.height >= g; };
    const små = (g) => mål.map((e) => { const r = e.getBoundingClientRect(); return { e, w: r.width, h: r.height }; })
        .filter((x) => (x.w < g || x.h < g) && !(x.w <= 1 && x.h <= 1) && !iEtiket(x.e, g)
            && !(x.e.tagName === "A" && getComputedStyle(x.e).display === "inline" && x.e.closest("p, li, td, dd, .fjv-fod, .fjv-brod, small, span")))
        .map((x) => navn(x.e) + " " + Math.round(x.w) + "x" + Math.round(x.h) + " «" + (x.e.innerText || x.e.getAttribute("aria-label") || x.e.type || "").trim().slice(0, 24) + "»");
    const u24 = små(24), u44 = små(44);
    // Kontrollernes højde (knapper, felter, ikonknapper og segmentets knapper): hvor mange er lavere end 40 px (kravet på touch)?
    // Runde 17, review: segmentets RAMME (40 px) blev målt i stedet for dets knapper (34 px), og skallens kontroller
    // (uden for <main>) blev ikke målt. Nu måles hvert klikmål for sig, i hele dokumentet.
    const kontrolmaal = [...document.querySelectorAll(".fjv-knap, .fjv-felt, .fjv-ikonknap, .fjv-segment button")].filter(synlig).map((e) => { const r = e.getBoundingClientRect(); return { e, w: Math.round(r.width), h: Math.round(r.height) }; });
    const kontroller = kontrolmaal.map((x) => x.h);
    const kontrollerUnder40eks = kontrolmaal.filter((x) => x.h < 40).slice(0, 6).map((x) => navn(x.e) + " " + x.w + "x" + x.h + " «" + (x.e.innerText || x.e.getAttribute("aria-label") || x.e.type || "").trim().slice(0, 24) + "»");

    // Linjer i et tekststykke: antal forskellige grundlinjer blandt dets tegnkasser.
    const linjer = (range, px) => {
        const toppe = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.top + r.height / 2).sort((a, b) => a - b);
        let n = toppe.length ? 1 : 0; for (let i = 1; i < toppe.length; i++) if (toppe[i] - toppe[i - 1] > px * 0.6) n++;
        return n;
    };
    // En celle, der kun er et tal, en procent, en dato eller en periode (evt. med enhed), skal stå på én linje.
    const TAL = /^(ca\\. )?[\\d\\s.,:%+\\u2212\\u2013\\/-]*\\d[\\d\\s.,:%+\\u2212\\u2013\\/-]*( ?[%a-zA-ZæøåÆØÅ³°.\\/]{1,8}){0,2}$/;
    // … eller en dato med månedsnavn ("2. marts–23. juni 2026"). Samme regel som appens erUdelt (src/lib/format.ts).
    const MD = "(?:jan(?:uar)?|feb(?:ruar)?|mar(?:ts)?|apr(?:il)?|maj|juni?|juli?|aug(?:ust)?|sep(?:tember)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\\\.?";
    const DATO = new RegExp("^(?:[\\\\d.,:]+|" + MD + ")(?:[\\\\s\\u2013-]+(?:[\\\\d.,:]+|" + MD + ")|[\\u2013-](?:[\\\\d.,:]+|" + MD + "))*$", "i");
    const brudteEks = []; let brudteCeller = 0;
    for (const c of main.querySelectorAll("td, th")) {
        if (!synlig(c)) continue;
        const px = parseFloat(getComputedStyle(c).fontSize);
        const t = c.innerText.trim();
        // En celle med egne linjer (tal over enhed, stablet med vilje) er ikke brudt: kun ombrydning af løbende tekst tæller.
        if (t && t.length <= 28 && !/[\\r\\n]/.test(t) && /\\d/.test(t) && (TAL.test(t) || DATO.test(t))) {
            const r = document.createRange(); r.selectNodeContents(c); const n = linjer(r, px);
            if (n > 1) { brudteCeller++; if (brudteEks.length < 8) brudteEks.push("«" + t.replace(/\\s+/g, " ") + "» " + n + " linjer"); }
        }
        // Kode (flag, filnavne): intet ord må deles midt i.
        for (const k of c.querySelectorAll("code")) {
            const tn = [...k.childNodes].find((x) => x.nodeType === 3); if (!tn) continue;
            for (const m of tn.nodeValue.matchAll(/\\S+/g)) {
                const r = document.createRange(); r.setStart(tn, m.index); r.setEnd(tn, m.index + m[0].length);
                const n = linjer(r, parseFloat(getComputedStyle(k).fontSize));
                if (n > 1) { brudteCeller++; if (brudteEks.length < 8) brudteEks.push("kode «" + m[0].slice(0, 28) + "» " + n + " linjer"); break; }
            }
        }
    }

    const afskaaret = [...main.querySelectorAll("*")].filter((e) => synlig(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && ["hidden", "clip"].includes(getComputedStyle(e).overflowX)).slice(0, 8).map((e) => navn(e) + " «" + e.innerText.slice(0, 30) + "»");
    const title = [...main.querySelectorAll("[title]")].filter(synlig).length;
    const rul = [...main.querySelectorAll(".fjv-tabelrul, .kf-tabelramme")].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
    // Læselinjen: INDHOLDETS bredde i tegn (0,5 em pr. tegn) for tekststykker over 200 tegn. Polstring trækkes fra:
    // fodnotens læselinje er sat med luft i højre side, ikke med en smallere boks.
    // Et punkt eller en celle, der er en RAMME om blokke (et kort i en liste), er ikke en læselinje: kun løbende tekst måles.
    const ramme = (e) => [...e.children].some((c) => !["inline", "inline-block", "contents"].includes(getComputedStyle(c).display));
    const linjemaal = [...main.querySelectorAll("p, li, .fjv-fod, td")].filter((e) => synlig(e) && e.innerText.length > 200 && !ramme(e)).map((e) => { const cs = getComputedStyle(e);
        return { e, n: Math.round((e.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / (parseFloat(cs.fontSize) * 0.5)) }; }).sort((a, b) => b.n - a.n);
    const linje = linjemaal.map((x) => x.n);
    const linjeEks = linjemaal.slice(0, 3).map((x) => navn(x.e) + " " + x.n + " «" + x.e.innerText.trim().slice(0, 30) + "»");
    const de = document.documentElement;
    return JSON.stringify({ hojde: de.scrollHeight, overloeb: Math.max(0, de.scrollWidth - ${BREDDE}), tegn, skrift, smaaEks, svgskrift,
        antalMaal: mål.length, under24: u24.length, under24eks: u24.slice(0, 10), under44: u44.length, under44eks: u44.slice(0, 10), kontroller: kontroller.length, kontrollerUnder40: kontroller.filter((h) => h < 40).length, kontrollerUnder40eks,
        brudteCeller, brudteEks, afskaaret, title, tabellerDerRuller: rul, kort: document.querySelectorAll('[data-layout="kort"]').length,
        maksTegnPrLinje: linje.length ? Math.max(...linje) : 0, langeAfsnit: linje.length, linjeEks, skelet: main.querySelectorAll(".fjv-skelet").length,
        tabeller: main.querySelectorAll("table").length });
})()`;

const res = {};
const b = await start();
try {
    for (const [bredde, hoejde, mobil] of [[1440, 1000, false], [390, 844, true]]) {
        const s = await side(b, { bredde, hoejde, mobil });
        for (const [navn, hash] of RUTER) {
            // Frisk indlæsning pr. rute: en side må ikke måles med tilstand fra den forrige (åbne fold, valg i formularer).
            await s.gå(`${GRUND}/?tema=${TEMA}&modus=lys${hash}`);
            const rolig = await s.færdig();
            // 400 ms efter injektionen: Chrome regner ikke altid layoutet om straks i en fane uden fokus (målt, se layout.mjs).
            if (process.env.FJV_INJICER) { await s.js(`(() => { ${process.env.FJV_INJICER}; return 1; })()`); await new Promise((r) => setTimeout(r, 400)); }
            const m = JSON.parse(await s.js(MAAL(bredde)));
            res[`${navn}@${bredde}`] = m;
            const n = noegletal(m);
            console.log(`${(navn + "@" + bredde).padEnd(24)} h=${String(n.hoejde).padStart(5)}  <12px=${String(n.under12).padStart(3)} %  mindste=${n.mindste}  under24=${n.under24}/${n.maal}  under44=${n.under44}  tegn/linje=${n.tegnPrLinje}  brudte celler=${n.brudteCeller}${n.overloeb ? "  OVERLØB " + n.overloeb : ""}${m.skelet ? "  SKELET" : ""}${rolig ? "" : "  IKKE FALDET TIL RO"}${s.konsol.length ? "  KONSOL " + s.konsol.splice(0).join(" | ").slice(0, 200) : ""}`);
        }
    }
} finally { await b.luk(); }
writeFileSync(ud, JSON.stringify(res, null, 1));
console.log(`${Object.keys(res).length} målinger i ${ud}`);

const foer = valg("--mod");
if (foer) {
    const linjer = sammenlign(JSON.parse(readFileSync(foer, "utf8")), res);
    console.log(`\nÆndret siden ${foer}: ${linjer.length} nøgletal`);
    for (const [s, k, a, e] of linjer) console.log(`  ${s.padEnd(24)} ${k.padEnd(13)} ${String(a).padStart(6)} -> ${String(e).padStart(6)}`);
}
if (arg.includes("--krav")) {
    const b = brud(res);
    for (const x of b) console.log("BRUD " + x);
    console.log(b.length ? `${b.length} brud` : "0 brud");
    process.exit(b.length ? 1 : 0);
}
