// How much of the plan the day asks for, in two or three words after its length: "About 55 min · Lighter day". A tap
// opens the reasons (why.js). It follows the check-in, the injury limits and easing back after time away.
import { esc } from '../util.js';
import { todayStr } from '../storage/state.js';
import { tookHardNote } from '../engine/hard-days.js';
import { LIMIT_AREAS, limits, limitsActive } from '../engine/limits.js';
import { changesDay, hasSoreSpot, hasUpperSpot, isEasyScale, isTrimmed } from '../engine/readiness.js';
import { tookThrowsNote } from '../engine/throwing.js';
import { readinessEffectText } from '../engine/volume.js';
import { kindOfDay, restComesFirst } from './day-end.js';
import { icon } from './icons.js';
import { keepReasons } from './why.js';

const NO_WORK = ['off', 'rest', 'recovery', 'event'];
// What the injury limits take out, for a day they count for.
function limitWords(){
  const L = limits(), said = LIMIT_AREAS.filter(a=>L.areas[a.key]).map(a=>a.label + ': ' + (L.areas[a.key] === 'skip' ? 'skip' : 'easier')), n = L.skipEx.length;
  return said.concat(n ? n + (n === 1 ? ' exercise' : ' exercises') + ' skipped' : []).join(', ') + '.';
}
// { words, paras }, or null for a day with no work that nothing has changed. `paras` are the reasons.
export function dayLevel(d, stored, low = 0){
  const kindNow = kindOfDay(d), { note, source } = d.readinessScale, limited = d.dateStr >= todayStr && limitsActive(), first = restComesFirst(d);
  if(!first && (kindNow === 'off' || kindNow === 'rest')) return null;
  if(changesDay(d) || hasUpperSpot(d)){
    const [kind, ...effects] = readinessEffectText(d.readinessScale).split('. '), easy = isEasyScale(d.readinessScale.scale);
    // Not "Easy day": an Easy day's title says so already, and under "Practice day" it would sound like another day.
    const words = first ? 'Rest first' : isTrimmed(d) ? (easy ? 'Only easy work' : 'Lighter day') : hasSoreSpot(d) ? 'Around your sore spot' : 'Easy throwing only';
    return { words, paras: [isTrimmed(d) ? '' : 'You get ' + kind + '.', ...effects.map(s=>s.replace(/\.?$/, '.')), source === 'back' ? 'You are easing back, so the first days are smaller.' : note,
      limited ? 'Your injury limits count as well. ' + limitWords() : '', easy && !first && kindNow === 'easy' ? 'You can rest instead. It won\'t count as missed.' : '',
      source === 'answers' && d.dateStr >= todayStr && !first ? 'Your answers decide this. Change them, and the day changes with them.' : ''] };
  }
  // A finished day whose check-in was changed afterwards.
  if(stored.logged && source === 'settled') return { words: 'Kept as planned', paras: [note] };
  if(NO_WORK.indexOf(kindNow) >= 0) return null;
  if(limited) return { words: 'Within your limits', paras: ['The plan works around your injury limits. ' + limitWords(), 'Change them in the Injury row, or in You.'] };
  // Not one of this day's answers. The row in the card has the reason.
  if(low || tookHardNote(d) || tookThrowsNote(d)) return { words: 'Slightly lighter', paras: ['The plan takes some work out today. A row in the card says what, and why.'] };
  if(kindNow === 'taper') return null;   // its title and the note under the card say so
  return { words: 'Full day', paras: ['Nothing is taken out by a check-in or an injury limit.', d.dateStr >= todayStr ? 'A low check-in or a limit makes the day smaller.' : ''] };
}
// `line` is dayLine's. The dot between the two goes away when they don't fit on one line (.day-size).
// `key` is another one for a screen that can stand beside a day's: Plan's week.
export function daySizeHtml(line, level, key = 'level'){
  if(level) keepReasons(key, level.words, level.paras);
  const size = [line.strong ? '<b data-count="minutes">' + esc(line.strong) + '</b>' : '', level ? '<button type="button" class="level-link" id="' + (key === 'level' ? 'day-level' : key) + '" data-part="level" data-is="' + esc(level.words) + '" data-why="' + key + '" aria-haspopup="dialog">' + esc(level.words) + icon('info-circle', 's') + '</button>' : ''].join('');
  return size || line.rest ? '<div class="day-line">' + (size ? '<div class="day-size' + (level ? ' tall' : '') + '"><div>' + size + '</div></div>' : '') + (line.rest ? '<p>' + esc(line.rest) + '</p>' : '') + '</div>' : '';
}
