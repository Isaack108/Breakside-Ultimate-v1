// The day ahead, at the end of Today: what kind of day it is, the pillars in it and how long it takes. It names no
// exercises, so that it doesn't look like more of today's work.
import { COLOR_ORDER, GAME_LEVELS } from '../data.js';
import { esc } from '../util.js';
import { levelSet } from '../engine/calendar.js';
import { onDay } from '../engine/equipment.js';
import { dayLine, dayTitle, leadPillars } from './day-words.js';
import { kindOfDay } from './day-end.js';
import { icon, pillarIcon } from './icons.js';

const ASKS_NOTHING = ['off', 'rest'];
// `unwell` is for a player who should rest today. Then it has only the day's name, and nothing that asks for work.
export const IF_BETTER = 'Only if you are better. Check in first.';
export const previewHtml = (d, rows, parts, when, unwell = false) => unwell && ASKS_NOTHING.indexOf(kindOfDay(d)) < 0 ?
  '<section class="panel preview" data-part="preview" aria-label="' + esc(when) + '"><p class="preview-when">' + esc(when) + '</p><h3 class="title-s">' + esc(dayTitle(d, rows)) + '</h3><p>' + IF_BETTER + '</p></section>' :
  onDay(d.dateStr, ()=>{
  const session = d.session ? d.session === 'game' ? 'trophy' : 'calendar' : '', level = d.session ? levelSet(d.dateStr) : 0, event = kindOfDay(d) === 'event', { strong } = dayLine(d, rows, parts), long = /^About/.test(strong);
  const lead = session ? [] : leadPillars(rows), place = color => (lead.indexOf(color) + 1) || COLOR_ORDER.length, marks = COLOR_ORDER.filter(color=>parts.some(p=>!p.optional && p.rows.some(r=>r.color === color))).sort((a, b)=>place(a) - place(b));
  // The minutes are the app's work, and the practice or game comes on top.
  const hard = level ? GAME_LEVELS[level].abbr + ' intensity' : '', says = !session || event ? strong : [hard, long ? strong.toLowerCase() + ' in the app' : ''].filter(Boolean).join(', plus ').replace(/^a/, 'A');
  // What the day is comes first and biggest, and the other pillars in it are small.
  const icons = session || marks.length ? (session ? icon(session, 'l') : '') + marks.map(color=>pillarIcon(color, lead.indexOf(color) >= 0 ? 'l' : 's')).join('') : icon('zzz', 'l');
  return '<section class="panel preview" data-part="preview" aria-label="' + esc(when) + '"><p class="preview-when">' + esc(when) + '</p>' +
    '<div class="preview-head"><h3 class="title-s">' + esc(dayTitle(d, rows)) + '</h3><div class="preview-marks">' + icons + '</div></div>' + (says ? '<p class="quiet">' + esc(says) + '</p>' : '') + '</section>';
});
