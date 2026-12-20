#!/usr/bin/env node
// verify: the page's behaviour, checked in Chromium across phone, tablet and desktop layouts.
//   node tools/verify.mjs http://localhost:8000/ /tmp/shots
// Needs playwright-core. PLAYWRIGHT_FROM names a folder to resolve it from when it is not installed here;
// CHROMIUM names the browser to run (Playwright's own otherwise).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(process.env.PLAYWRIGHT_FROM ? pathToFileURL(process.env.PLAYWRIGHT_FROM + "/") : import.meta.url);
const { chromium } = require("playwright-core");
const base = process.argv[2];
import { mkdirSync, readFileSync } from "node:fs";
import vm from "node:vm";
const site = { window: {} }; vm.runInNewContext(readFileSync(new URL("../content.js", import.meta.url), "utf8"), site);
const DISKS = site.window.SITE.disks.map(d => d.id), PLACES = DISKS.slice(1).map((_, i) => i).join("");
const outDir = process.argv[3] || "/tmp/shots";
mkdirSync(outDir, { recursive: true });
const SIZES = [[736,320],[852,393],[736,548],[880,664],[1440,900],[1280,720],[1920,1080],[1024,768],[393,641],[430,740],[375,548],[1160,700],[820,1180]];
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
let fails = 0; const fail = m => { fails++; console.log("FAIL", m); };
// Check the contact destinations and the PDF a visitor would actually receive.
{
  const p = await b.newPage();
  await p.goto(base);
  for (const { id, href, label } of site.window.SITE.person.links) {
    const link = p.locator(".links a").filter({ hasText: label });
    const actual = await link.getAttribute("href");
    if (!actual || actual === "#" || actual !== href) fail(`${label} points to ${actual}`);
    if (id === "email" && !/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(actual)) fail("Invalid email address");
    if (id === "resume") {
      const [tab] = await Promise.all([p.waitForEvent("popup"), link.click()]);
      await tab.waitForURL(new URL(href, base).href);
      if (await link.getAttribute("target") !== "_blank" || p.url() !== base) fail("Résumé did not open separately");
      const pdf = await p.request.get(tab.url());
      await tab.close();
      if (pdf.status() !== 200 || !pdf.headers()["content-type"]?.startsWith("application/pdf") ||
          (await pdf.body()).subarray(0, 5).toString() !== "%PDF-") fail("Résumé link did not return a PDF");
    }
  }
  await p.close();
}
// These layouts used to request nonexistent 3x and 1x files respectively.
for (const [width, height, deviceScaleFactor] of [[500, 932, 3], [852, 393, 1]]) {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor, reducedMotion: "reduce" });
  await p.goto(base + "#slopcop", { waitUntil: "networkidle" });
  const shots = p.locator('.screens[data-for="slopcop"] img');
  if (!await shots.evaluateAll(imgs => imgs.length && imgs.every(img => img.naturalWidth)))
    fail(`${width}x${height} missing project images`);
  await p.close();
}
// The front row's shadow used to catch clicks on the second line of labels behind it.
{
  const p = await b.newPage({ viewport: { width: 820, height: 1180 }, reducedMotion: "reduce" });
  await p.goto(base);
  await p.evaluate(() => document.fonts.ready);
  const label = await p.locator('.disk[data-disk="slopcop"] .label-name').boundingBox();
  await p.mouse.click(label.x + 10, label.y + label.height - 4);
  const selected = id => p.locator(`html[data-disk="${id}"] .disk[data-disk="${id}"][aria-current="true"]`).waitFor({ state: "attached", timeout: 3000 });
  await selected("slopcop");
  await p.goBack();
  await selected("start");
  await p.goForward();
  await selected("slopcop");
  await p.close();
}
// Measure the rendered lines of text, not just the width of the grid cells.
async function checkHighlights(p) {
  const result = await p.evaluate(() => {
    const cells = [...document.querySelectorAll(".highlights li")];
    const widths = cells.map(cell => cell.getBoundingClientRect().width);
    const gaps = cells.flatMap(cell => {
      const box = cell.getBoundingClientRect(), range = document.createRange();
      return [...cell.querySelectorAll("a > *")].flatMap(item => {
        range.selectNodeContents(item);
        return [...range.getClientRects()].map(line => Math.min(line.left - box.left, box.right - line.right));
      });
    });
    const value = cells.at(-1).querySelector("strong"), unit = value.querySelector(".unit");
    const small = unit?.textContent === "s" && value.textContent === "1,000s" &&
      getComputedStyle(unit).fontFamily.includes("Apfel") &&
      parseFloat(getComputedStyle(unit).fontSize) < parseFloat(getComputedStyle(value).fontSize) * .75;
    return { widths, gap: Math.min(...gaps), small };
  });
  if (!result.small || result.widths.length !== 3 || Math.max(...result.widths) - Math.min(...result.widths) > .5 ||
      !Number.isFinite(result.gap) || result.gap < 5.5)
    fail(p.viewportSize().width + "px highlight spacing or unit: " + JSON.stringify(result));
}
// Verify all gallery sources and the native dialogs at phone and desktop sizes.
const restricted = /guggen[h]eim|danc[ei]|chore[o]graph|tel:|\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/i;
if (restricted.test(JSON.stringify(site.window.SITE)) || restricted.test(readFileSync(new URL("../index.html", import.meta.url), "utf8")))
  fail("Restricted copy in built HTML or portfolio content");
