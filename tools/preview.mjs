// Capture the actual machine, portrait, fonts, disks and current copy from a local build.
// Run with the same Playwright and browser as tools/verify.mjs.
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";
const require = createRequire(process.env.PLAYWRIGHT_FROM ? pathToFileURL(process.env.PLAYWRIGHT_FROM + "/") : import.meta.url);
const { chromium } = require("playwright-core");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage({ viewport: {width: 1440, height: 900}, reducedMotion: "reduce", deviceScaleFactor: 2 });
  await page.goto(process.argv[2], { waitUntil: "networkidle" });
  await page.waitForSelector('canvas[data-pose="smile"]');
  await page.addStyleTag({content: `
    .box { display: block; width: 1200px; height: 630px; min-height: 0; }
    .box::after, .links, .manual, .disk:nth-child(n+5) { display: none; }
    .id { position: absolute; left: 58px; top: 56px; width: 530px; padding: 0; }
    h1 { font-size: 114px; text-wrap: balance; }
    .line { font-size: 28px; margin-top: 25px; max-width: 520px; line-height: 1.2; }
    .disks { position: absolute; left: 58px; top: 423px; }
    .disk { --x: calc(var(--k) * 152px); --y: 0px; }
    .pc { position: absolute; left: 620px; top: 36px; z-index: 2; transform: scale(.75); transform-origin: top left; }
    .pc::after { display: none; }
    .box::before { bottom: -92px; }
  `});
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL("../art/og-preview.png", import.meta.url)),
    clip: { x: 0, y: 0, width: 1200, height: 630 }, scale: "css" });
} finally {
  await browser.close();
}
