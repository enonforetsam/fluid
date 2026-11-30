import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseShareHash } from "../site/vendor/fluid-core/src/hash.js";
import { DITHER_STYLES, SCREENS } from "../site/vendor/fluid-core/src/generated/data.js";
import { FSRC } from "../site/vendor/fluid-core/src/generated/shader.js";

const SITE = fileURLToPath(new URL("../site/", import.meta.url));
// A dither piece: screen 3 at slot [15], the dither code at slot [19].
const link = (code) => `#p=0.4,2,3.5,0.03,1,10,0,0,30,0.8,0.85,1,0,0,0,3,0,0,0,${code}`;

test("the dither screen has nine named styles", () => {
  assert.equal(SCREENS[3], "dither");
  assert.deepEqual(DITHER_STYLES, ["fine", "classic", "chunky", "halftone", "dots", "lines", "diagonal", "hatch", "grain"]);
});

test("share-link slot 19 carries the dither style and ink count", () => {
  for (const [code, style, inks] of [[0, 0, 2], [3, 3, 2], [13, 3, 3], [28, 8, 4], [20, 0, 4]]) {
    const params = parseShareHash(link(code));
    assert.equal(params.screen, 3);
    assert.equal(params.ditherStyle, style, `style for ${code}`);
    assert.equal(params.inks, inks, `inks for ${code}`);
  }
});

test("links made before dither styles still mean fine, two inks", () => {
  const short = parseShareHash("#p=0.4,2,3.5,0.03,1,10,0,0,30,0.8,0.85,1");
  assert.equal(short.ditherStyle, 0);
  assert.equal(short.inks, 2);
  const reserved = parseShareHash(link(0));
  assert.equal(reserved.ditherStyle, 0);
  assert.equal(reserved.inks, 2);
});

test("malformed dither codes clamp to a real style and ink count", () => {
  for (const code of [99, 49, -4, 9]) {
    const params = parseShareHash(link(code));
    assert.ok(params.ditherStyle >= 0 && params.ditherStyle < DITHER_STYLES.length, String(code));
    assert.ok(params.inks >= 2 && params.inks <= 4, String(code));
  }
});

test("the Studio and the bundled core share the same dither shader code", async () => {
  const studio = await readFile(SITE + "studio.html", "utf8");
  const lines = studio.split("\n");
  const start = lines.findIndex((line) => line.includes("/* dither styles: one threshold in 0..1 per dither cell q."));
  const end = lines.findIndex((line, index) => index > start && line.trim() === "'}',");
  assert.ok(start > 0 && end > start);
  // Each Studio shader line is one single-quoted array entry; the core stores them joined.
  const block = lines.slice(start, end + 1).map((line) => line.trim().replace(/^'/, "").replace(/',$/, "")).join("\n");
  assert.ok(FSRC.includes(block), "ditherThreshold differs between studio.html and fluid-core");
  for (const text of ["uniform float u_ditherStyle;", "uniform float u_ditherInks;", "float dt = ditherThreshold(floor(gl_FragCoord.xy / cd));"]) {
    assert.ok(FSRC.includes(text), text);
    assert.ok(studio.includes(text), text);
  }
});