for (const [width, height] of [[1440,900], [390,844]]) {
  const phone = width < 736, name = phone ? "mobile" : "desktop";
  const p = await b.newPage({ viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  const capture = (what, fullPage = false) => p.screenshot({ path: `${outDir}/${name}-${what}.png`, fullPage, scale: "css" });
  const hit = selector => phone ? p.locator(selector).tap() : p.locator(selector).click();
  p.setDefaultTimeout(8000);
  p.on("pageerror", e => fail(e.message));
  p.on("response", r => { if (r.status() >= 400) fail(r.status() + " " + r.url()); });
  await p.goto(base);
  await p.waitForSelector('canvas[data-pose="wave"]');
  await p.waitForTimeout(700);
  await capture("start", phone);
  await checkHighlights(p);
  await hit(phone ? ".previews" : ".face");
  await p.waitForSelector(".splash.is-on:not(.is-in)");
  const first = p.locator(".t-work a").first();
  if (await first.getAttribute("href") !== "#slopcop" || await first.getAttribute("data-screen") !== "0" ||
      !await first.locator("i").evaluate(e => getComputedStyle(e).backgroundImage.includes("slopcop-hero-t")))
    fail(name + ": incorrect first thumbnail");
  await capture("contact-sheet", phone);
  if (await p.locator(".highlights a:visible").count() !== 3) fail(name + ": missing highlights");
  if (!phone) {
    const preview = await p.evaluate(async () => {
      const url = document.querySelector('meta[property="og:image"]').content;
      const img = new Image();
      img.src = new URL(url).pathname;
      await img.decode();
      return [url, document.querySelector('meta[name="twitter:image"]').content, img.naturalWidth, img.naturalHeight];
    });
    if (preview[0] !== "https://alexswearingen.com/art/og-preview.png" || preview[1] !== preview[0] || preview[2] !== 1200 || preview[3] !== 630) fail("Invalid social preview");
  }
  const jump = async id => {
    await p.goto("about:blank");
    await p.goto(base + "#" + id);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForFunction(id => document.documentElement.dataset.disk === id, id);
  };
  for (const id of ["anticlassic", "slopcop", "revojam"]) {
    await jump(id);
    if (id === "slopcop") {
      await p.waitForFunction(() => document.querySelector('.screens[data-for="slopcop"] .is-on.is-live[data-clip="slopcop-hero"] video')?.currentTime > .6);
    }
    await capture(id, phone);
    const button = `.chapter[data-for="${id}"] .read-notes`;
    await hit(button);
    const notes = p.locator(`#notes-${id}[open]`);
    await notes.waitFor();
    if (restricted.test(await notes.innerText()) || await notes.locator("section").count() < 4) fail(name + ": invalid technical notes");
    if (await notes.evaluate(e => e.scrollWidth > e.clientWidth + 1)) fail(name + ": notes overflow");
    await p.waitForTimeout(250);
    await capture(id + "-notes");
    if (phone) await hit("dialog[open] .close"); else await p.keyboard.press("Escape");
    await notes.waitFor({ state: "hidden" });
    if (await p.locator("dialog[open]").count() || !p.url().endsWith("#"+id)) fail("Closing notes changed the disk");
  }
  for (const id of ["slopcop","side","revojam","loanscout","filestride"]) {
    await jump(id);
    const shots = p.locator(`.screens[data-for="${id}"] .shot`);
    const captions = await shots.evaluateAll(nodes => nodes.map(e => e.dataset.caption));
    if (id === "slopcop" || id === "side") {
      const expected = id === "side" ? ["guytown-3d"] : ["slopcop-hero","slopcop-rank","guytown-control","guytown-pipeline","guytown-agent"];
      const ok = await shots.evaluateAll(async (nodes, expected) => {
        for (const [i, shot] of expected.entries()) {
          const img = nodes[i].querySelector("img");
          await img.decode();
          if (!img.naturalWidth || !img.naturalHeight || nodes[i].dataset.shot !== shot) return false;
        }
        return true;
      }, expected);
      if (!ok) fail(name + ": missing or misordered frames on " + id);
    }
    const dialog = p.locator(".lightbox[open]");
    await hit(id === "side" ? ".shot.is-on:visible" : phone ? ".mobile-expand" : ".bar .expand");
    await dialog.waitFor();
    if (await dialog.getAttribute("aria-modal") !== "true" || await dialog.getAttribute("role") !== "dialog") fail("Missing dialog semantics");
    for (let i = 0; i < captions.length; i++) {
      if (i) await hit(".gallery-next");
      const shot = shots.nth(i), data = await shot.evaluate(e => ({...e.dataset}));
      if (await dialog.locator(".gallery-caption").innerText() !== captions[i]) fail(`${id}: wrong caption at ${i}`);
      if (data.clip) {
        await p.waitForFunction(() => document.querySelector(".media video")?.currentTime > 0);
      } else {
        const info = await dialog.locator("img").evaluate(async img => {
          await img.decode();
          return [img.getAttribute("src"), img.naturalWidth, img.naturalHeight];
        });
        const fresh = data.shot.startsWith("guytown-");
        if (info[0] !== `art/screens/${data.shot}-${fresh ? "full" : "g640@2x"}.webp` || info[1] < (fresh ? 1500 : 1200) || !info[2]) fail("Low-resolution image " + data.shot);
        if (fresh) await capture(data.shot + "-expanded");
        if (data.shot === "guytown-pipeline") {
          await hit(".zoom");
          const larger = await p.locator(".media").evaluate(e => e.scrollWidth > e.clientWidth);
          if (!larger) fail(name + ": image zoom failed");
          await capture("guytown-zoom");
          await hit(".zoom");
        }
      }
    }
    if (captions.length > 1) {
      if (phone) await hit(".gallery-prev"); else await p.keyboard.press("ArrowLeft");
      if (await dialog.locator(".gallery-caption").innerText() !== captions.at(-2)) fail("Previous screen failed");
    }
    if (phone) await hit(".lightbox .close"); else await p.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    if (await p.locator("dialog[open]").count() || !p.url().endsWith("#"+id)) fail("Closing the viewer changed the disk");
    if (await p.locator(".cap").textContent() !== captions.at(captions.length > 1 ? -2 : -1)) fail("Monitor lost the selected frame");
  }
  await p.close();
  console.log(name + ": checked 16 media screens, 3 technical notes and modal navigation");
}
// Inspect the actual layout, including slots currently scrolled out of view.
async function checkStrip(p, id) {
  const errors = await p.evaluate(({id, projects}) => {
    const errors = [], q = s => document.querySelector(s), r = el => el.getBoundingClientRect();
    const all = [...document.querySelectorAll(".disks .disk")];
    const visible = all.filter(d => d.getClientRects().length && getComputedStyle(d).visibility === "visible")
      .sort((a,b) => r(a).left - r(b).left);
    const expected = projects.map(project => project === id ? "start" : project);
    const actual = visible.map(d => d.dataset.disk);
    if (actual.length !== 6 || actual.join() !== expected.join()) errors.push("strip order " + actual);
    const current = q('.disks .disk[aria-current="true"]');
    if (current?.dataset.disk !== id || current.getClientRects().length || document.documentElement.dataset.disk !== id)
      errors.push("inserted disk still in strip or wrong disk in drive");
    if (q(".disk-flight, .in-transit, .pc.is-empty")) errors.push("unfinished swap");
    for (const disk of all) {
      const style = getComputedStyle(disk);
      if (style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.backgroundImage !== "none" ||
          style.boxShadow !== "none" || style.outlineStyle !== "none" ||
          ["Top","Right","Bottom","Left"].some(side => parseFloat(style["border" + side + "Width"])))
        errors.push("selector box on " + disk.dataset.disk);
    }
    for (const [i,d] of visible.entries()) {
      const a = r(d), art = getComputedStyle(d.querySelector(".disk-fly"));
      if (!a.width || !a.height || +art.opacity !== 1 || art.visibility !== "visible") errors.push("hidden artwork");
      if (i && r(visible[i-1]).right > a.left) errors.push("overlapping disk targets");
      const x = a.left + a.width/2, y = a.top + a.height/2;
      if (x >= 0 && x < innerWidth && y >= 0 && y < innerHeight && document.elementFromPoint(x,y)?.closest(".disk") !== d)
        errors.push("blocked " + d.dataset.disk);
    }
    if (document.documentElement.scrollWidth > innerWidth || scrollX) errors.push("horizontal overflow");
    if (q(".disks").scrollHeight > q(".disks").clientHeight + 1 || !getComputedStyle(q(".disks")).scrollSnapType.startsWith("x")) errors.push("invalid strip");
    if (r(q(".id")).bottom > r(q(".disks")).top || r(q(".disks")).bottom > r(q(".pc")).top || r(q(".pc")).bottom > r(q(".manual")).top) errors.push("wrong section order");
    const ch = q('.chapter[data-for="' + id + '"]');
    if (ch.classList.contains("is-paged") || ch.querySelector(".folio").offsetHeight) errors.push("paged mobile text");
    for (const el of [q(".box"),q(".stage"),q(".manual"),ch,ch.querySelector(".body")])
      if (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== "visible") errors.push("scroll trap in " + el.className);
    return errors;
  }, {id, projects:DISKS.slice(1)});
  if (errors.length) fail(p.viewportSize().width + "px " + id + ": " + errors.join(", "));
}
const seated = (p,id) => p.waitForSelector(`html[data-disk="${id}"] .pc:not(.is-empty)`, { timeout:3000 });
// A tap in a scrolled strip must animate both disks outside the clipping ancestor.
for (const reducedMotion of ["no-preference", "reduce"]) {
  const p = await b.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2, reducedMotion});
  p.setDefaultTimeout(5000);
  p.on("pageerror", e => fail(e.message));
  await p.goto(base, {waitUntil:"networkidle"});
  await checkStrip(p, "start");
  const target = p.locator('.disk[data-disk="side"]');
  await target.scrollIntoViewIfNeeded();
  const origin = await target.boundingBox();
  if (!await p.locator(".disks").evaluate(e => e.scrollLeft > 0)) fail("Unscrolled test strip");
  await target.tap();
  const animate = reducedMotion === "no-preference";
  if (animate) {
    const layer = p.locator(".flight-layer");
    const motion = await layer.evaluate((layer, origin) => {
      const incoming = layer.querySelector('[data-flight="side"].is-flying');
      const outgoing = layer.querySelector('[data-flight="start"].is-flying');
      if (!incoming || !outgoing) return {error:"missing insert or eject"};
      const at = (el, fraction) => {
        for (const a of el.getAnimations({subtree:true})) {
          a.pause();
          a.currentTime = a.effect.getTiming().duration * fraction;
        }
        return el.querySelector(".disk-fly").getBoundingClientRect();
      };
      const slot = document.querySelector(".edge").getBoundingClientRect();
      const stripError = r => Math.hypot(r.left - origin.x, r.top - origin.y);
      const driveError = r => Math.hypot(r.left + r.width / 2 - slot.left - slot.width / 2, r.bottom - slot.top);
      const distances = [stripError(at(incoming,0)), driveError(at(incoming,.98)),
        driveError(at(outgoing,0)), stripError(at(outgoing,.99))];
      // Ejection takes less time. Check each path at its own midpoint.
      const mid = [at(incoming,.5), at(outgoing,.5)];
      const clear = mid.every(r => r.top > document.querySelector(".disks").getBoundingClientRect().bottom &&
        r.bottom < slot.top && r.height > 0 && r.left >= 0 && r.right <= innerWidth);
      // Capture both disks at the same instant.
      for (const a of layer.getAnimations({subtree:true})) a.currentTime = 260;
      return { distances, clear, fits: document.documentElement.scrollWidth === innerWidth && !scrollX &&
        getComputedStyle(layer).pointerEvents === "none" && !layer.closest(".disks") };
    }, origin);
    if (!motion.clear || !motion.fits || motion.distances.some(px => px > 5))
      fail("Mobile swap missed the strip or slot: " + JSON.stringify(motion));
    await p.screenshot({path:outDir + "/mobile-disk-insert.png", scale:"css"});
    const follows = await layer.evaluate(el => {
      const top = el.getBoundingClientRect().top;
      scrollBy(0, 50);
      const moved = top - el.getBoundingClientRect().top;
      for (const a of el.getAnimations({subtree:true})) a.play();
      return Math.abs(moved - 50) < 1;
    });
    if (!follows) fail("Page scroll was locked or flight detached");
    await seated(p, "side");
  }
  await checkStrip(p, "side");
  if (await p.locator(".mobile-controls[inert]").count()) fail("Disabled controls after swap");
  // Project to project, then back to the portrait by each available route.
  const swap = async (selector, id, flights) => {
    if (selector) await p.locator(selector).tap();
    else {
      await p.goBack();
      await p.waitForSelector(`html[data-wanted="${id}"]`, {state:"attached"});
    }
    if (animate) {
      const names = await p.locator(".disk-flight").evaluateAll(els => els.map(el => el.dataset.flight).sort());
      if (names.join() !== flights.sort().join()) fail("Unexpected flights for " + id + ": " + names);
      await seated(p, id);
    }
    await checkStrip(p, id);
  };
  await swap('.disk[data-disk="filestride"]', "filestride", ["side","start","filestride"]);
  await swap('.disk[data-disk="start"]', "start", ["filestride","start"]);
  for (const route of [".eject", '.chapter[data-for="anticlassic"] .back', null]) {
    await swap('.disk[data-disk="anticlassic"]', "anticlassic", ["start","anticlassic"]);
    await swap(route, "start", ["anticlassic","start"]);
  }
  await p.close();
}
console.log("Checked six slots, insert, eject, project swaps, manual and browser Back with motion and reduced motion");
// Verify the page and the strip as two independent axes, including the last disk.
for (const [width,height] of [[320,568],[375,548],[393,852],[430,740],[500,932],[735,800]]) {
  const p = await b.newPage({ viewport:{width,height}, isMobile:true, hasTouch:true, deviceScaleFactor:2 });
  await p.goto(base);
  await p.evaluate(() => document.fonts.ready);
  await checkHighlights(p);
  await checkStrip(p, "start");
  for (const id of [DISKS[1], "start", ...DISKS.slice(2)]) {
    const target = p.locator(`.disk[data-disk="${id}"]`);
    await target.scrollIntoViewIfNeeded();
    await target.tap();
    await seated(p, id);
    await checkStrip(p, id);
  }
  await p.locator(".mobile-next").tap();
  if (await p.locator(".count").textContent() !== "2/4") fail("Mobile Next failed");
  await p.locator(".mobile-prev").tap();
  if (await p.locator(".count").textContent() !== "1/4") fail("Mobile Previous failed");
  const pcY = await p.locator(".pc").evaluate(el => el.getBoundingClientRect().top + scrollY);
  const bottom = await p.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    return {y: scrollY, pc: document.querySelector(".pc").getBoundingClientRect().top};
  });
  if (bottom.y < 1 || Math.abs(bottom.y + bottom.pc - pcY) > 1) fail(width + ": monitor did not scroll with document");
  await p.close();
}
console.log("Checked 42 disk taps and mobile scroll behavior at 6 widths");
for (const [w, h] of SIZES) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 600 ? 2 : 1, isMobile: w < 600, hasTouch: w < 600 });
  const p = await ctx.newPage(); const errs = [];
  p.on("console", m => m.type() === "error" && errs.push(m.text())); p.on("pageerror", e => errs.push(e.message));
  p.on("response", r => r.status() >= 400 && errs.push(r.status() + " " + r.url()));
  for (const d of DISKS) {
    await p.goto("about:blank"); await p.goto(`${base}#${d}`);
    await p.evaluate(async () => {
      await document.fonts.ready;
      const imgs = document.querySelectorAll('.screens[data-for="' + document.documentElement.dataset.disk + '"] img');
      await Promise.all([...imgs].map(i => i.decode()));
    });
    if (d === "start") await checkHighlights(p);
    if (w < 736) await checkStrip(p, d);
    const m = await p.evaluate(PLACES => {
      const r = document.documentElement, vis = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
      const out = [];
      // a phone's page scrolls down; no page scrolls sideways
      if (r.scrollWidth > innerWidth || (innerWidth >= 736 && r.scrollHeight > innerHeight)) out.push(`scroll ${r.scrollWidth - innerWidth},${r.scrollHeight - innerHeight}`);
      const ch = [...document.querySelectorAll(".chapter")].filter(c => c.offsetParent);
      if (ch.length !== 1 || ch[0].dataset.for !== r.dataset.wanted) out.push("chapter shown: " + ch.map(c => c.dataset.for));
      const body = ch[0]?.querySelector(".body"); if (body && body.scrollHeight > body.clientHeight + 1) out.push("manual text overflows its page");
      if (body) {
        const chapter = ch[0], seen = new Set(), next = chapter.querySelector(".pg-next");
        const units = [...body.querySelectorAll("[data-u]")].filter(u => !u.closest(".fallback") && !(innerWidth < 736 && u.closest(".jobs")));
        for (let i = 0; i <= units.length; i++) {
          if (body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1) out.push("manual overflow on page " + (i + 1));
          for (const u of units) if (vis(u)) seen.add(u);
          if (!vis(next) || next.disabled) break;
          next.click();
        }
        if (seen.size !== units.length) out.push("unreachable manual rows");
      }
      // identity pieces inside the viewport and not under the disks
      for (const s of ["h1", ".line", ".links a"]) for (const e of document.querySelectorAll(s)) { const q = e.getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth + .5 || q.top < 0 || q.bottom > innerHeight) out.push(`${s} off screen`); }
      const links = document.querySelector(".links").getBoundingClientRect(), disks = document.querySelector(".disks").getBoundingClientRect();
      if (matchMedia("(min-width: 1160px) and (min-height: 660px)").matches && links.bottom > disks.top - 4) out.push(`links ${Math.round(links.bottom)} meet disks ${Math.round(disks.top)}`);
      // text clipped inside labels
      for (const e of document.querySelectorAll(".label-name, .label-short")) if (vis(e) && e.scrollWidth > e.clientWidth + 1 && e.closest(".disk").dataset.disk !== r.dataset.wanted) out.push(`label clipped: ${e.textContent}`);
      for (const e of document.querySelectorAll("h2, .cap")) if (vis(e) && e.scrollWidth > e.clientWidth + 1) out.push(`clipped: ${e.textContent}`);
      const cap = document.querySelector(".cap"), was = cap.textContent;   // every screen's caption, not only the one showing
      for (const sc of document.querySelectorAll(`.screens[data-for="${r.dataset.wanted}"] .screen`)) { cap.textContent = sc.dataset.caption; if (cap.scrollWidth > cap.clientWidth + 1) out.push(`caption clipped: ${sc.dataset.caption}`); }
      cap.textContent = was;
      const six = [...document.querySelectorAll(".disk")].filter(x => x.dataset.disk !== r.dataset.wanted).map(x => getComputedStyle(x).getPropertyValue("--k").trim()).sort().join("");
      if (six !== PLACES) out.push("places " + six);
      const img = document.querySelector(`.screens[data-for="${r.dataset.wanted}"] .screen.is-on img`); if (img && !img.naturalWidth) out.push("capture not loaded");
      return out;
    }, PLACES);
    for (const x of m) fail(`${w}x${h} ${d}: ${x}`);
  }
  console.log(`${w}x${h}: checked every disk and manual page`);
  if (errs.length) fail(`${w}x${h} errors: ${[...new Set(errs)].join(" | ")}`);
  // keys, rapid picks, screen stepping
  await p.goto("about:blank"); await p.goto(base); await p.waitForTimeout(600);
  await p.keyboard.press("ArrowDown"); await p.waitForSelector('html[data-disk="anticlassic"]');
  if (await p.evaluate(() => document.documentElement.dataset.disk) !== DISKS[1]) fail(`${w}x${h} ArrowDown did not load ${DISKS[1]}`);
  await p.keyboard.press("ArrowDown");
  await p.waitForSelector('html[data-disk="slopcop"] .screen.shot.is-on:visible');
  const c0 = await p.evaluate(() => document.querySelector(".count").textContent); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(300);
  if (c0 === await p.evaluate(() => document.querySelector(".count").textContent)) fail(`${w}x${h} ArrowRight did not step the screen`);
  for (const d of ["revojam", DISKS.at(-1), "slopcop", "start", "anticlassic"]) { await p.evaluate(x => document.querySelector(`.disk[data-disk="${x}"]`).click(), d); await p.waitForTimeout(90 + Math.random() * 160); }
  await p.waitForSelector('html[data-disk="anticlassic"] .pc:not(.is-reading):not(.is-empty)', { timeout: 3000 });
  const end = await p.evaluate(() => ({ w: document.documentElement.dataset.wanted, d: document.documentElement.dataset.disk, fly: document.querySelectorAll(".is-flying").length, tube: document.querySelector(".tube").className, pc: document.querySelector(".pc").className,
    six: [...document.querySelectorAll(".disk")].filter(x => x.dataset.disk !== "anticlassic").map(x => getComputedStyle(x).getPropertyValue("--k").trim()).sort().join(""), tf: [...document.querySelectorAll(".disk-fly")].filter(x => getComputedStyle(x).transform !== "none").length, hash: location.hash }));
  if (w < 736) await checkStrip(p, "anticlassic");
  if (end.w !== "anticlassic" || end.d !== "anticlassic" || end.fly || end.tube !== "tube" || end.pc !== "pc" || end.six !== PLACES || end.tf || end.hash !== "#anticlassic") fail(`${w}x${h} rapid picks ended as ${JSON.stringify(end)}`);
  // every disk but the first is back in its own place after that run of picks
  const homes = await p.evaluate(() => [...document.querySelectorAll(".disk")].slice(1).map(x => getComputedStyle(x).getPropertyValue("--k").trim()).join(""));
  if (homes !== PLACES) fail(`${w}x${h} disks changed places: ${homes}`);
  // the way back in the manual returns to the start disk, and its portrait is drawn again
  await p.evaluate(() => [...document.querySelectorAll(".chapter")].find(c => c.offsetParent).querySelector(".back").click()); await p.waitForSelector('html[data-disk="start"] .tube:not(.is-on) .face.is-on', { timeout: 3000 });
  const back = await p.evaluate(() => { const c = document.querySelector(".face canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) lit++;
    return { d: document.documentElement.dataset.disk, lit: lit / (d.length / 4), on: c.closest(".screen").classList.contains("is-on") }; });
  if (back.d !== DISKS[0] || !back.on || back.lit < 0.01) fail(`${w}x${h} back to start: ${JSON.stringify(back)}`);
  // left on its second screen, the start disk still comes back on the portrait (Escape is the same way back)
  await p.keyboard.press("ArrowRight"); await p.waitForTimeout(300); await p.keyboard.press("ArrowDown"); await p.waitForSelector('html[data-disk="anticlassic"]'); await p.keyboard.press("Escape"); await p.waitForSelector('html[data-disk="start"] .tube:not(.is-on) .face.is-on', { timeout: 3000 });
  const again = await p.evaluate(() => { const c = document.querySelector(".face canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) lit++;
    return { d: document.documentElement.dataset.disk, lit: lit / (d.length / 4), on: c.closest(".screen").classList.contains("is-on") }; });
  if (again.d !== DISKS[0] || !again.on || again.lit < 0.01) fail(`${w}x${h} start disk after Escape: ${JSON.stringify(again)}`);
  await ctx.close();
}
// clips and the screen change: no clip is fetched before its disk is picked; it then plays over its capture; the status
// line and its shade do not move or fade while one screen is drawn over another; a drag across the tube selects nothing
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const got = [];
  p.on("request", r => /art\/clips\//.test(r.url()) && got.push(r.url().split("/").pop()));
  await p.goto(base, { waitUntil: "networkidle" }); await p.waitForTimeout(700);
  if (got.length) fail("clip fetched before any pick: " + got);
  await p.evaluate(() => document.querySelector('.disk[data-disk="revojam"]').click()); await p.waitForTimeout(2800);
  const clip = await p.evaluate(() => { const f = document.querySelector('.screens[data-for="revojam"] .shot[data-clip]'), v = f?.querySelector("video");
    return v ? { on: f.classList.contains("is-on"), paused: v.paused, t: v.currentTime, live: f.classList.contains("is-live"), err: v.error?.code ?? 0, poster: f.querySelector("img").naturalWidth } : null; });
  if (!clip) fail("revojam has no clip screen");
  else if (!clip.on || clip.paused || !clip.live || clip.t <= 0 || clip.err || !clip.poster || got.length !== 1) fail(`clip not playing: ${JSON.stringify(clip)} fetched ${got}`);
  const pose = () => p.evaluate(() => { const q = s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height, getComputedStyle(e).opacity, getComputedStyle(e).clipPath].join(","); };
    return { bar: q(".bar"), shade: q(".shade"), pager: q(".pager"), view: getComputedStyle(document.querySelector(".view")).animationName, under: document.querySelectorAll(".screen.is-under").length, draw: [getComputedStyle(document.querySelector(".screen.is-in") ?? document.body).clipPath, getComputedStyle(document.querySelector(".sweep")).transform, getComputedStyle(document.querySelector(".sweep")).backgroundImage].join("|"), count: document.querySelector(".count").textContent, cap: document.querySelector(".cap").textContent }; });
  const rest = await pose();
  await p.evaluate(() => { document.querySelector(".next").click(); for (const a of document.getAnimations()) if (/draw|sweep/.test(a.animationName)) { a.pause(); a.currentTime = 120; } });
  const mid = await pose();
  if (mid.bar !== rest.bar || mid.shade !== rest.shade || mid.pager !== rest.pager || mid.view !== "none") fail(`status line moved in a screen change: ${JSON.stringify(mid)} was ${JSON.stringify(rest)}`);
  if (mid.under !== 1 || mid.count === rest.count || mid.cap === rest.cap) fail(`screen change: ${JSON.stringify(mid)}`);
  await p.evaluate(() => { for (const a of document.getAnimations()) if (/draw|sweep/.test(a.animationName)) a.finish(); }); await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ left: document.querySelectorAll(".is-under, .is-in, .is-draw").length, paused: document.querySelector('.screens[data-for="revojam"] video').paused }));
  if (after.left || !after.paused) fail(`after a screen change: ${JSON.stringify(after)}`);
  // going back is drawn exactly as going forward is
  await p.evaluate(() => { document.querySelector(".prev").click(); for (const a of document.getAnimations()) if (/draw|sweep/.test(a.animationName)) { a.pause(); a.currentTime = 120; } });
  const back = await pose();
  if (back.draw !== mid.draw || back.under !== 1 || back.count !== rest.count || /none\|/.test(back.draw)) fail(`going back is drawn differently: ${back.draw} forward ${mid.draw}`);
  await p.evaluate(() => { for (const a of document.getAnimations()) if (/draw|sweep/.test(a.animationName)) a.finish(); }); await p.waitForTimeout(400);
  const box = await p.evaluate(() => { const r = document.querySelector(".tube").getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await p.mouse.move(box[0] + 30, box[1] + 30); await p.mouse.down(); await p.mouse.move(box[0] + box[2] - 30, box[1] + box[3] - 60, { steps: 6 }); await p.mouse.up();
  const sel = await p.evaluate(() => String(getSelection()));
  if (sel) fail("a drag across the tube selected: " + sel.slice(0, 40));
  await ctx.close(); }
// less motion: a clip's screen shows its capture and fetches no video
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }); const p = await ctx.newPage(); const got = [];
  p.on("request", r => /art\/clips\//.test(r.url()) && got.push(r.url()));
  await p.goto(base + "#revojam", { waitUntil: "networkidle" }); await p.waitForTimeout(900);
  const img = await p.evaluate(() => document.querySelector('.screens[data-for="revojam"] .screen.is-on img')?.naturalWidth || 0);
  if (got.length || !img) fail(`reduced motion clip screen: fetched ${got.length}, capture ${img}`); await ctx.close(); }
