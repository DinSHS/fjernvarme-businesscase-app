// Målbart layout-tjek (husets regel: "ingen svævende kasser" er en måling, ikke et øjemål):
//   npx vite build --config vite.skaerm.config.ts && node skaermbilleder/layout.mjs [rute …]   (rute fx konfiguration/andeby)
// Uden ruter: med FJV_URL alle sider fra lokal-ruter.mjs; ellers områdernes forsider (RUTER nedenfor). Bredder: 1440 og 500 px
// (headless Chrome kan ikke være smallere end 500 — målt). Exit 1 ved brud. Regler:
//   R1 ingen vandret scroll på siden (document.scrollWidth <= innerWidth); i skallens navigation intet afskåret punkt og
//      mindst 4 px mellem to punkters tekst på samme linje (del I). Negativ kontrol: FJV_INJICER med stilarket
//      ".fjv-skinne nav a{max-width:60px;overflow:hidden}" -> brud ved alle bredder.
//   R2 kort i samme gitter-række har samme top og samme højde (±1 px). Undtagelse (runde 17, trin 6; leads afgørelse):
//      et gitter mærket data-hoejde="egen" (<Gitter hoejde="egen">) kræver kun samme top — kortene må have egen højde.
//      Undtagelsen står i markup, så et utilsigtet ulige par uden mærket stadig er et brud. Negative kontroller:
//        ulige uden mærke   FJV_INJICER='document.head.append(Object.assign(document.createElement("style"),{textContent:".fjv-gitter{align-items:start!important}"}))'
//                           -> brud på de umærkede gitre, ikke på de mærkede
//        mærket fjernet     samme stilark OG  document.querySelectorAll("[data-hoejde]").forEach((e)=>e.removeAttribute("data-hoejde"))
//                           -> brud også på dem, der før var undtaget
//   R3 intet kort går ud over viewportens højre kant
//   R4 ingen tom side: mindst ét kort eller én tilstandstekst i <main>
//   R5 ingen ubehandlet fejl: intet fejlkort fra områdets fejlgrænse ("Siden kunne ikke vises")
//   R6 fra 900 px skjuler ingen navigationslinje i <main> et punkt (en <nav>, der ruller vandret, må ikke rulle der).
//      Målt i runde 17, del C: skinnen tog 208 px, og værkets 12 faner (1196 px) fik 1184 ved 1440 px — sidste fane var
//      afskåret; ved 1280 px manglede 102 px og ved 1366 px 16 px. Del D (leads afgørelse 7): fanelinjen ombrydes fra
//      900 px og ruller kun på telefon, så reglen gælder nu fra 900 px (kør den ved 1280 og 1366).
//   R7 en tabel ruller ikke vandret i sin RAMME (.fjv-tabelrul: scrollWidth <= clientWidth). R1 ser det ikke: dokumentet
//      er ikke bredere, det er rammen, der ruller. Runde 17, del E (Codex P2.2): i scenarielistens stablede række på
//      telefon var rammen 324 px og indholdet 1.261 px — dommen i kolonnen Reference stod på én linje.
//      Under 640 px gælder reglen de stablede tabeller (<Tabel stablet>: ét kort pr. række må aldrig rulle).
//      Fra 1280 px gælder den ALLE tabeller (leads afgørelse B2: ingen tabel ruller i sin ramme ved 1280–1440 px på
//      demo-installationen). Mod værst tænkelige data må de rulle, med rulletegn: sæt FJV_RUL_OK=1, så måles kun de
//      stablede. Mellem 640 og 1279 px må en bred tabel rulle (tablet).
//      Negativ kontrol: FJV_INJICER='document.head.append(Object.assign(document.createElement("style"),{textContent:".fjv-maerke{white-space:nowrap!important}"}))'
//      mod en liste med en lang dom -> brud.
//   R8 (runde 17, del G) på spørgsmålssiden uden et valgt spørgsmål (#/scenarier/nyt/<værk>): et klik på et spørgsmål
//      (»Hvad er tanken værd?«, ellers det første, der kan vælges) må højst flytte spørgsmålet 24 px i vinduet, og den
//      første primærknap efter spørgsmålet i dokumentet skal stå højst ét vindue (innerHeight) under det. Fra 1440 px skal
//      hele spørgsmålslisten desuden stå i det første vindue (bund <= innerHeight), før noget er valgt (leads afgørelse G1).
//      Målt på 0c36cad (UX-gennemgangen): ved 1440 px flyttede spørgsmålet sig 880 px; ved 390 px stod »Bekræft og kør«
//      2.581 px under det; R8 mod 0c36cad's byg gav 880 px (1440), 959 px (1280) og knappen 2.180 px under (390).
//      Negative kontroller mod den nye side (del G, trin 5; målt mod demo):
//        forslaget foran spørgsmålet  FJV_INJICER='document.head.append(Object.assign(document.createElement("style"),{textContent:".fs-forslag-plads{order:-1!important;grid-column:1!important;grid-row:auto!important}"}))'
//                                     -> 390 px: spørgsmålet flyttede sig 1.467 px
//        pladsen uden contain: size   samme, med textContent ".fs-forslag-plads{contain:none!important}"
//                                     -> 1440 px: 48 px (forslaget strækker spørgsmålenes rækker)
// Negativ kontrol: FJV_INJICER='<js>' node skaermbilleder/layout.mjs konfiguration/andeby — skal give brud. Indsæt et stilark
// (ikke en stil på ét element, som React kan tegne om), fx:
//   FJV_INJICER='document.head.append(Object.assign(document.createElement("style"),{textContent:"[data-layout=kort]{min-width:1900px}"}))'
//
// Uden harness (runde 17): FJV_URL=<adresse> måler en KØRENDE app, fx den lokale udgave med `--demo`:
//   FJV_URL=http://127.0.0.1:8000 node skaermbilleder/layout.mjs [rute …]
// Så kræves hverken .byg eller harness/fixtures.json. FJV_BREDDER=1440,390 vælger andre bredder; under 500 px
// emuleres en telefon (se BREDDER nedenfor).
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { alle as alleRuter, data as ruteData } from "./lokal-ruter.mjs";

