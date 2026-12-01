import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stubElement } from './stub-dom.js';
import { FIELDS, fieldShow, fieldText, fieldSnap } from '../src/fields.js';
import { nb } from './nb.js';
const useNum = (f) => (f.unit === '' ? 'use a number' : `use a number of ${f.unit}`);   // dimensionless: no unit to name
import { J } from './join.js';
import { NEEDS_SNAP, NEEDS_MARK } from './snap.js';

const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'index.template.html'), 'utf8');
const IDS = ['fig', 'controls', 'reset', 'from-link', 'status', 'f-readout', 'fgraph'];
for (const f of FIELDS) IDS.push(`${f.id}-slider`, `${f.id}-readout`, ...(f.snap ? [`${f.id}-zero`] : []), ...(f.mark ? [`${f.id}-mark`] : []));
let boots = 0;

// Runs src/app.js against a stub page, as the browser does on load: the module wires everything and draws once.
// Each call imports a fresh copy (the query string defeats the module cache).
async function boot(search) {
  const els = {};
  for (const id of IDS) els[id] = stubElement(id === 'fig' ? 'svg' : 'div');
  els['from-link'].hidden = true;
  globalThis.document = {
    title: '',
    getElementById: (id) => { assert.ok(els[id], `app.js looked up #${id}, which the stub page lacks`); return els[id]; },
    createElementNS: (ns, name) => stubElement(name)
  };
  globalThis.location = { search };
  els.fgraph.setAttribute('data-width', '600');           // the stub has no layout: the graph reads this width
  globalThis.window = stubElement('window');                // resize events
  await import(`../src/app.js?boot=${++boots}`);
  const texts = () => els.fig.children.filter(n => n.tag === 'text').map(n => n.textContent);
  const readout = (f) => els[`${f.id}-readout`].textContent;
  return { els, texts, readout };
}
const query = (pairs) => '?' + pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const other = (f) => (f.default === f.max ? f.min : f.max);

test('page load with no parameters: titled like the template, drawn, defaults in the controls, link note hidden', async () => {
  const { els, texts, readout } = await boot('');
  assert.equal(document.title, template.match(/<title>([^<]*)<\/title>/)[1], 'APP_TITLE and the template <title> must agree');
  assert.ok(texts().length >= 3, 'the figure has texts');
  for (const f of FIELDS) {
    assert.equal(readout(f), fieldShow(f, f.default), f.key);
    assert.equal(els[`${f.id}-slider`].value, String(f.default), f.key);
    assert.equal(els[`${f.id}-slider`].attrs['aria-valuetext'], f.unit === '' ? `${f.symbol} = ${fieldShow(f, f.default)}` : nb(`${fieldShow(f, f.default)}~${f.unitWord}`));
  }
  assert.equal(els['from-link'].hidden, true);
  assert.equal(els['from-link'].textContent, '');
});

test('page load with parameters: applied before the first draw, described in the note as text', async () => {
  const [a, b] = FIELDS;
  const pairs = [[a.key, String(other(a))]];
  if (b) pairs.push([b.key, 'abc']);
  const { els, readout } = await boot(query(pairs));
  assert.equal(readout(a), fieldShow(a, other(a)));
  if (b) assert.equal(readout(b), fieldShow(b, b.default), 'a rejected parameter leaves the default');
  assert.equal(els['from-link'].hidden, false);
  assert.equal(els['from-link'].textContent, nb(`From the link: ${a.symbol} = ${fieldShow(a, other(a))}${J(a.unit)}${a.unit}.`) +
    (b ? ` Ignored: ${b.symbol}=abc (${useNum(b)}).` : ''));
  assert.equal(els['from-link'].innerHTML, '', 'the note is written as text, never as markup');
});

test('a field with snap lights its zero label when a link sets it to 0, and only then', NEEDS_SNAP, async () => {
  for (const f of FIELDS.filter(g => g.snap)) {
    const lit = await boot(query([[f.key, '0']]));
    assert.equal(lit.els[`${f.id}-zero`].classList.contains('on'), true, f.key);
    const unlit = await boot('');
    assert.equal(unlit.els[`${f.id}-zero`].classList.contains('on'), f.default === 0, f.key);
  }
});

test('a field with mark lights its mark label when the slider sits on the marked value, and only then', NEEDS_MARK, async () => {
  for (const f of FIELDS.filter(g => g.mark)) {
    const on = await boot(query([[f.key, String(f.mark.value)]]));
    assert.equal(on.els[`${f.id}-mark`].classList.contains('on'), true, f.key);
    const off = await boot(query([[f.key, String(f.mark.value === f.max ? f.min : f.max)]]));
    assert.equal(off.els[`${f.id}-mark`].classList.contains('on'), false, f.key);
  }
});

test('a hostile parameter reaches the page only as text, capped at 40 characters', async () => {
  const bad = '<img src=x onerror=alert(1)>' + 'z'.repeat(60);
  const { els } = await boot(query([[FIELDS[0].key, bad]]));
  assert.equal(els['from-link'].innerHTML, '');
  assert.ok(els['from-link'].textContent.includes('<img src=x onerror=alert(1)>zzzzzzzzzzzz…'), els['from-link'].textContent);
});

