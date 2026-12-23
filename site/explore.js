import { COLLECTIONS, LOOKS } from './catalogue.js';
import { createFluid } from './vendor/fluid-core/src/index.js';

/* The homepage wears one background at a time. Pointing at another previews it on the page
   itself; choosing it keeps it and rewrites the embed code. */
const $ = id => document.getElementById(id);
const lookById = new Map(LOOKS.map(look => [look.id, look]));
const collectionById = new Map(COLLECTIONS.map(collection => [collection.id, collection]));
// "Try another" walks one featured look per collection at a time, then everything else.
const tour = [];
for (let pick = 0; pick < 4; pick += 1) for (const collection of COLLECTIONS) if (collection.featured[pick]) tour.push(collection.featured[pick]);
for (const look of LOOKS) if (!tour.includes(look.id)) tour.push(look.id);

const FADE_MS = 450;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const canHover = matchMedia('(hover: hover)').matches;
let motion = !reduce.matches;
let worn = lookById.get('bloom') || LOOKS[0];
let preview = null;
let blur = 0;
let dim = 0.3;
let selection = 'all';
let query = '';

function title(look) { return look.humanTitle || look.name; }
function collectionName(look) { return collectionById.get(look.collection)?.name || 'Fluid'; }
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
function studioUrl(look) {
  // dither=off: the Studio opens the look as it is drawn here, not in the house dither mix.
  return `studio.html?${new URLSearchParams({ look: look.id, seed: String(look.seed ?? 42), dither: 'off' })}`;
}

/* ---------- the page background: two layers, so one look can fade into the next ---------- */
const layers = [node('div'), node('div')];
$('pageBgArt').append(...layers);
const arts = [null, null];
const hashes = new Map();
let front = 0;
let shown = null;
let swapTimer = 0;
let live = true;

