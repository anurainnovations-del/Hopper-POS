// One-off generator: renders the Hopper leaf mark (Vector.svg) into the
// app-icon PNGs each Expo app needs, plus the store-pos favicon.ico.
// Run from repo root: node scripts/gen-icons.mjs
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(new URL("../Vector.svg", import.meta.url), "utf8");
// Pull the inner paths out of the source svg so we can re-place them on a
// square canvas with our own padding/background.
const inner = src.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const NAT_W = 78;
const NAT_H = 81;

/** Build a square SVG with the leaf centered at `frac` of the canvas height. */
function compose(size, frac, bg) {
  const scale = (size * frac) / NAT_H;
  const tx = (size - NAT_W * scale) / 2;
  const ty = (size - NAT_H * scale) / 2;
  const rect = bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : "";
  return Buffer.from(
    `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">` +
      `${rect}<g transform="translate(${tx} ${ty}) scale(${scale})">${inner}</g></svg>`
  );
}

const png = (size, frac, bg) => {
  let pipe = sharp(compose(size, frac, bg)).resize(size, size, { fit: "fill" });
  // iOS icons must be fully opaque (no alpha channel) or the store rejects them.
  if (bg) pipe = pipe.flatten({ background: bg });
  return pipe.png().toBuffer();
};

const targets = [
  // iOS app icon must be opaque -> white background.
  { out: "icon.png", size: 1024, frac: 0.56, bg: "#FFFFFF" },
  // Android adaptive foreground is masked -> transparent + generous safe-zone padding.
  { out: "adaptive-icon.png", size: 1024, frac: 0.46, bg: null },
  // Splash shows centered on a white screen (configured in app.config).
  { out: "splash-icon.png", size: 1024, frac: 0.42, bg: null },
  // Web favicon.
  { out: "favicon.png", size: 48, frac: 0.82, bg: null },
];

const apps = ["apps/customer-app/assets", "apps/rider-app/assets"];

for (const dir of apps) {
  for (const t of targets) {
    const buf = await png(t.size, t.frac, t.bg);
    writeFileSync(new URL(`../${dir}/${t.out}`, import.meta.url), buf);
    console.log(`wrote ${dir}/${t.out} (${t.size}px)`);
  }
}

// store-pos favicon.ico — wrap PNG payloads (16/32/48) in an ICO container.
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach((p, i) => {
    const b = i * 16;
    dir.writeUInt8(p.size >= 256 ? 0 : p.size, b + 0); // width
    dir.writeUInt8(p.size >= 256 ? 0 : p.size, b + 1); // height
    dir.writeUInt8(0, b + 2); // palette
    dir.writeUInt8(0, b + 3); // reserved
    dir.writeUInt16LE(1, b + 4); // color planes
    dir.writeUInt16LE(32, b + 6); // bits per pixel
    dir.writeUInt32LE(p.data.length, b + 8); // size of data
    dir.writeUInt32LE(offset, b + 12); // offset of data
    offset += p.data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

const icoSizes = [16, 32, 48];
const icoPngs = [];
for (const size of icoSizes) {
  icoPngs.push({ size, data: await png(size, 0.82, null) });
}
writeFileSync(
  new URL("../apps/store-pos/app/favicon.ico", import.meta.url),
  buildIco(icoPngs)
);
console.log("wrote apps/store-pos/app/favicon.ico (16/32/48)");
