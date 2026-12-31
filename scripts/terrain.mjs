// Usage from project root: node scripts/terrain.mjs sky.hdr grass.jpg
// Sources and license in docs/RONDO.md. Requires ImageMagick.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { FloatType, DataUtils } from "three";

const [, , sky, lawn] = process.argv;
const bytes = Uint8Array.from(readFileSync(sky));
const { data, width, height } = new HDRLoader().setDataType(FloatType).parse(bytes.buffer);
if (width !== 1024 || height !== 512) throw Error("Expected 1K panorama");
const out = new DataView(new ArrayBuffer(256 * 128 * 8));
for (let y = 0; y < 128; y++) {
  for (let x = 0; x < 256; x++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          sum += data[4 * ((y * 4 + i) * width + 4 * x + j) + c];
        }
      }
      out.setUint16(8 * (y * 256 + x) + c * 2, DataUtils.toHalfFloat(sum / 16), true);
    }
  }
}
writeFileSync("src/terrain/sky.bin", out);
execFileSync("convert", [lawn, "-resize", "512x512", "-colorspace", "gray", "-depth", "8", "gray:src/terrain/grass.bin"]);
