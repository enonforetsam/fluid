import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { SITE_FILES } from '../scripts/build-site.mjs';
import { parseShareHash } from '../site/vendor/fluid-core/src/hash.js';

const SITE = new URL('../site/', import.meta.url);
const read = (name) => readFile(new URL(name, SITE), 'utf8');

test('the homepage is about backgrounds: it wears one, lists the rest, and shows the embed code', async () => {
  const html = await read('index.html');
  assert.match(html, /<title>Fluid — live backgrounds for your website<\/title>/);
  for (const id of ['pageBgArt', 'pageBgDim', 'wearName', 'wearNext', 'blur', 'dim', 'code', 'copyCode', 'builderLink', 'looks', 'collections', 'lookGrid', 'motionToggle']) {
    assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
  }
  // A still stands in before the first live frame, without JavaScript and without WebGL.
  assert.ok(html.includes('assets/look-thumbnails/bloom.webp'));
  for (const link of ['href="backgrounds.html"', 'href="studio.html"', 'href="developers.html"']) assert.ok(html.includes(link), link);
  // Side paths are still in the Studio; the homepage no longer sends people to them.
  for (const gone of ['photo.html', 'mode=camera', 'mode=text', 'mode=photo', 'mode=dither', 'pixelHero', 'ditherToggle', 'creation-paths', 'make-card']) {
    assert.ok(!html.includes(gone), `${gone} is still on the homepage`);
  }
});

test('the homepage script draws one live look and writes the fluid-bg code for it', async () => {
  const js = await read('explore.js');
  assert.ok(js.includes("from './vendor/fluid-core/src/index.js'"));
  assert.ok(js.includes('<fluid-bg${attrs}></fluid-bg>'), 'the code is the fluid-bg element');
  assert.ok(js.includes("shareUrl('', false)"), 'the hash comes from the look being drawn');
  assert.ok(js.includes("dither: 'off'"), 'the Studio opens the look as it is drawn here');
  assert.ok(js.includes("matchMedia('(prefers-reduced-motion: reduce)')"));
  for (const gone of ['dither-mode', 'pixel-hero', 'FLUID_DITHER_MIX']) assert.ok(!js.includes(gone), gone);
});

test('retired homepage modules are not packaged and every page shares one navigation', async () => {
  for (const name of ['pixel-hero.js', 'pixel-hero-points.js', 'dither-mode.js', 'assets/fluid-pixels.svg']) {
    assert.ok(!SITE_FILES.includes(name), name);
  }
  for (const page of ['index.html', 'developers.html', 'photo.html']) {
    const html = await read(page);
    assert.match(html, /<a href="(?:\.\/)?index\.html"(?: aria-current="page")?>Backgrounds<\/a>/, page);
    assert.ok(!/>Explore<\/a>/.test(html), `${page} still says Explore`);
  }
});

test('the page preview takes a chosen look only as numeric share slots and a plain id', async () => {
  const html = await read('backgrounds.html');
  assert.ok(html.includes('/^-?\\d[\\d.,-]{20,400}$/.test(slots)'), 'slot check');
  assert.ok(html.includes('/^[a-z0-9-]{1,40}$/.test(id)'), 'id check');
  const slots = /^-?\d[\d.,-]{20,400}$/;
  const monsoon = '0.18,1.2,4,0.015,1,10,0,8,42,0.8,0.85,1.7778,0,0,24,0,0,0,0,0,1588054,5471377,11581870,15851450,0,0,0,0,7,0,100,0,0,0,2,0,0,0,10';
  assert.ok(slots.test(monsoon));
  for (const bad of ['', '1,2,3', `${monsoon}"><script>alert(1)</script>`, `${monsoon} onload=x`, 'javascript:alert(1),1,1,1,1,1,1,1,1,1,1,1']) {
    assert.ok(!slots.test(bad), bad);
  }
  // What the homepage hands over is a real piece: fluid-core reads it back.
  const piece = parseShareHash(`#p=${monsoon}`);
  assert.equal(piece.seed, 42);
  assert.equal(piece.field, 24);
  assert.equal(piece.material, 7);
  assert.equal(piece.substrate, 2);
  assert.ok(html.includes("'hash=\"' + LOOK.hash + '\"'"), 'the copied code carries the hash');
});