// reduced motion: instant
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }); const p = await ctx.newPage();
  await p.goto(base, { waitUntil: "networkidle" }); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.disk[data-disk="revojam"]').click()); await p.waitForTimeout(60);
  const s = await p.evaluate(() => ({ d: document.documentElement.dataset.disk, anims: document.getAnimations().length }));
  if (s.d !== "revojam" || s.anims) fail("reduced motion: " + JSON.stringify(s)); await ctx.close(); }
// scripts off: identity, links, every chapter's text
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false }); const p = await ctx.newPage();
  await p.goto(base, { waitUntil: "networkidle" });
  const t = await p.locator("body").innerText();
  for (const need of ["ALEX SWEARINGEN", "Résumé", "LinkedIn", "Power Ranking", "Tyler Hobbs", "Mogswamp", "two million Texas loan filings", "commercial lending"]) if (!t.toUpperCase().includes(need.toUpperCase())) fail("no-script page lacks: " + need);
  const resume = await p.locator(".links .primary").boundingBox();
  if (!resume || resume.y < 0 || resume.y + resume.height > 900) fail("no-script résumé off screen");
  await p.screenshot({ path: outDir + "/noscript.png" });
  for (const selector of [".disk[data-disk=anticlassic]", '.t-work a[href="#revojam"]']) {
    const link = p.locator(selector), hash = await link.getAttribute("href");
    await link.click();
    const chapter = await p.locator(hash).boundingBox();
    if (!chapter || chapter.y < -1 || chapter.y >= 900) fail(`no-script link to ${hash} missed its chapter`);
  }
  await ctx.close(); }