function params(look) { return { look: look.name, seed: look.seed ?? 42, paused: !motion }; }
function rememberHash(look, art) {
  if (hashes.has(look.id)) return;
  const slots = art.shareUrl('', false).replace(/^#p=/, '').split(',');
  slots[11] = '1.7778'; // the studio's frame shape; a full-page background ignores it
  hashes.set(look.id, slots.join(','));
}
function showStill(look) {
  layers[1].dataset.shown = 'false';
  layers[0].style.backgroundImage = `url("${look.thumbnail}")`;
  layers[0].dataset.shown = 'true';
}
function paint(look) {
  if (shown === look.id) return;
  if (!live) { showStill(look); shown = look.id; return; }
  const back = front;
  const next = 1 - front;
  try {
    if (arts[next]) arts[next].set(params(look)); else arts[next] = createFluid(layers[next], params(look));
    rememberHash(look, arts[next]);
  } catch {
    // No WebGL here: the stills stand in, and the embed's own fallback covers real visitors.
    live = false;
    arts.forEach(art => { try { art?.destroy(); } catch { /* already gone */ } });
    layers.forEach(layer => layer.replaceChildren());
    $('motionToggle').hidden = true;
    showStill(look); shown = look.id;
    return;
  }
  clearTimeout(swapTimer);
  const incoming = layers[next];
  const outgoing = layers[back];
  outgoing.style.transition = 'none'; outgoing.dataset.shown = 'true'; outgoing.style.zIndex = '1';
  incoming.style.transition = 'none'; incoming.dataset.shown = 'false'; incoming.style.zIndex = '2';
  void incoming.offsetWidth; // start the fade from fully clear
  incoming.style.transition = ''; outgoing.style.transition = '';
  incoming.dataset.shown = 'true';
  if (motion) arts[next].play(); else arts[next].pause();
  front = next; shown = look.id;
  swapTimer = setTimeout(() => { outgoing.dataset.shown = 'false'; arts[back]?.pause(); }, FADE_MS + 60);
}

/* ---------- the embed code ---------- */
function snippet() {
  const hash = hashes.get(worn.id);
  let attrs = ` fixed base="${new URL('studio.html', location.href).href}"`;
  if (hash) attrs += ` hash="#p=${hash}"`;
  if (blur > 0) attrs += ` blur="${blur}"`;
  if (dim > 0) attrs += ` dim="${dim}"`;
  return `<script src="${new URL('vendor/studio-assets/fluid-bg.iife.js', location.href).href}"></script>\n` +
    `<fluid-bg${attrs}></fluid-bg>\n` +
    '<style>html, body { background: transparent }</style>';
}
function builderUrl() {
  const search = new URLSearchParams({ look: worn.id, blur: String(blur), dim: String(dim) });
  const hash = hashes.get(worn.id);
  if (hash) search.set('p', hash);
  return `backgrounds.html?${search}`;
}
async function copyCode(button) {
  const label = button.textContent;
  let copied = false;
  try { await navigator.clipboard.writeText(snippet()); copied = true; } catch { /* blocked: fall back to selecting it */ }
  if (!copied) {
    const range = document.createRange(); range.selectNodeContents($('code'));
    const picked = getSelection(); picked.removeAllRanges(); picked.addRange(range);
  }
  $('codeStatus').textContent = copied ? `Copied ${title(worn)}. Paste it anywhere in your page.` : 'The code is selected. Copy it with your keyboard.';
  button.textContent = copied ? 'Copied' : 'Select and copy';
  setTimeout(() => { button.textContent = label; }, 1600);
}

/* ---------- what the page says about itself ---------- */
function syncWindow() {
  const look = preview || worn;
  const previewing = !!preview && preview !== worn;
  $('windowState').textContent = previewing ? 'PREVIEWING' : 'WEARING';
  $('windowName').textContent = title(look);
  $('windowDescription').textContent = previewing ? `${collectionName(look)}. Click to keep it.` : `${collectionName(look)}. ${look.description.replace(/\.$/, '')}.`;
  document.querySelector('.wall-window-actions').hidden = previewing;
}
function syncCode() {
  $('code').textContent = snippet();
  $('builderLink').href = $('nextPreview').href = builderUrl();
}
function syncWorn() {
  for (const id of ['wearName', 'panelName', 'barName']) $(id).textContent = title(worn);
  $('panelCollection').textContent = collectionName(worn);
  $('windowStudio').href = $('nextStudio').href = studioUrl(worn);
  document.querySelectorAll('.bg-card').forEach(card => card.setAttribute('aria-pressed', String(card.dataset.look === worn.id)));
  syncCode(); syncWindow(); syncLocation();
}
function show() { paint(preview || worn); syncWindow(); }
function wear(look) {
  worn = look; preview = null;
  show(); syncWorn();
  $('codeStatus').textContent = `${title(look)} is on the page. Three lines of HTML put it on yours.`;
}

let hoverTimer = 0;
function startPreview(look) { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => { preview = look; show(); }, 110); }
function endPreview() { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => { preview = null; show(); }, 180); }

/* ---------- the wall ---------- */
function drawChips() {
  const chips = [['all', `All ${LOOKS.length}`], ...COLLECTIONS.map(collection => [collection.id, collection.name])];
  $('collectionChips').replaceChildren(...chips.map(([id, label]) => {
    const chip = node('button', 'filter-chip', label);
    chip.type = 'button'; chip.dataset.collection = id;
    chip.addEventListener('click', () => { selection = id; syncLocation(); renderLooks(); });
    return chip;
  }));
}
function renderLooks() {
  const normalized = query.trim().toLocaleLowerCase();
  let results = LOOKS.filter(look => selection === 'all' || look.collection === selection);
  if (normalized) results = results.filter(look => [look.name, look.humanTitle, look.description, look.params?.material, look.params?.substrate, look.params?.field, collectionName(look), ...(look.tags || [])].join(' ').toLocaleLowerCase().includes(normalized));
  $('resultCount').textContent = `${results.length} ${results.length === 1 ? 'background' : 'backgrounds'}`;
  document.querySelectorAll('#collectionChips .filter-chip').forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.collection === selection)));
  const fragment = document.createDocumentFragment();
  results.forEach(look => {
    const card = node('button', 'bg-card'); card.type = 'button'; card.dataset.look = look.id;
    card.setAttribute('aria-pressed', String(look.id === worn.id));
    const art = node('span', 'bg-card-art');
    const img = node('img'); img.src = look.thumbnail; img.alt = ''; img.width = 800; img.height = 500; img.loading = 'lazy'; img.decoding = 'async';
    art.append(img, node('span', 'bg-card-state', 'On this page'));
    const label = node('span', 'bg-card-title');
    label.append(node('strong', '', title(look)), node('span', '', collectionName(look)));
    card.append(art, label);
    card.addEventListener('click', () => wear(look));
    if (canHover) { card.addEventListener('pointerenter', () => startPreview(look)); card.addEventListener('pointerleave', endPreview); }
    card.addEventListener('focus', () => { if (card.matches(':focus-visible')) startPreview(look); });
    card.addEventListener('blur', endPreview);
    fragment.append(card);
  });
  $('lookGrid').replaceChildren(fragment);
  $('emptyState').hidden = results.length > 0;
}

