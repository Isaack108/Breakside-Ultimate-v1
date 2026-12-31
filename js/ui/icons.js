// Draws the icons, and the small parts that need one: a pillar, how hard a game is, a tick
// box's check, a safety note and a banner. It is the only place that shows a pillar's color,
// so the color always comes with the pillar's own icon and its name.
import { COLORS } from '../data.js';
import { esc } from '../util.js';
import { ICON_SHAPES } from '../../vendor/tabler/icons.js';

const PILLAR_ICONS = { red: 'run', orange: 'barbell', blue: 'lungs', prevention: 'shield', green: 'leaf', skill: 'disc' };

// Only ever next to words, or in a button with an aria-label. `size` is 's' (16 px) or 'l' (24 px).
export const icon = (name, size = '') => '<svg class="icon' + (size ? ' ' + size : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICON_SHAPES[name] + '</svg>';

const pillarHtml = (color, size, name) => '<span class="pillar" data-pillar="' + color + '">' + icon(PILLAR_ICONS[color], size) + name + '</span>';
// The icon alone on screen, with the name read out. Use it where there is no room for the name: a row, or the week's tally.
export const pillarIcon = (color, size) => pillarHtml(color, size, '<span class="sr-only">' + COLORS[color].label + '</span>');
export const pillarName = (color, text = COLORS[color].label, size = 's') => pillarHtml(color, size, '<span>' + text + '</span>');

// Five bars, with one to five standing, for GAME_LEVELS. The words next to it say the same.
export const levelMark = level => '<span class="level" aria-hidden="true">' + '<i class="on"></i>'.repeat(level) + '<i></i>'.repeat(5 - level) + '</span>';

// What a day on the calendar is, from getEffectiveStatus: an event, its taper or recovery, a day
// off, or how hard its practice or game is. Nothing for a training day.
const DAY_ICONS = { event: 'trophy', taper: 'trending-down', recovery: 'battery-charging' };
export const dayMark = status => status.isOff ? icon('zzz', 's') : DAY_ICONS[status.source] ? icon(DAY_ICONS[status.source], 's') : status.level ? levelMark(status.level) : '';

// A safety instruction: what to do, or not to do, so as not to get hurt or worse. Nothing else has the triangle.
// The words are full-strength, whatever is around them.
export const caution = html => '<div class="caution">' + icon('alert-triangle', 's') + '<div>' + html + '</div></div>';
// Several of them, such as what to do about an illness. '' with none.
export const cautionList = list => list.length ? caution('<ul class="hp-advice">' + list.map(t=>'<li>' + esc(t) + '</li>').join('') + '</ul>') : '';
// Any other note: what the app changed, or news. The same words without the triangle.
export const remark = html => '<div class="remark">' + icon('info-circle', 's') + '<div>' + html + '</div></div>';
// One line of either kind, with a button for the reasons. Use whyLine in why.js, which also fills the sheet.
export const lineWithInfo = (words, key, label, safety = false, mark = 'trending-down') => '<div class="' + (safety ? 'caution' : 'remark') + ' why-line">' + icon(safety ? 'alert-triangle' : mark, 's') + '<div><b>' + words + '</b></div>' +
  '<button type="button" class="round" data-why="' + key + '" aria-haspopup="dialog" aria-label="Why: ' + label + '">' + icon('info-circle') + '</button></div>';
const BANNER_ICONS = { caution: 'alert-triangle', info: 'info-circle', good: 'battery-charging' };
export const banner = (kind, html) => '<div class="banner ' + kind + '">' + icon(BANNER_ICONS[kind]) + '<span>' + html + '</span></div>';

// Fills in the icons that are written in the page itself: <span data-icon="run"></span>
export function drawIcons(box){
  box.querySelectorAll('[data-icon]').forEach(el=>{ el.outerHTML = icon(el.dataset.icon, el.dataset.size); });
}
