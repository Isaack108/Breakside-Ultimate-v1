'use strict';
// The design system's rules that can be worked out from the files: contrast in both themes,
// pillar colors that color-blind players can tell apart, one place for every value, and a
// pillar's color never without its icon and name. `npm run check:screens` checks the rest on
// the drawn screens.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const uncss = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const unjs = js => js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const scripts = fs.readdirSync(path.join(ROOT, 'js'), { recursive: true }).filter(f => f.endsWith('.js')).sort().map(f => 'js/' + f.split(path.sep).join('/'));
const page = read('breakside.html'), system = uncss(read('css/system.css')), tokens = uncss(read('css/tokens.css'));
const pageStyle = uncss(page.match(/<style>([\s\S]*?)<\/style>/)[1]);

const rules = css => Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g), m => [m[1].trim(), m[2]]);

const LIGHT = ':root[data-theme="light"]';
const colorsIn = css => Object.fromEntries(Array.from(css.matchAll(/--([\w-]+): (#[0-9A-F]{6});/g), m => [m[1], m[2]]));
const dark = colorsIn(tokens.slice(tokens.indexOf(':root {'), tokens.indexOf(LIGHT)));
const THEMES = { dark, light: Object.assign({}, dark, colorsIn(tokens.slice(tokens.indexOf(LIGHT)))) };
const BACKGROUNDS = ['bg', 'surface', 'raised'];
const PILLARS = ['red', 'orange', 'prevention', 'green', 'blue', 'skill'];

// ---------- color sums ----------
const linear = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
function contrast(a, b){   // WCAG 2.2
  const [hi, lo] = [luminance(linear(a)), luminance(linear(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// Machado, Oliveira and Fernandes (2009), full strength, on linear RGB: the ones Chrome uses too.
const SIGHTS = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'red-blind': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'green-blind': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'blue-blind': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]
};
const seen = (hex, sight) => { const c = linear(hex); return SIGHTS[sight].map(row => Math.min(1, Math.max(0, row[0] * c[0] + row[1] * c[1] + row[2] * c[2]))); };
function lab([r, g, b]){
  const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b), z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
// CIEDE2000: how different two colors look. About 2 is the least anyone notices side by side.
function difference([L1, a1, b1], [L2, a2, b2]){
  const rad = Math.PI / 180, c = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, g = 0.5 * (1 - Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7)));
  const x1 = a1 * (1 + g), x2 = a2 * (1 + g), C1 = Math.hypot(x1, b1), C2 = Math.hypot(x2, b2), angle = (y, x) => x || y ? (Math.atan2(y, x) / rad + 360) % 360 : 0;
  const h1 = angle(b1, x1), h2 = angle(b2, x2), none = C1 * C2 === 0;
  let dh = none ? 0 : h2 - h1, h = h1 + h2;
  if(dh > 180) dh -= 360; else if(dh < -180) dh += 360;
  if(!none){ if(Math.abs(h1 - h2) > 180) h += h < 360 ? 360 : -360; h /= 2; }
  const l = (L1 + L2) / 2, C = (C1 + C2) / 2, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * rad);
  const t = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad) + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad);
  const sl = (L2 - L1) / (1 + 0.015 * (l - 50) ** 2 / Math.sqrt(20 + (l - 50) ** 2)), sc = (C2 - C1) / (1 + 0.045 * C), sh = dH / (1 + 0.015 * C * t);
  const turn = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
  return Math.sqrt(sl ** 2 + sc ** 2 + sh ** 2 + turn * sc * sh);
}
const apart = (a, b, sight) => difference(lab(seen(a, sight)), lab(seen(b, sight)));

test('the color sums match known values', () => {
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
  // From the CIEDE2000 test data (Sharma, Wu and Dalal, 2005)
  assert.equal(difference([50, 2.6772, -79.7751], [50, 0, -82.7485]).toFixed(4), '2.0425');
  assert.equal(difference([50, 2.5, 0], [73, 25, -18]).toFixed(4), '27.1492');
});

test('all text passes WCAG AA on every background, in both themes', () => {
  for(const [theme, c] of Object.entries(THEMES)){
    for(const back of BACKGROUNDS) for(const text of ['ink', 'dim', 'accent', 'alert']){
      assert.ok(contrast(c[text], c[back]) >= 4.5, theme + ': ' + text + ' on ' + back + ' is ' + contrast(c[text], c[back]).toFixed(2));
    }
    assert.ok(contrast(c['on-accent'], c.accent) >= 4.5, theme + ': on-accent on accent');
    // Safety notes are read outdoors, so they get AAA.
    for(const back of BACKGROUNDS) assert.ok(contrast(c.ink, c[back]) >= 7, theme + ': ink on ' + back);
  }
});

test('icons and the edges of controls have the 3:1 that WCAG AA asks', () => {
  for(const [theme, c] of Object.entries(THEMES)){
    for(const back of BACKGROUNDS) for(const pillar of PILLARS) assert.ok(contrast(c['pillar-' + pillar], c[back]) >= 3, theme + ': ' + pillar + ' on ' + back);
    for(const back of BACKGROUNDS) assert.ok(contrast(c.edge, c[back]) >= 3, theme + ': edge on ' + back + ' is ' + contrast(c.edge, c[back]).toFixed(2));
  }
});

// The icon and the name tell the pillars apart; this keeps the colors a help and not a trap.
test('no two pillars look alike in red-, green- or blue-blind sight', () => {
  const closest = theme => Math.min(...Object.keys(SIGHTS).flatMap(sight => PILLARS.flatMap((a, i) => PILLARS.slice(i + 1).map(b => apart(THEMES[theme]['pillar-' + a], THEMES[theme]['pillar-' + b], sight)))));
  assert.ok(closest('dark') >= 11, 'dark: ' + closest('dark').toFixed(1));     // Red and Orange, green-blind
  assert.ok(closest('light') >= 10, 'light: ' + closest('light').toFixed(1));  // Red and Prevention, green-blind
});
for(const [a, b, least] of [['prevention', 'orange', 12.5], ['skill', 'blue', 14]]){
  test(a + ' and ' + b + ', the pair most at risk, stay well apart in every sight', () => {
    for(const [theme, c] of Object.entries(THEMES)) for(const sight of Object.keys(SIGHTS)){
      const d = apart(c['pillar-' + a], c['pillar-' + b], sight);
      assert.ok(d >= least, theme + ', ' + sight + ': ' + d.toFixed(1));
    }
  });
}

test('the light theme gives every color its own value', () => {
  assert.deepEqual(Object.keys(colorsIn(tokens.slice(tokens.indexOf(LIGHT)))).sort(), Object.keys(dark).sort());
});

test('a color, text size, font, corner or duration is written only in css/tokens.css', () => {
  const raw = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(|\bcolor-mix\(|font-size:(?!var\()|font-family:(?!var\(|inherit)|border-radius:(?!var\(|0|50%)|(?:transition|animation)[^;}]*?[\s:.]\d*m?s\b/gi;
  const styles = { 'breakside.html': pageStyle, 'css/system.css': system, 'privacy.html': uncss(read('privacy.html').match(/<style>([\s\S]*?)<\/style>/)[1]) };
  for(const [file, css] of Object.entries(styles)) assert.deepEqual(css.match(raw) || [], [], file);
  for(const file of scripts){
    const js = unjs(read(file));
    assert.deepEqual(js.match(/['":]\s*#(?:[0-9a-f]{3}|[0-9a-f]{6})\b(?=['";])|\brgba?\(|font-(?:size|family):|(?:^|[^-])\bcolor:\s*(?:var|#)|background:/gi) || [], [], file);
  }
  // The status bar's color can't read a variable. tests/brand.test.js checks that it matches --bg.
  assert.doesNotMatch(page.slice(page.indexOf('</style>')), /style="[^"]*(?:color|font|background)/);
});

test('every variable in use exists', () => {
  const own = new Set(Array.from((tokens + system).matchAll(/(--[\w-]+)\s*:/g), m => m[1]));
  for(const file of ['breakside.html', 'privacy.html', 'css/system.css', 'css/tokens.css', ...scripts]){
    const used = Array.from(read(file).matchAll(/var\((--[\w-]+)/g), m => m[1]);
    assert.deepEqual(used.filter(name => !own.has(name)), [], file);
  }
});

// Spaces from before the design system go as each screen is rebuilt. Lower these when they do; never raise them.
const SPACES = { page: 175, scripts: 12 };
test('raw spaces only go down', () => {
  const count = text => (text.match(/(?:padding|margin|gap)[\w-]*:[^;}"]*\dpx/g) || []).length;
  assert.ok(count(pageStyle) <= SPACES.page, 'breakside.html has ' + count(pageStyle));
  const inJs = scripts.reduce((n, f) => n + count(read(f)), 0);
  assert.ok(inJs <= SPACES.scripts, 'js/ has ' + inJs);
  assert.ok(count(system) <= 3, 'css/system.css has ' + count(system));
});

// Any other variable as a text color would be one that no contrast check covers.
test('text uses only the colors that the contrast checks cover', () => {
  for(const [file, css] of [['breakside.html', pageStyle], ['css/system.css', system], ['css/tokens.css', tokens]]){
    const used = Array.from(css.matchAll(/(?:^|[\s;{])color:\s*([^;}]+)/g), m => m[1].trim());
    assert.deepEqual(used.filter(c => !/^(?:var\(--(?:ink|dim|accent|on-accent|alert|edge|bg|pillar)\)|transparent|inherit|currentColor)$/.test(c)), [], file);
  }
  // --bg and --edge aren't for text: one is today's date on a white pill, the others draw lines.
  assert.deepEqual(rules(pageStyle + system).filter(([, body]) => /(?:^|[\s;])color:var\(--(?:bg|edge|line)\)/.test(body)).map(([sel]) => sel), ['.hp-cal-cell.today .n']);
  for(const file of scripts) assert.doesNotMatch(unjs(read(file)), /style="[^"]*(?:color|background|opacity|filter)/, file);
});

test('text is never made paler by making it see-through', () => {
  for(const [file, css] of [['breakside.html', pageStyle], ['css/system.css', system]]){
    // The iPhone's switch is invisible and has no words: js/ui/haptics.js.
    assert.deepEqual((css.replace(/@keyframes [\w-]+ \{.*\}/g, '').replace(/^\.tap-switch \{.*\}$/m, '').match(/opacity:[^;}]*/g) || []).filter(o => o !== 'opacity:1'), [], file);
  }
  scripts.forEach(f => assert.doesNotMatch(read(f), /opacity/, f));
});

test('a pillar\'s color is drawn only with its own icon and its name', async () => {
  assert.deepEqual(system.split('\n').filter(line => line.includes('--pillar-')), PILLARS.map(p => '.pillar[data-pillar="' + p + '"] { --pillar:var(--pillar-' + p + '); }'));
  assert.deepEqual(system.match(/[^{}]*\{[^{}]*var\(--pillar\)[^{}]*\}/g).map(r => r.trim()), ['.pillar .icon { color:var(--pillar); }']);
  assert.doesNotMatch(pageStyle, /--pillar|data-pillar/);
  for(const file of scripts.filter(f => f !== 'js/ui/icons.js')) assert.doesNotMatch(read(file), /--pillar|data-pillar/, file);

  const { pillarIcon, pillarName } = await import('../js/ui/icons.js');
  const { COLORS, COLOR_ORDER } = await import('../js/data.js');
  assert.deepEqual(COLOR_ORDER.slice().sort(), PILLARS.slice().sort());
  const shapes = new Set();
  for(const color of PILLARS){
    for(const html of [pillarIcon(color), pillarName(color)]){
      assert.match(html, /<svg[^>]*aria-hidden="true">.+<\/svg>/);
      assert.ok(html.includes('>' + COLORS[color].label + '</span>'), html);
    }
    shapes.add(pillarIcon(color).match(/<svg.*<\/svg>/)[0]);
  }
  assert.equal(shapes.size, 6);
  assert.doesNotMatch(scripts.map(read).join(''), /pillarName\([^,()]+,\s*(?:''|""|``)/);
  assert.doesNotMatch(scripts.map(read).join(''), /icon\('(?:run|barbell|lungs|shield|leaf|disc)'/);   // a pillar's icon means the pillar
});

test('every icon in use has a drawing, and every drawing is used', async () => {
  const { ICON_SHAPES } = await import('../vendor/tabler/icons.js');
  const have = Object.keys(ICON_SHAPES).sort();
  const js = scripts.map(f => unjs(read(f))).join('\n');
  const named = Array.from((page + js).matchAll(/\bicon\('([\w-]+)'|data-icon="([\w-]+)"/g), m => m[1] || m[2]);
  // Names picked by a condition or from a table.
  const quoted = have.filter(name => js.includes("'" + name + "'"));
  assert.deepEqual(named.filter(name => !have.includes(name)), []);
  assert.deepEqual(have.filter(name => !named.includes(name) && !quoted.includes(name)), []);
  assert.match(read('vendor/tabler/LICENSE'), /MIT License/);
});

test('safety instructions are full-strength text with the triangle, and nothing else has it', async () => {
  const { banner, caution, remark } = await import('../js/ui/icons.js');
  const { ICON_SHAPES } = await import('../vendor/tabler/icons.js');
  const triangle = html => html.includes(ICON_SHAPES['alert-triangle']);
  for(const html of [caution('Stop'), banner('caution', 'Stop')]) assert.ok(triangle(html) && html.includes('Stop'));
  for(const html of [remark('Lighter'), banner('info', 'Lighter'), banner('good', 'Lighter')]) assert.ok(!triangle(html) && html.includes('Lighter'));
  // Only the parts that draw a safety instruction name it, and the guide, which says what it means.
  assert.deepEqual(scripts.filter(file => read(file).includes('alert-triangle')).sort(), ['js/ui/how-it-works.js', 'js/ui/icons.js']);
  for(const part of ['.caution', '.remark', '.banner']){
    const rule = system.match(new RegExp('^\\' + part + ' \\{([^}]*)\\}', 'm'))[1];
    assert.match(rule, /color:var\(--ink\)/, part);
    assert.match(rule, /font-size:var\(--text-s\)/, part);
  }
  // The row notes (sprint, throw and order notes, the effort cap), the line about the day, and the medical advice.
  assert.match(pageStyle, /\.hp-ex-tip \{[^}]*color:var\(--ink\)/);
  assert.match(pageStyle, /\.hp-day-note \{[^}]*color:var\(--ink\)/);
  // Nothing makes one paler, smaller or hidden in some place.
  for(const [selector, body] of rules(pageStyle + system).filter(([s]) => /\.(?:caution|remark|banner|hp-ex-tip|hp-day-note|hp-advice)\b/.test(s) && !/\.icon$/.test(s))){
    assert.doesNotMatch(body.replace(/color:var\(--ink\)|font-size:var\(--text-[sml]\)|display:flex/g, ''), /(?:^|[\s;])color:|font-size:|display:|visibility:|height:0|filter:/, selector);
  }
  // What to do, or not to do, so as not to get hurt or worse.
  for(const [file, words] of [['js/ui/limits.js', "caution('Pain that lasts more than"], ['js/ui/time-away.js', 'returnWaits(back).map(n=>caution('], ['js/ui/today.js', "caution('<b>' + lowWeeksAdvice("], ['js/ui/today.js', 'throwsWait(d) ? caution('],
    ['js/ui/today.js', '{ safety: n.safety,'], ['js/ui/week.js', '(n.safety ? caution : remark)('], ['js/ui/week.js', "banner('caution', lowWeeksAdvice("], ['js/ui/week.js', '(throwsWait(d) ? caution : remark)('], ['js/ui/workout-rows.js', 'caution(facts.warmUp)']]) assert.ok(read(file).includes(words), file + ': ' + words);
  // What the app changed, and why.
  for(const [file, words] of [['js/ui/limits.js', "remark('<b>No "], ['js/ui/time-away.js', 'returnProgress(back).map(n=>remark('], ['js/ui/week.js', 'remark(tookHardNote(d))'], ['js/ui/week.js', "banner('info', lowWeeksNote("], ['js/ui/readiness.js', 'remark(says)'],
    ['js/ui/workout-rows.js', "tip('Lighter for your limit: "], ['js/ui/parts-list.js', "{ html: tip, text: 'Lighter for your limit"]]) assert.ok(read(file).includes(words), file + ': ' + words);
  for(const note of ['stop', 'stopThrow']) assert.ok(read('js/ui/workout-rows.js').includes('tip(esc(facts.' + note + '))'), note);   // tests/today.test.js checks Today's
  for(const [file, list] of [['js/ui/readiness.js', 'checkInAdvice('], ['js/ui/time-away.js', 'adviceFor(']]) assert.ok(read(file).includes('cautionList(' + list), file);
});
