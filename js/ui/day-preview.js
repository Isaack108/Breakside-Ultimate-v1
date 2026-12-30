// The day ahead, at the end of Today: what kind of day it is, the pillars in it, how long it takes, and the main one or
// two things to do. It has Today's icons, names and numbers without its path,
// so that it doesn't look like more of today's work.
import { COLOR_ORDER, GAME_LEVELS, TRAINABLE } from '../data.js';
import { esc } from '../util.js';
import { levelSet } from '../engine/calendar.js';
import { onDay } from '../engine/equipment.js';
import { SESSION_WARM_UP } from '../engine/practice.js';
import { dayLine, dayTitle, leadPillars } from './day-words.js';
import { kindOfDay } from './day-end.js';
import { icon, pillarIcon } from './icons.js';
import { doseHtml, groupSizeHtml } from './parts-list.js';
import { rowFacts } from './workout-rows.js';

const ASKS_NOTHING = ['off', 'rest'];
const MOST = 2;   // things it names
const WARM_UPS = ['warm_up', SESSION_WARM_UP];
const item = (mark, name, size) => '<li>' + mark + '<span class="main">' + esc(name) + '</span>' + size + '</li>';
// What the day is named after comes first, one of each pillar before a second, then the rest of the training. A warm-up
// is named only when there is nothing else. They keep the day's order.
export function mainParts(rows, parts, most){
  const own = parts.filter(p=>!p.optional), lead = leadPillars(rows), colorOf = p => p.rows[0].color, firsts = lead.map(color=>own.find(p=>colorOf(p) === color));
  const rank = p => firsts.indexOf(p) >= 0 ? 0 : lead.indexOf(colorOf(p)) >= 0 ? 1 : TRAINABLE.indexOf(colorOf(p)) >= 0 ? 2 : p.rows.every(r=>WARM_UPS.indexOf(r.catKey) >= 0) ? 4 : 3;
  const picked = own.slice().sort((a, b)=>rank(a) - rank(b)).slice(0, most);
  return own.filter(p=>picked.indexOf(p) >= 0);
}
// `unwell` is for a player who should rest today. Then it has only the day's name, and nothing that asks for work.
const IF_BETTER = 'Only if you are better. Check in first.';
export const previewHtml = (d, rows, parts, when, unwell = false) => unwell && ASKS_NOTHING.indexOf(kindOfDay(d)) < 0 ?
  '<section class="panel preview" data-part="preview" aria-label="' + esc(when) + '"><p class="preview-when">' + esc(when) + '</p><h3 class="title-s">' + esc(dayTitle(d, rows)) + '</h3><p>' + IF_BETTER + '</p></section>' :
  onDay(d.dateStr, ()=>{
  const session = d.session ? d.session === 'game' ? 'trophy' : 'calendar' : '', level = levelSet(d.dateStr), main = mainParts(rows, parts, d.session ? MOST - 1 : MOST), left = parts.filter(p=>!p.optional).length - main.length;
  const lead = session ? [] : leadPillars(rows), place = color => (lead.indexOf(color) + 1) || MOST + 1, marks = COLOR_ORDER.filter(color=>parts.some(p=>!p.optional && p.rows.some(r=>r.color === color))).sort((a, b)=>place(a) - place(b));
  const { strong } = dayLine(d, rows, parts), items = (session ? item(icon(session, 's'), d.session === 'game' ? 'Game' : 'Practice', level ? '<span class="quiet">' + GAME_LEVELS[level].abbr + '</span>' : '') : '') +
    main.map(p=>item(pillarIcon(p.rows[0].color, 's'), p.name, p.total > 1 ? groupSizeHtml(p.key, 0, p.total) : doseHtml(rowFacts(d, p.rows[0]).shownVol))).join('');
  // What the day is comes first and biggest, and the other pillars in it are small.
  const icons = session || marks.length ? (session ? icon(session, 'l') : '') + marks.map(color=>pillarIcon(color, lead.indexOf(color) >= 0 ? 'l' : 's')).join('') : icon('zzz', 'l');
  return '<section class="panel preview" data-part="preview" aria-label="' + esc(when) + '"><p class="preview-when">' + esc(when) + '</p>' +
    '<div class="preview-head"><h3 class="title-s">' + esc(dayTitle(d, rows)) + '</h3><div class="preview-marks">' + icons + '</div></div>' + (strong ? '<p class="quiet">' + esc(strong) + '</p>' : '') +
    (items ? '<ul>' + items + '</ul>' : '') + (items && left > 0 ? '<p class="quiet preview-more">And ' + left + ' more</p>' : '') + '</section>';
});