const her = fileURLToPath(new URL(".", import.meta.url));
// FJV_BYG=<mappe>: samme mappe som `FJV_BYG=<mappe> npx vite build --config vite.skaerm.config.ts`.
const byg = process.env.FJV_BYG ? resolve(process.env.FJV_BYG) : join(her, ".byg");
// Med FJV_URL måles en kørende app: harness-bygget er ikke nødvendigt. Før runde 17 stoppede scriptet her alligevel
// ("Byg først"), så R1–R5 ikke kunne køres uden et databaseudtræk.
const KOERENDE = process.env.FJV_URL ? process.env.FJV_URL.replace(/\/+$/, "") : null;
if (!KOERENDE && !existsSync(join(byg, "index.html"))) { console.error("Byg først: npx vite build --config vite.skaerm.config.ts — eller mål en kørende app med FJV_URL=<adresse>"); process.exit(2); }
const CHROME = process.env.FJV_CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const TYPER = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };

// Ruter gives UDEN "#/" (`konfiguration/andeby`): Git Bash omskriver et argument der starter med "/" til en
// Windows-sti ("#/x" blev til "#C:/Program Files/Git/x" — målt). "#/" og "/" foran fjernes og sættes på igen.
// `@fil` læser ruter fra en fil (én pr. linje, # = kommentar), fx `@skaermbilleder/ruter.txt`.
const rå = process.argv.slice(2).flatMap((a) => a.startsWith("@")
    ? readFileSync(a.slice(1), "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    : [a]);
const argRuter = rå.map((r) => "#/" + r.replace(/^#?\/?/, "").replace(/^.*\/Git\//, ""));
// Uden ruter mod en kørende app (FJV_URL): ALLE sider, som lokal-ruter.mjs kender dem (de samme, som skærmbillederne tages
// af). Runde 17, del F (Codex P2.2): en håndskrevet liste på 34 ruter manglede #/dokumentation/om, hvor en tabel rullede ved
// 1280–1440 px, og R7 så det derfor ikke. Med harness-bygget (uden FJV_URL) er det som før områdernes forsider.
const RUTER = argRuter.length ? argRuter : KOERENDE
    ? alleRuter(await ruteData(KOERENDE)).filter(Boolean).map(([, h]) => h)
    : ["#/dokumentation", "#/information", "#/konfiguration", "#/konfiguration/andeby", "#/analyser", "#/scenarier"];
// Headless Chrome kan ikke få et VINDUE smallere end 500 px, men den emulerede skærm kan (Emulation.
// setDeviceMetricsOverride med mobile: true — målt 2026-11-24: innerWidth = 390). Under 500 px emuleres derfor en telefon.
const BREDDER = process.env.FJV_BREDDER ? process.env.FJV_BREDDER.split(",").map(Number).filter((b) => b >= 240) : [1440, 500];

const server = createServer((req, res) => {
    const sti = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const fil = join(byg, sti === "/" ? "index.html" : sti);
    if (!fil.startsWith(byg) || !existsSync(fil)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPER[extname(fil)] ?? "application/octet-stream" });
    res.end(readFileSync(fil));
});
// FJV_URL=<adresse>: mål en KØRENDE app i stedet for harness-bygget (fx community-serveren med dist-rest: rest-udgaven
// med rigtige data). Uden den serveres FJV_BYG/.byg lokalt som før.
if (!KOERENDE) await new Promise((r) => server.listen(0, "127.0.0.1", r));
const grund = KOERENDE ?? `http://127.0.0.1:${server.address().port}`;

const dport = 9500 + Math.floor(Math.random() * 400);
const profil = mkdtempSync(join(tmpdir(), "fjv-layout-"));
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    `--remote-debugging-port=${dport}`, `--user-data-dir=${profil}`, "about:blank"], { stdio: "ignore" });
const sov = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 100 && !wsUrl; i++) {
    try { wsUrl = (await (await fetch(`http://127.0.0.1:${dport}/json/version`)).json()).webSocketDebuggerUrl; } catch { await sov(200); }
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const venter = new Map();
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && venter.has(m.id)) { venter.get(m.id)(m); venter.delete(m.id); } });
const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; venter.set(i, r); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });

