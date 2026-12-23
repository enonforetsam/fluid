import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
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

test("the house mix names real looks, real styles, and leaves finished looks alone", async () => {
  const sandbox = {};
  vm.runInNewContext(await readFile(SITE + "dither-mix.js", "utf8"), { window: sandbox });
  const mix = sandbox.FLUID_DITHER_MIX;
  const catalogue = JSON.parse(await readFile(SITE + "catalogue.json", "utf8"));
  const looks = new Map(catalogue.looks.map((look) => [look.id, look]));
  const ids = Object.keys(mix);
  assert.ok(ids.length >= 8 && ids.length < catalogue.looks.length / 2, "a mix, not everything");
  for (const [id, style] of Object.entries(mix)) {
    const look = looks.get(id);
    assert.ok(look, `unknown look ${id}`);
    assert.ok(DITHER_STYLES.includes(style), `unknown style ${style}`);
    // Paint, metal, paper and print looks are the point of those looks; they stay as designed.
    assert.ok(!["paint-paper", "surfaces-street", "print-pixels"].includes(look.collection), id);
  }
  // The Studio opens these looks as dithers. The homepage shows every background as designed,
  // because that is what the embed draws.
  assert.match(await readFile(SITE + "studio.html", "utf8"), /<script src="dither-mix\.js"><\/script>/);
  assert.ok(!(await readFile(SITE + "index.html", "utf8")).includes("dither-mix.js"));
});

test("the docked studio layout is scoped to wide screens and never touches embeds", async () => {
  const studio = await readFile(SITE + "studio.html", "utf8");
  assert.match(studio, /<style id="studioDockStyles">/);
  assert.ok(studio.includes("matchMedia('(min-width:1100px) and (min-height:560px)')"), "dock breakpoint");
  assert.ok(studio.includes("if (root.classList.contains('embed')){ return; }"), "embeds keep the bare canvas");
  assert.ok(!studio.includes("dockPresent") && !studio.includes("studio-present"), "no panel-free Present view on wide screens");
  // Every docked rule is behind the class the script sets, so phones and Present mode are unchanged.
  const css = studio.slice(studio.indexOf('<style id="studioDockStyles">'), studio.indexOf("</style>", studio.indexOf('<style id="studioDockStyles">')));
  for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, "").split("}")) {
    const selector = rule.split("{")[0].trim();
    if (!selector || selector.startsWith("@media") || selector.startsWith("<style")) continue;
    for (const part of selector.split(",")) {
      const s = part.trim().replace(/^@media[^{]*\{/, "").trim();
      if (!s) continue;
      assert.ok(/html\.studio-dock|^\.dockBtn|^\.dockFrameLabel|^#studioGlobalNav \.dockStatus/.test(s), `unscoped docked rule: ${s}`);
    }
  }
});

test("dithering lives in the Studio: /dither redirects, the mode exists, and scatter export uses dither-core", async () => {
  const redirect = await readFile(SITE + "dither.html", "utf8");
  assert.match(redirect, /url=studio\.html\?mode=dither/);
  assert.match(redirect, /location\.replace\('studio\.html\?mode=dither'/);
  const bridge = await readFile(SITE + "studio-bridge.js", "utf8");
  assert.match(bridge, /text\|logo\|photo\|camera\|dither/);
  const studio = await readFile(SITE + "studio.html", "utf8");
  assert.ok(studio.includes("mode==='dither'"), "dither start mode");
  assert.ok(studio.includes("import('./dither-core.js')"), "scatter export loads the shared core");
  assert.ok(studio.includes("uniform vec3  u_photoAdj;"), "photo brightness, contrast and invert");
  for (const value of ["floyd", "atkinson", "jarvis", "stucki", "burkes", "sierra", "threshold"]) {
    assert.ok(studio.includes(`<option value="${value}">`), value);
  }
  for (const page of ["index.html", "photo.html", "backgrounds.html", "developers.html", "studio.html"]) {
    assert.ok(!(await readFile(SITE + page, "utf8")).includes("dither.html"), `${page} still links the old page`);
  }
});
