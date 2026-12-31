// Makes vendor/tabler/icons.js: the shapes of the icons the app uses, in one file. To add one, find its
// name on https://tabler.io/icons, add it to ICONS and run this. It downloads the package
// each time instead of keeping it in the project, because it holds more than 5,000 icons.
//
// Usage: node tools/vendor-icons.mjs

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '3.62.0';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'vendor', 'tabler');

const ICONS = [
  // The pillars, used for nothing else. The sixth, Throwing and skills, is our own disc.
  'run', 'barbell', 'lungs', 'shield', 'leaf',
  // The tabs and the avatar. The third tab, Progress, is our own.
  'circle-check', 'calendar', 'user',
  // Where your data is saved: synced, on its way, or on this device only
  'cloud-check', 'cloud-up', 'cloud-off',
  // What a message or a note says
  // (the triangle is for safety instructions only, the circle for something that went wrong)
  'alert-triangle', 'alert-circle', 'info-circle', 'bandage', 'check', 'activity', 'lock', 'map-pin', 'history',
  // Buttons
  'arrows-exchange', 'pencil', 'x', 'chevron-left', 'chevron-right', 'chevron-down',
  // Days on the calendar
  'trophy', 'trending-down', 'battery-charging', 'zzz'
];

// Tabler's disc-golf icon is a basket, so this disc is ours: seen from the side, in flight.
// Progress is a throw that rises: Tabler's trend lines look like a stock price.
const OWN = {
  progress: '<path d="M3 17c6 1 10 -3 12 -11m-4 1.5l4 -1.5l2 3.8" /><path d="M3 21h18" />',
  disc: '<ellipse cx="12" cy="12" rx="9.8" ry="4.6" transform="rotate(-20 12 12)" /><path d="M7.4 12.4c.4 -1.3 2.3 -2.5 4.4 -3s3.9 -.1 4.5 .8" />'
};

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tabler-'));
try {
  execFileSync('npm', ['pack', '--silent', '@tabler/icons@' + VERSION], { cwd: temp });
  execFileSync('tar', ['xzf', fs.readdirSync(temp).find(f => f.endsWith('.tgz'))], { cwd: temp });
  const shapes = name => fs.readFileSync(path.join(temp, 'package', 'icons', 'outline', name + '.svg'), 'utf8')
    .replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/<path stroke="none"[^>]*\/>/, '').trim().split(/\s*\n\s*/).join('');
  const line = (name, inside) => "  '" + name + "': '" + inside + "'";
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'icons.js'), '// Made by tools/vendor-icons.mjs. From Tabler Icons ' + VERSION + ' (MIT, see LICENSE), except "disc" and "progress", which are ours.\n' +
    'export const ICON_SHAPES = {\n' + ICONS.map(n => line(n, shapes(n))).concat(Object.entries(OWN).map(([n, inside]) => line(n, inside))).join(',\n') + '\n};\n');
  fs.copyFileSync(path.join(temp, 'package', 'LICENSE'), path.join(OUT, 'LICENSE'));
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
console.log(ICONS.length + ' icons from Tabler ' + VERSION + ', and ' + Object.keys(OWN).length + ' of ours, in vendor/tabler/');