// W er den EMULEREDE bredde, ikke window.innerWidth: på en emuleret telefon zoomer Chrome ud, når indholdet er bredere end
// skærmen, og innerWidth vokser med (målt 2026-11-24: et kort på 900 px ved 390 px gav innerWidth = 916 og intet brud).
const TJEK = (W) => `(() => {
  const brud = [];
  const detalje = [];
  const W = ${W};
  if (document.documentElement.scrollWidth > W + 1) brud.push("R1 vandret scroll: scrollWidth " + document.documentElement.scrollWidth + " > " + W);
  // R1 i skallens navigation (runde 17, del I, leads afgørelse I1): et punkt må ikke være afskåret (scrollWidth > clientWidth),
  // og teksten i to punkter på samme linje må ikke røre hinanden (mindst 4 px). Dokumentets bredde ser ingen af delene: ved
  // 320 px stod "Konfiguratio" og "InformationDokumentation" (efter15/320_lys_intet.png), mens scrollWidth var 320.
  const punkter = [...document.querySelectorAll(".fjv-skinne nav a")].filter((a) => a.getBoundingClientRect().height > 0).map((a) => {
    const rg = document.createRange(); rg.selectNodeContents(a);
    const t = [...rg.getClientRects()].filter((r) => r.width > 0);
    const ar = a.getBoundingClientRect();
    return { a, navn: a.textContent.trim(), ar, venstre: Math.min(...t.map((r) => r.left)), hoejre: Math.max(...t.map((r) => r.right)), top: Math.min(...t.map((r) => r.top)), bund: Math.max(...t.map((r) => r.bottom)) };
  });
  for (const p of punkter) {
    if (p.a.scrollWidth > p.a.clientWidth + 1 || p.hoejre > p.ar.right + 1 || p.venstre < p.ar.left - 1)
      brud.push("R1 navigationspunkt afskåret (" + p.a.scrollWidth + " > " + p.a.clientWidth + "): " + p.navn);
  }
  for (let i = 0; i < punkter.length; i++) for (let j = i + 1; j < punkter.length; j++) {
    const [p, q] = [punkter[i], punkter[j]];
    if (Math.min(p.bund, q.bund) - Math.max(p.top, q.top) <= 0) continue; // ikke på samme linje
    const mellem = Math.max(q.venstre - p.hoejre, p.venstre - q.hoejre);
    if (mellem < 4) brud.push("R1 navigationspunkter uden mellemrum (" + Math.round(mellem) + " px): " + p.navn + " | " + q.navn);
  }
  for (const g of document.querySelectorAll(".fjv-gitter")) {
    const kort = [...g.children].filter((c) => c.getBoundingClientRect().height > 0);
    const rækker = new Map();
    for (const k of kort) { const r = k.getBoundingClientRect(); const top = Math.round(r.top); (rækker.get(top) ?? rækker.set(top, []).get(top)).push(r); }
    // Kort hvis top ligger inden for 1 px af hinanden er samme række; højder skal være ens.
    const toppe = [...rækker.keys()].sort((a, b) => a - b);
    for (let i = 1; i < toppe.length; i++) if (toppe[i] - toppe[i - 1] <= 1) brud.push("R2 to kort med top " + toppe[i - 1] + " og " + toppe[i]);
    const egen = g.getAttribute("data-hoejde") === "egen";
    for (const [top, rs] of rækker) {
      const h = rs.map((r) => Math.round(r.height));
      detalje.push("række top=" + top + " højder=" + h.join("/") + (egen ? " (egen højde)" : ""));
      if (!egen && Math.max(...h) - Math.min(...h) > 1) brud.push("R2 ulige højder i række top=" + top + ": " + h.join("/"));
    }
  }
  for (const k of document.querySelectorAll('[data-layout="kort"]')) {
    const r = k.getBoundingClientRect();
    if (r.right > W + 1) brud.push("R3 kort ud over kanten (" + Math.round(r.right) + " > " + W + "): " + (k.querySelector("h2")?.textContent ?? "").slice(0, 60));
  }
  if (W >= 900) for (const n of document.querySelectorAll("main nav")) {
    if (/auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 1)
      brud.push("R6 navigationslinje skjuler punkter (" + n.scrollWidth + " > " + n.clientWidth + "): " + (n.getAttribute("aria-label") ?? n.className).slice(0, 60));
  }
  for (const t of document.querySelectorAll("main .fjv-tabelrul")) {
    if (t.scrollWidth <= t.clientWidth + 1) continue;
    const stablet = !!t.querySelector('table[data-stablet="true"]');
    if ((W < 640 && stablet) || (W >= 1280 && !${process.env.FJV_RUL_OK === "1"}))
      brud.push("R7 tabel ruller i sin ramme (" + t.scrollWidth + " > " + t.clientWidth + (stablet ? ", stablet" : "") + "): " + [...t.querySelectorAll("th")].map((h) => h.textContent.trim()).join(" · ").slice(0, 70));
  }
  const main = document.querySelector("main");
  if (!main || !main.querySelector('[data-layout="kort"], .fjv-tilstand, [data-layout="side"]')) brud.push("R4 tom side");
  for (const k of document.querySelectorAll('[role="alert"] h2')) if (/Siden kunne ikke vises/.test(k.textContent)) brud.push("R5 fejlgrænse: " + (k.closest("[role=alert]").querySelector("pre")?.textContent ?? "").slice(0, 160));
  return { brud, detalje, kort: document.querySelectorAll('[data-layout="kort"]').length, hoejde: document.documentElement.scrollHeight };
})()`;