test('each parameter on its own is applied, the others keep their defaults; unknown keys leave the note hidden', async () => {
  for (const f of FIELDS) {
    const b = await boot(query([[f.key, String(other(f))]]));
    for (const g of FIELDS) assert.equal(b.readout(g), fieldShow(g, g === f ? other(f) : g.default), `${f.key} -> ${g.key}`);
  }
  const f0 = FIELDS[0];
  const near = f0.min + f0.step * 0.4;
  const off = fieldShow(f0, near) !== fieldShow(f0, f0.min) ? near : f0.max + 5 * f0.step;   // off-grid, by an amount the decimals show
  const adj = await boot(query([[f0.key, String(off)]]));
  assert.ok(adj.els['from-link'].textContent.includes('Adjusted: '), adj.els['from-link'].textContent);
  assert.equal(adj.readout(FIELDS[0]), fieldShow(FIELDS[0], fieldSnap(FIELDS[0], off)));
  const none = await boot('?unknown=1');
  assert.equal(none.els['from-link'].hidden, true);
});

test('moving a slider or pressing reset redraws the figure and the controls', async () => {
  const { els, texts, readout } = await boot('');
  // The figure carries no numbers: compare its drawing (every element's attributes), not just its texts.
  const drawing = () => JSON.stringify(els.fig.children.map(n => [n.attrs, n.children.map(c => c.attrs)]));
  const before = { drawing: drawing() };
  for (const f of FIELDS) {
    els[`${f.id}-slider`].value = String(other(f));
    els[`${f.id}-slider`].fire('input');
    assert.equal(readout(f), fieldShow(f, other(f)), f.key);
  }
  assert.notEqual(drawing(), before.drawing, 'the figure changed');
  els.reset.fire('click');
  for (const f of FIELDS) assert.equal(readout(f), fieldShow(f, f.default), f.key);
  assert.equal(drawing(), before.drawing, 'reset redraws the default figure');
});

test('the example link text in the template names the values its URL sets', () => {
  const m = template.match(/<a id="example-link"[^>]*href="\?([^"]*)"[^>]*>([^<]*)</);
  assert.ok(m, 'no <a id="example-link" href="?...">');
  const params = new URLSearchParams(m[1].replace(/&amp;/g, '&'));
  const shown = m[2].replace(/&nbsp;/g, nb('~'));
  for (const f of FIELDS) {
    if (params.get(f.key) === null) continue;
    const v = fieldSnap(f, Number(params.get(f.key)));
    assert.ok(shown.includes(`${f.symbol} = ` + fieldText(f, v)), `the link text lacks "${f.symbol} = ${fieldText(f, v)}": ${shown}`);
  }
});

// ---- friction: graph, motion, presets that slide, reset to the link's values ---------------------------------------
const kids = (el, cls) => el.children.filter(n => (n.attrs.class || '').split(' ').includes(cls));
test('graph-on-load: one current point and one trace dot (the loaded state), the muN label; status at rest', async () => {
  const { els } = await boot('');
  assert.equal(kids(els.fgraph, 'cur').length, 1);
  assert.equal(kids(els.fgraph, 'dot').length, 1);
  assert.equal(kids(els.fgraph, 'mun-label')[0].textContent, nb('μN = 39.2~N'));
  assert.equal(kids(els.fgraph, 'ylab')[0].textContent, 'f (N)');
  assert.equal(els['f-readout'].textContent, '25.0');
  assert.equal(els.status.textContent, 'At rest');
});

test('trace-grows: each new tension adds a static dot on the f = T line', async () => {
  const { els } = await boot('');
  for (const v of ['10', '20', '30']) { els['tension-slider'].value = v; els['tension-slider'].fire('input'); }
  const dots = kids(els.fgraph, 'dot');
  assert.equal(dots.length, 4);
  for (const d of dots) assert.ok(d.attrs.class.includes('static'));
  assert.equal(Number(dots[3].attrs.cx), 300); assert.equal(Number(dots[3].attrs.cy), 60);
});

test('reset-clears-trace: Reset leaves only the reset state', async () => {
  const { els } = await boot('');
  for (const v of ['10', '20']) { els['tension-slider'].value = v; els['tension-slider'].fire('input'); }
  els.reset.fire('click');
  assert.equal(kids(els.fgraph, 'dot').length, 1);
});


test('preset-slide-trace: a link beyond the band draws a kinetic dot; at the wall the current point shows f = 39.2 N but adds no dot', async () => {
  const { els } = await boot('?t=50');
  globalThis.__friction.settle();
  const dots = kids(els.fgraph, 'dot');
  assert.equal(dots.length, 1);
  assert.ok(dots[0].attrs.class.includes('kinetic'));
  const cur = kids(els.fgraph, 'cur')[0];
  assert.ok(cur.attrs.class.includes('static'));
  assert.ok(Math.abs(Number(cur.attrs.cy) - (9 + 102 * (1 - 39.24 / 60))) < 1e-6);
  els['tension-slider'].value = '60'; els['tension-slider'].fire('input');
  assert.equal(kids(els.fgraph, 'dot').length, 1, 'dragging T at the wall draws no flat line');
});