// the figure on the start screen: it is there with the glass to itself, it says its line, its eyes go after the pointer,
// a power button puts the tube out and brings it back with a word, the résumé link and a disk under the pointer get theirs
const fig = p => p.evaluate(() => { const c = document.querySelector(".face canvas"), f = c.parentNode, q = s => f.querySelector(s), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let lit = 0, h = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 40) lit++; h = (h * 31 + d[i + 3] * 7 + i) | 0; }
  return { lit: lit / (d.length / 4), h, pose: c.dataset.pose, gaze: (c.dataset.gaze || "0,0").split(",").map(Number), card: f.dataset.card || "", cardT: q(".card-t").hidden ? "" : q(".card-t").textContent,
    say: q(".say").hidden ? "" : q(".say").textContent.replace("’", "'"), zz: !q(".zz").hidden, bar: getComputedStyle(document.querySelector(".bar")).display, wanted: document.documentElement.dataset.wanted,
    tube: document.querySelector(".tube").className, pc: document.querySelector(".pc").className }; });
const greet = site.window.SITE.person.greet;
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = [];
  p.on("console", m => m.type() === "error" && errs.push(m.text())); p.on("pageerror", e => errs.push(e.message)); p.on("response", r => r.status() >= 400 && errs.push(r.status() + " " + r.url()));
  await p.goto(base, { waitUntil: "networkidle" }); await p.waitForTimeout(400);
  const hi = await fig(p);
  if (hi.pose !== "wave" || hi.say !== greet || hi.bar !== "none") fail(`figure on arrival: ${JSON.stringify(hi)}`);
  await p.waitForTimeout(2200);
  const t = await p.evaluate(() => { const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; }; return { tube: q(".tube"), power: q(".power-crt"), cv: q(".links a.primary"), disk: q('.disk[data-disk="revojam"]') }; });
  await p.mouse.move(t.tube[0], t.tube[1] - t.tube[3] * 0.1); await p.waitForTimeout(500);
  const rest = await fig(p);
  if (rest.pose !== "smile" || rest.lit < 0.05 || rest.gaze.join() !== "0,0") fail(`figure at rest: ${JSON.stringify(rest)}`);
  await p.mouse.move(t.tube[0] - t.tube[2], t.tube[1]); await p.waitForTimeout(450);
  const left = await fig(p);
  await p.mouse.move(t.tube[0] + t.tube[2] * 0.9, t.tube[1] - t.tube[3] * 0.8); await p.waitForTimeout(450);
  const right = await fig(p);
  if (!(left.gaze[0] < -2) || !(right.gaze[0] > 2) || !(right.gaze[1] < 0) || left.h === rest.h || right.h === left.h) fail(`the eyes did not follow the pointer: ${left.gaze} then ${right.gaze}`);
  await p.mouse.move(t.power[0], t.power[1]); await p.mouse.down(); await p.waitForTimeout(350);
  const press = await fig(p);
  if (press.say !== "Don't." || press.pose !== "scowl") fail(`figure on a pressed power button: ${JSON.stringify(press)}`);
  await p.mouse.up(); await p.waitForTimeout(500);
  const off = await fig(p);
  if (!/is-blank/.test(off.tube) || !/is-dark/.test(off.pc) || off.lit) fail(`power off: ${JSON.stringify(off)}`);
  await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(900);
  const back = await fig(p);
  if (/is-blank|is-off/.test(back.tube) || /is-dark/.test(back.pc) || back.lit < 0.05 || back.say !== "Rude." || back.pose !== "scowl") fail(`power on again: ${JSON.stringify(back)}`);
  await p.waitForTimeout(2400);
  await p.mouse.move(t.cv[0], t.cv[1]); await p.waitForTimeout(600);
  const cv = await fig(p);
  if (cv.say !== "Good choice." || cv.pose !== "thumbs") fail(`figure on the résumé link: ${JSON.stringify(cv)}`);
  // a disk under the pointer: its card, and nothing goes into the drive
  await p.mouse.move(t.disk[0], t.disk[1], { steps: 3 }); await p.waitForTimeout(1300);
  const hov = await fig(p);
  if (hov.card !== "revojam" || hov.cardT !== "Revojam" || hov.pose !== "point" || hov.wanted !== "start") fail(`a disk under the pointer: ${JSON.stringify(hov)}`);
  await p.mouse.move(t.tube[0], t.tube[1] + t.tube[3] * 0.3, { steps: 3 }); await p.waitForTimeout(1500);
  const gone = await fig(p);
  if (gone.card || gone.pose !== "smile") fail(`after the disk: ${JSON.stringify(gone)}`);
  // a disk picked while the tube is out lights it again, and a work screen has its status line
  await p.mouse.move(t.power[0], t.power[1]); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.disk[data-disk="revojam"]').click()); await p.waitForTimeout(1600);
  const picked = await fig(p);
  if (/is-blank|is-off/.test(picked.tube) || /is-dark/.test(picked.pc) || picked.bar === "none") fail(`a pick with the tube out: ${JSON.stringify(picked)}`);
  if (errs.length) fail(`figure errors: ${errs.join("; ")}`);
  await ctx.close(); }