// R8: spørgsmålssiden uden et valgt spørgsmål. Spørgsmålene findes som radioer (del G) eller som de trykknapper, siden havde
// før (aria-pressed), så reglen kan måle begge og fejle på den gamle side af den rigtige grund.
const R8_RUTE = /^#\/scenarier\/nyt\/[^/]+$/;
const R8_FIND = `(() => {
  const alle = [...document.querySelectorAll('main [role="radio"], main button[aria-pressed]')].filter((e) => !e.disabled && e.getAttribute("aria-disabled") !== "true");
  return alle.find((e) => /Hvad er tanken værd\\?/.test(e.textContent)) ?? alle[0] ?? null;
})()`;
// Del H (Codex P3.5; H7): også et spørgsmål i en fold — på en frisk side åbnes folden "Balancemarked …" (ellers den første
// lukkede), og indtægtsmetoden (ellers foldens første spørgsmål) vælges. Før valgte R8 kun tanken og dækkede ingen af
// forslagene bag folderne.
const R8_FOLD_AABN = `(() => {
  const f = [...document.querySelectorAll('main .fs-spm-gruppe[data-fold="gruppe"] > .fs-spm-fold[aria-expanded="false"]')];
  const b = f.find((x) => /Balancemarked/.test(x.textContent)) ?? f[0];
  if (!b) return false; b.click(); return true;
})()`;
const R8_FOLD_FIND = `(() => {
  const g = [...document.querySelectorAll('main .fs-spm-gruppe[data-fold="gruppe"]')].filter((x) => x.querySelector('.fs-spm-fold[aria-expanded="true"]'));
  const alle = g.flatMap((x) => [...x.querySelectorAll('[role="radio"]')]);
  return alle.find((e) => /indtægtsmetoden/.test(e.textContent)) ?? alle[0] ?? null;
})()`;
async function r8(sessionId, W, find = R8_FIND, navn = "") {
    const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)).result?.result?.value;
    // Spørgsmålet midt i vinduet før klikket: en bruger klikker på det, hun ser. Uden det "flyttede" et spørgsmål under
    // vinduets kant sig, fordi fokus på forslagets overskrift rullede siden (målt i del H: -1.349 px ved 390 px).
    await ev(`(() => { const q = ${find}; q?.scrollIntoView({ block: "center" }); return !!q; })()`);
    await sov(300);
    const foer = await ev(`(() => { const q = ${find}; if (!q) return null;
      const liste = q.closest('[role="radiogroup"]') ?? q.closest(".fs-valg");
      return { top: q.getBoundingClientRect().top, tekst: q.textContent.trim().slice(0, 40), listeBund: liste ? liste.getBoundingClientRect().bottom + scrollY : null, H: innerHeight }; })()`);
    if (!foer) return navn ? [] : ["R8 intet spørgsmål at vælge"];
    const brud = [];
    if (!navn && W >= 1440 && foer.listeBund != null && foer.listeBund > foer.H + 1) brud.push(`R8 spørgsmålslisten går ud over det første vindue (bund ${Math.round(foer.listeBund)} > ${foer.H})`);
    await ev(`(${find}).click()`);
    await sov(600);
    const efter = await ev(`(() => { const q = ${find}; const top = q.getBoundingClientRect().top;
      const knap = [...document.querySelectorAll("main .fjv-knap:not([data-variant])")].find((k) => k.getBoundingClientRect().height > 0 && (q.compareDocumentPosition(k) & Node.DOCUMENT_POSITION_FOLLOWING));
      return { top, knap: knap ? { top: knap.getBoundingClientRect().top, tekst: knap.textContent.trim().slice(0, 40) } : null }; })()`);
    const flyt = Math.round(efter.top - foer.top);
    if (Math.abs(flyt) > 24) brud.push(`R8${navn} spørgsmålet flyttede sig ${flyt} px ved klik (${Math.round(foer.top)} -> ${Math.round(efter.top)}): ${foer.tekst}`);
    if (!efter.knap) brud.push(`R8${navn} ingen primærknap efter det valgte spørgsmål`);
    else if (efter.knap.top - efter.top > foer.H) brud.push(`R8${navn} primærknappen »${efter.knap.tekst}« står ${Math.round(efter.knap.top - efter.top)} px under spørgsmålet (> ${foer.H}): ${foer.tekst}`);
    return brud;
}