test('resize-remeasures: a narrower graph redraws on its new width', async () => {
  const { els } = await boot('');
  assert.equal(Number(kids(els.fgraph, 'cur')[0].attrs.cx), 250);
  els.fgraph.setAttribute('data-width', '300');
  globalThis.window.fire('resize');
  assert.equal(Number(kids(els.fgraph, 'cur')[0].attrs.cx), 125);
});

test('the pinned tension lights the muN label', async () => {
  const { els } = await boot('?t=39');
  assert.ok(kids(els.fgraph, 'mun-label')[0].attrs.class.includes('on'));
});

test('preset-beyond-band-slides: a link with T past mu N loads sliding, and settles against wall C', async () => {
  const { els } = await boot('?t=50');
  assert.equal(els.status.textContent, 'Slipping — kinetic friction μₖN');
  globalThis.__friction.settle();
  assert.equal(els.status.textContent, 'Hit wall C: replaying');
});

test('reset-after-preset: reset returns to the link\'s values and starts the slide again from the start', async () => {
  const { els, readout } = await boot('?t=50');
  globalThis.__friction.settle();
  els['tension-slider'].value = '10';
  els['tension-slider'].fire('input');
  els.reset.fire('click');
  assert.equal(readout(FIELDS[0]), '50.0');
  assert.equal(els.status.textContent, 'Slipping — kinetic friction μₖN');
});


test('kinetic friction hidden until T > muN: no mu_k N line at rest; line while sliding hard; lowering T mid-slide hides it and adds no dot', async () => {
  const quiet = await boot('');
  assert.equal(kids(quiet.els.fgraph, 'muk').length, 0); assert.equal(kids(quiet.els.fgraph, 'muk-label').length, 0);
  const { els } = await boot('?t=50');
  assert.equal(kids(els.fgraph, 'muk').length, 1);
  const before = kids(els.fgraph, 'dot').length;
  els['tension-slider'].value = '35'; els['tension-slider'].fire('input');
  assert.equal(els.status.textContent, 'Slipping — kinetic friction μₖN', 'B still slides');
  assert.equal(kids(els.fgraph, 'muk').length, 0);
  assert.equal(kids(els.fgraph, 'dot').length, before);
});

// ---- replay at wall C, the hold, Reset, aria-busy, the trace across replays (simplified variant) --------------------
let raf = [], clock = 0;
globalThis.requestAnimationFrame = (cb) => { raf.push(cb); return raf.length; };
function frames(n, ms = 1000 / 60) { for (let i = 0; i < n; i++) { clock += ms; const cbs = raf.splice(0); for (const cb of cbs) cb(clock); } }
const setT = (els, v) => { els['tension-slider'].value = String(v); els['tension-slider'].fire('input'); };
const dots = (els) => kids(els.fgraph, 'dot').length;

test('replay: at the wall the block holds 1.5 s, then slides again from the start with T unchanged', async () => {
  raf = [];
  const { els } = await boot('?t=50');
  let n = 0;
  while (els.status.textContent !== 'Hit wall C: replaying' && n++ < 1000) frames(1);
  frames(80); assert.equal(els.status.textContent, 'Hit wall C: replaying');
  frames(15); assert.equal(els.status.textContent, 'Slipping — kinetic friction μₖN');
});

test('trace-replay: twenty replays add no dots (the same points again); Reset clears the trace', async () => {
  raf = [];
  const { els } = await boot('?t=50');
  let n = 0;
  while (els.status.textContent !== 'Hit wall C: replaying' && n++ < 1000) frames(1);
  const after1 = dots(els);
  assert.ok(after1 >= 1);
  frames(20 * 200);                                        // many cycles of slide + hold
  assert.equal(dots(els), after1);
  els.reset.fire('click');
  assert.ok(dots(els) <= 1, 'Reset leaves at most the reset state');
});

test('endpoint-always-resets: changing T while B holds at the wall does not stop the auto-reset (Todd)', async () => {
  raf = [];
  const { els } = await boot('?t=50');
  globalThis.__friction.settle();
  setT(els, 30);
  assert.equal(els.status.textContent, 'Hit wall C: replaying');
  frames(120);
  assert.equal(els.status.textContent, 'At rest');
  setT(els, 50); globalThis.__friction.settle();
  els.reset.fire('click'); frames(5);
  assert.equal(els.status.textContent, 'Slipping — kinetic friction μₖN', 'T back to the link value 50 N: it slides from the start');
});

test('quiet while moving: the status is aria-busy while sliding or holding, not at rest', async () => {
  raf = [];
  const { els } = await boot('?t=50');
  assert.equal(els.status.attrs['aria-busy'], 'true');
  globalThis.__friction.settle(); assert.equal(els.status.attrs['aria-busy'], 'true');   // holding at the wall
  setT(els, 20); assert.equal(els.status.attrs['aria-busy'], 'true', 'still holding: the auto-reset is coming');
  frames(120); assert.equal(els.status.attrs['aria-busy'], 'false');   // back at the start, at rest
});