// the two power buttons are two switches (there is a picture only while both are on), and the drive's button brings
// "Start here" back: with "Start here" in, the figure has a word about that instead. A disk with no line has a card without one.
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = [];
  p.on("console", m => m.type() === "error" && errs.push(m.text())); p.on("pageerror", e => errs.push(e.message));
  await p.goto(base, { waitUntil: "networkidle" }); await p.waitForTimeout(2600);
  const mid = s => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s);
  const crt = await mid(".power-crt"), box = await mid(".power-box"), ej = await mid(".eject");
  const sw = () => p.evaluate(() => { const q = s => document.querySelector(s); return { crt: q(".power-crt").getAttribute("aria-pressed") === "true", box: q(".power-box").getAttribute("aria-pressed") === "true", blank: q(".tube").classList.contains("is-blank"),
    ledCrt: getComputedStyle(q(".led-crt")).display !== "none", ledBox: getComputedStyle(q(".led-box")).display !== "none", none: getComputedStyle(q(".nosignal")).display !== "none" }; });
  const want = async (name, at, exp) => { await p.mouse.click(...at); await p.waitForTimeout(700); const s = await sw(); for (const k in exp) if (s[k] !== exp[k]) { fail(`power, ${name}: ${JSON.stringify(s)}`); break; } };
  await want("monitor off", crt, { crt: false, box: true, blank: true, ledCrt: false, ledBox: true, none: false });
  await want("then computer off", box, { crt: false, box: false, blank: true, ledCrt: false, ledBox: false, none: false });
  await want("then monitor on", crt, { crt: true, box: false, blank: true, ledCrt: true, ledBox: false, none: true });
  await want("then computer on", box, { crt: true, box: true, blank: false, ledCrt: true, ledBox: true, none: false });
  const back = await fig(p);
  if (back.say !== "Rude." || back.lit < 0.05) fail(`both on again: ${JSON.stringify(back)}`);
  await p.waitForTimeout(2600);
  // the drive's button with "Start here" in
  await p.mouse.click(...ej); await p.waitForTimeout(600);
  const no = await fig(p);
  if (no.pose !== "scowl" || !no.say || no.say === "Rude." || no.wanted !== "start") fail(`the drive's button with Start here in: ${JSON.stringify(no)}`);
  await p.waitForTimeout(2600);
  // a disk with no line: its card has a name and no words under it
  await p.hover('.disk[data-disk="side"]'); await p.waitForTimeout(1300);
  const bare = await p.evaluate(() => { const f = document.querySelector(".screen.face"); return { card: f.dataset.card, t: f.querySelector(".card-t").hidden, h: f.querySelector(".card-h").hidden }; });
  if (bare.card !== "side" || bare.t || !bare.h) fail(`a card without a line: ${JSON.stringify(bare)}`);
  // with another disk in, the drive's button puts "Start here" back
  await p.click('.disk[data-disk="loanscout"]'); await p.waitForTimeout(1700);
  if ((await fig(p)).wanted !== "loanscout") fail("loanscout did not go in");
  const hit = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, ej);
  if (hit !== "eject") fail(`the drive's button is under ${hit}`);
  await p.mouse.click(...ej); await p.waitForTimeout(1900);
  const home = await fig(p);
  if (home.wanted !== "start" || home.pose !== "smile" || home.lit < 0.05) fail(`the drive's button with a disk in: ${JSON.stringify(home)}`);
  if (errs.length) fail(`power and drive errors: ${errs.join("; ")}`);
  await ctx.close(); }
