import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const svg = readFileSync(resolve(root, "public", "gemini-svg.svg"));
const sizes = [16, 32, 48, 128];

for (const size of sizes) {
  const png = await sharp(svg).resize(size, size).png().toBuffer();
  writeFileSync(resolve(root, "public", `icon-${size}.png`), png);
  console.log(`Generated icon-${size}.png`);
}
