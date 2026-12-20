// Offline import. Run with sharp available and the directory of original JPEGs as the argument.
// The static build and the browser only need the resulting WebPs.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const sharp = createRequire(import.meta.url)("sharp");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const json = p => JSON.parse(readFileSync(join(root, p), "utf8"));
const meta = json("art/meta.json"), steps = json("tools/steps.json"), screens = json("tools/screens.json");
const source = process.argv[2];
if (!source) throw new Error("Pass the directory containing the Guytown JPEGs");
const shots = Object.values(screens).flat().map(x => x.shot).filter(s => s?.startsWith("guytown-"));
for (const shot of shots) {
  const src = join(source, shot + ".jpg");
  const dest = suffix => join(root, "art/screens", shot + "-" + suffix + ".webp");
  await sharp(src).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 96, smartSubsample: true }).toFile(dest("full"));
  const sizes = new Map();
  for (const { pc, scales } of steps) {
    const [l, t, r, b] = meta["pc-" + pc].glass, { shot: [x,y], thumb } = meta["view-" + pc];
    for (const s of scales) {
      sizes.set(`g${r-l}@${s}x`, [(r-l-2*x)*s, (b-t-2*y)*s]);
      if (screens.sheet.some(([,name]) => name === shot)) sizes.set(`t${thumb[0]}@${s}x`, thumb.map(n => s*n));
    }
  }
  // Keep all nodes visible on wide diagrams. The extra space blends into the monitor.
  for (const [suffix, [width,height]] of sizes) {
    await sharp(src).resize(width, height, { fit: "contain", background: "#0b1015" })
      .webp({ quality: 90, smartSubsample: true }).toFile(dest(suffix));
  }
  console.log(shot, sizes.size, "variants + full");
}
// The portrait uses a monochrome strip of each disk's opening frame.
const { cards, tw, th } = json("art/face/meta.json");
const tiles = await Promise.all(cards.map(async (id, i) => ({
  left: i * tw, top: 0,
  input: await sharp(join(root, "art/screens", screens[id][0].shot + "-g640@2x.webp"))
    .resize(tw, th).greyscale().normalise().png().toBuffer()
})));
await sharp({create:{width: tw*cards.length, height:th, channels:3, background:"#000"}})
  .composite(tiles).webp({lossless:true}).toFile(join(root,"art/face/cards.webp"));