/** R8 på et spørgsmål i en fold: siden hentes igen (intet valgt), folden åbnes, og spørgsmålet vælges. */
async function r8Fold(sessionId, W, url) {
    const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true }, sessionId)).result?.result?.value;
    await send("Page.navigate", { url }, sessionId);
    for (let t0 = Date.now(); Date.now() - t0 < 10_000;) { if (await ev('!!document.querySelector(' + JSON.stringify('main [role="radiogroup"]') + ')')) break; await sov(250); }
    await sov(800);
    if (!(await ev(R8_FOLD_AABN))) return [];
    await sov(400);
    return r8(sessionId, W, R8_FOLD_FIND, " (fold)");
}

let fejl = 0;
for (const rute of RUTER) {
    for (const b of BREDDER) {
        const { result: { targetId } } = await send("Target.createTarget", { url: "about:blank" });
        const { result: { sessionId } } = await send("Target.attachToTarget", { targetId, flatten: true });
        // Vinduets højde: en telefon er ikke 1000 px høj (del H, Codex P3.5: 320 × 568 CSS-px). R8 måler afstanden mod den.
        await send("Emulation.setDeviceMetricsOverride", { width: b, height: b <= 360 ? 568 : b < 500 ? 844 : 1000, deviceScaleFactor: 1, mobile: b < 500 }, sessionId);
        if (b < 500) await send("Emulation.setTouchEmulationEnabled", { enabled: true }, sessionId);
        await send("Page.enable", {}, sessionId);
        // FJV_MODUS=moerk måler det mørke udseende (del I, I1: "hverken lyst eller mørkt").
        await send("Page.navigate", { url: `${grund}/${process.env.FJV_MODUS ? `?modus=${process.env.FJV_MODUS}` : ""}${rute}` }, sessionId);
        // Vent til <main> har indhold (højst 10 s), ikke en fast tid: under fuld last (156 sider) nåede en side
        // ikke at blive tegnet på 2,5 s og gav et falsk R4 (målt 10:26). En reelt tom side fejler stadig efter 10 s.
        const KLAR = `!!document.querySelector('main [data-layout="kort"], main .fjv-tilstand, main [data-layout="side"]')`;
        for (let t0 = Date.now(); Date.now() - t0 < 10_000;) {
            if ((await send("Runtime.evaluate", { expression: KLAR, returnByValue: true }, sessionId)).result?.result?.value) break;
            await sov(250);
        }
        await sov(800); // indlæsning efter første kort (data, grafer) må falde på plads før målingen
        // Negativ kontrol: FJV_INJICER=<js> køres lige før tjekket (fx et bevidst brud, som tjekket SKAL finde).
        // Efter injektionen ventes 400 ms: headless Chrome regner ikke altid layoutet om i samme øjeblik i en fane uden fokus
        // (målt 2026-11-24: 3 af 8 gange stod scrollWidth uændret lige efter et indsat stilark, og rigtigt 1,5 s senere).
        if (process.env.FJV_INJICER) { await send("Runtime.evaluate", { expression: process.env.FJV_INJICER }, sessionId); await sov(400); }
        const r = await send("Runtime.evaluate", { expression: TJEK(b), returnByValue: true }, sessionId);
        const v = r.result?.result?.value ?? { brud: ["tjekket kunne ikke køre: " + JSON.stringify(r.result?.exceptionDetails ?? r).slice(0, 200)] };
        if (R8_RUTE.test(rute)) v.brud.push(...await r8(sessionId, b), ...await r8Fold(sessionId, b, `${grund}/${rute}`));
        fejl += v.brud.length;
        console.log(`${v.brud.length ? "BRUD" : "ok  "} ${b}px ${rute}  (${v.kort ?? 0} kort, ${v.hoejde ?? 0} px)`);
        for (const x of v.brud) console.log(`       ${x}`);
        if (process.env.FJV_DETALJE) for (const x of v.detalje ?? []) console.log(`       · ${x}`);
        await send("Target.closeTarget", { targetId });
    }
}
ws.close(); chrome.kill(); if (!KOERENDE) server.close();
try { rmSync(profil, { recursive: true, force: true }); } catch { /* Chrome kan stadig holde filer */ }
console.log(fejl ? `${fejl} brud` : "0 brud");
process.exit(fejl ? 1 : 0);