/* ---------- address bar: a shared link keeps the background and the filter ---------- */
function syncLocation() {
  const url = new URL(location.href);
  for (const key of ['bg', 'collection', 'view', 'q']) url.searchParams.delete(key);
  if (worn.id !== 'bloom') url.searchParams.set('bg', worn.id);
  if (collectionById.has(selection)) url.searchParams.set('collection', selection);
  if (query.trim()) url.searchParams.set('q', query.trim());
  history.replaceState(null, '', url);
}
function readLocation() {
  const search = new URLSearchParams(location.search);
  worn = lookById.get(search.get('bg')) || worn;
  selection = collectionById.has(search.get('collection')) ? search.get('collection') : 'all';
  query = search.get('q') || ''; $('searchLooks').value = query;
}

/* ---------- controls ---------- */
function setTune() {
  $('pageBg').style.setProperty('--bg-blur', `${blur}px`);
  $('pageBg').style.setProperty('--bg-dim', String(dim));
  $('blurOut').textContent = String(blur); $('dimOut').textContent = String(dim);
  syncCode();
}
function setMotion(enabled) {
  motion = enabled;
  $('motionToggle').setAttribute('aria-pressed', String(!motion));
  $('motionToggle').setAttribute('aria-label', motion ? 'Pause the background' : 'Play the background');
  $('motionSymbol').textContent = motion ? 'Ⅱ' : '▷'; $('motionLabel').textContent = motion ? 'Pause' : 'Play';
  if (motion) arts[front]?.play(); else arts.forEach(art => art?.pause());
}
$('blur').addEventListener('input', event => { blur = parseInt(event.target.value, 10) || 0; setTune(); });
$('dim').addEventListener('input', event => { dim = Math.round(parseFloat(event.target.value) * 100) / 100 || 0; setTune(); });
$('wearNext').addEventListener('click', () => wear(lookById.get(tour[(tour.indexOf(worn.id) + 1) % tour.length])));
for (const id of ['copyCode', 'windowCopy', 'barCopy']) $(id).addEventListener('click', event => copyCode(event.currentTarget));
$('motionToggle').addEventListener('click', () => setMotion(!motion));
$('searchLooks').addEventListener('input', event => { query = event.target.value; syncLocation(); renderLooks(); });
$('clearSearch').addEventListener('click', () => { selection = 'all'; query = ''; $('searchLooks').value = ''; syncLocation(); renderLooks(); $('searchLooks').focus(); });
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) && !event.target.isContentEditable) { event.preventDefault(); $('searchLooks').focus(); }
});
reduce.addEventListener('change', event => setMotion(!event.matches));
window.addEventListener('popstate', () => { readLocation(); renderLooks(); wear(worn); });
window.addEventListener('pagehide', event => { if (!event.persisted) arts.forEach(art => art?.destroy()); });
if ('IntersectionObserver' in window) {
  // On narrow screens the name and the copy button follow you down the wall.
  new IntersectionObserver(entries => { $('wearBar').hidden = !entries.some(entry => entry.isIntersecting); }, { rootMargin: '-40% 0px -20% 0px' }).observe($('looks'));
}
if (!canHover) $('wallHint').textContent = 'Tap a background to put it on this page.';

readLocation();
// The still stands in until the first live frame is ready, and stays if there is no WebGL.
$('pageBgArt').style.backgroundImage = `url("${worn.thumbnail}")`;
drawChips(); renderLooks(); setMotion(motion); setTune(); show(); syncWorn();