// left alone: it shows every disk's card once, in order, and puts none of them in; then it nods off, and a move of the pointer wakes it.
// The page's clock is driven by hand here, so a minute of waiting takes a moment.
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.clock.install();
  await p.goto(base, { waitUntil: "networkidle" }); await p.clock.runFor(1500);
  const seen = []; let moved = "", line = "";
  for (let i = 0; i < 64; i++) { await p.clock.runFor(500); const s = await fig(p); if (s.card && seen.at(-1) !== s.card) seen.push(s.card); if (s.wanted !== "start") moved = s.wanted; if (s.say) line = s.say; }
  if (seen.join() !== DISKS.slice(1).join() || moved) fail(`the tour: cards ${seen}, drive ${moved || "untouched"}`);
  if (line !== "Your move.") fail(`after the tour it said: ${line}`);
  await p.clock.runFor(5000);
  const after = await fig(p);
  if (after.card || after.pose !== "smile") fail(`after the tour: ${JSON.stringify(after)}`);
  await p.clock.runFor(34000);
  const nap = await fig(p);
  if (nap.pose !== "asleep" || !nap.zz) fail(`left alone after the tour: ${JSON.stringify(nap)}`);
  await p.mouse.move(700, 300); await p.clock.runFor(300);
  const up = await fig(p);
  if (up.pose !== "surprised" || up.say !== "Oh. Hi." || up.zz) fail(`woken: ${JSON.stringify(up)}`);
  // the window is no longer the one in use: it looks away, then sleeps; coming back wakes it
  await p.clock.runFor(4000);
  await p.evaluate(() => window.dispatchEvent(new Event("blur"))); await p.clock.runFor(2500);
  const away = await fig(p);
  await p.clock.runFor(30000);
  const out = await fig(p);
  await p.evaluate(() => window.dispatchEvent(new Event("focus"))); await p.clock.runFor(300);
  const home = await fig(p);
  if (away.pose !== "away" || out.pose !== "asleep" || home.pose !== "surprised") fail(`window not in use: ${away.pose}, ${out.pose}, back ${home.pose}`);
  if (errs.length) fail(`tour errors: ${errs.join("; ")}`);
  await ctx.close(); }
// a phone: the tour's cards fit the glass, and so do their words
{ const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
  await p.clock.install();
  await p.goto(base, { waitUntil: "networkidle" }); await p.clock.runFor(1500);
  for (let i = 0; i < 14; i++) { await p.clock.runFor(2000);
    const bad = await p.evaluate(() => { const f = document.querySelector(".screen.face"), t = document.querySelector(".tube").getBoundingClientRect(), out = [];
      for (const s of [".card-t", ".card-h", ".say"]) { const e = f.querySelector(s); if (e.hidden) continue; const r = e.getBoundingClientRect(); if (r.left < t.left || r.right > t.right + .5 || r.bottom > t.bottom || e.scrollWidth > e.clientWidth + 1) out.push(`${s} "${e.textContent}" ${Math.round(r.left - t.left)}..${Math.round(r.right - t.left)} of ${Math.round(t.width)}, to ${Math.round(r.bottom - t.top)} of ${Math.round(t.height)}`); }
      return out; });
    if (bad.length) { fail(`phone figure: ${bad.join("; ")}`); break; } }
  await ctx.close(); }
// less motion: one still figure with its greeting, and nothing that moves by itself
{ const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }); const p = await ctx.newPage();
  await p.goto(base, { waitUntil: "networkidle" }); await p.waitForTimeout(800);
  const a = await fig(p); await p.waitForTimeout(4200); const z = await fig(p);
  await p.waitForTimeout(4000); const late = await fig(p);
  if (a.h !== z.h || a.h !== late.h || a.pose !== "smile" || a.lit < 0.05 || a.say !== greet || late.card) fail(`reduced motion figure: ${JSON.stringify(a)} then ${JSON.stringify(late)}`);
  await ctx.close(); }
// a panel's title is a clear step under the name: between three and four fifths of its size, at every size, on the start panel and on a disk's
for (const [w, h] of SIZES) { const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
  for (const d of ["start", "revojam"]) { await p.goto("about:blank"); await p.goto(`${base}#${d}`);
    const r = await p.evaluate(() => { const px = e => parseFloat(getComputedStyle(e).fontSize), t = [...document.querySelectorAll(".chapter h2")].find(e => e.getClientRects().length); return t ? px(t) / px(document.querySelector("h1")) : 0; });
    if (!(r > 0.6 && r < 0.8)) fail(`${w}x${h} ${d}: the panel's title is ${(r * 100).toFixed(0)}% of the name's size`); }
  await ctx.close(); }
console.log(fails ? `${fails} failures` : "all checks pass");
await b.close();
if (fails) process.exitCode = 1;
