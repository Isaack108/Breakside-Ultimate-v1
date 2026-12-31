// Plan's week in words: what it is called, how it is and why, and what each of its days says. Nothing here draws or saves.
import { COLOR_ORDER, GAME_LEVELS, SEASON_PHASES, TRAINABLE } from '../data.js';
import { daysBetween, mondayOf, parseISODate } from '../util.js';
import { DEFAULT_READINESS, isDayLocked, readinessCache, todayStr } from '../storage/state.js';
import { levelSet } from '../engine/calendar.js';
import { goalLimits, goalOn, GOALS } from '../engine/goals.js';
import { effortDrops, onBarbells } from '../engine/lifting.js';
import { limitsActive } from '../engine/limits.js';
import { partsOf } from '../engine/parts.js';
import { changesDay, hasUpperSpot, isEasyScale } from '../engine/readiness.js';
import { scoreOn } from '../engine/scoring.js';
import { seasonNow } from '../engine/season.js';
import { LAST_LIFT_DAY } from '../engine/taper.js';
import { returnProgress } from '../engine/time-away.js';
import { dayEnd, hasStopped, isSkippedToday, kindOfDay, restComesFirst, tickedIn } from './day-end.js';
import { dayLevel } from './day-level.js';
import { dayLine, dayTitle, leadPillars } from './day-words.js';
import { inSeasonNote, postSeasonNote, seasonSource } from './season.js';
import { changesInWords } from './substitute.js';

// ---------- the week ----------
const said = (dateStr, options) => parseISODate(dateStr).toLocaleDateString(undefined, options);
export function weekName(monday){
  const n = daysBetween(mondayOf(todayStr), monday) / 7;
  return n === 0 ? 'This week' : n === 1 ? 'Next week' : n === -1 ? 'Last week' : n > 0 ? 'In ' + n + ' weeks' : -n + ' weeks ago';
}
// "Mar 28 – 29", or one date if that is all there is. The year only when it is another.
export const spanOf = (a, b) => said(a, { month: 'short', day: 'numeric' }) + (a === b ? '' : ' – ' + said(b, { month: a.slice(0, 7) === b.slice(0, 7) ? undefined : 'short', day: 'numeric' })) + (b.slice(0, 4) === todayStr.slice(0, 4) ? '' : ', ' + b.slice(0, 4));
export const weekSpan = dates => spanOf(dates[0], dates[6]);
const plural = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
const listOf = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];

// { words, says, does, paras }: how the week is in two or three words, the main reason in one sentence, what to do about it, and
// everything else, for the info button. `week` is loadWeekData's. The first reason that applies leads, and all of them are in `paras`.
export function weekLevel(week){
  const { days, unplaced, targets, heavyWeek, openDayCount, offDayRatio, offDayCount, missedDays, missedInfo, phase, progWeek, deload, taperFor, lowWeeks, minLifts } = week;
  const monday = days[0].dateStr, post = phase === 'postseason', easing = offDayRatio > 0.4 && !post && !deload, left = unplaced.orange + unplaced.red + unplaced.blue + unplaced.skill > 0;
  const season = seasonNow(monday), goal = GOALS.find(g=>g.key === goalOn(monday)), plays = days.some(d=>d.session), practiceAhead = days.some(d=>d.session === 'practice' && d.dateStr >= todayStr), limited = limitsActive() && days[6].dateStr >= todayStr;
  // Easing back after time away: the day from today on that says how far along it is, or the last one of a week that is over.
  const eased = days.map(d=>({ ...d.back, on: d.dateStr })).filter(b=>(b.weeks || b.level) && !b.post), back = eased.find(b=>b.on >= todayStr) || eased[eased.length - 1];
  const why = (applies, words, says, para, does = '') => applies ? { words, says, para, does } : null;
  const reasons = [
    why(post, 'After your season', 'One light lift and easy aerobic work.', postSeasonNote()),
    why(back, 'Easing back in', (back || {}).weeks ? 'About ' + Math.round(back.share * 100) + '% of the sets, and lighter weights' + (back.hard ? '.' : '. Hard work waits.') : 'The first days back are smaller.', returnProgress(back).join(' '),
      (back || {}).weeks ? 'Tick what you do, so the plan moves on.' : ''),
    why(taperFor, 'Resting up', 'About half the sets before ' + (taperFor || {}).name + '.', 'Resting up for ' + (taperFor || {}).name + ': about half the sets at the same weight and speed, and practices are the conditioning. ' +
      'Lifts stop ' + LAST_LIFT_DAY + ' days before.', practiceAhead ? 'Ask your captain to shorten practice, and don\'t add sessions.' : 'Don\'t add sessions.'),
    why(deload, 'Lighter week', effortDrops(monday) ? 'About half the sets, and lifts stop with 3-4 reps left.' : 'About half the sets, at your usual weights.',
      'Lighter week: about half the sets of lifts, sprints, jumps and conditioning. ' + (effortDrops(monday) ? 'Lifts stop with 3-4 reps left. ' : 'Keep your usual weights and effort, and just do less. ') +
      'Every exercise stays, and so do throwing and prevention in full. This is when your body adapts.', 'Add nothing.'),
    why(easing, 'Easing back in', 'Less work, because ' + (offDayCount ? plural(offDayCount, 'day') + (offDayCount === 1 ? ' is' : ' are') + ' off.' : 'you missed ' + plural(missedDays.length, 'session') + '.'),
      'This week is smaller to ease back in: ' + [offDayCount ? plural(offDayCount, 'day') + ' off' : '', missedDays.length ? plural(missedDays.length, 'missed session') + ', counted at half weight' : ''].filter(Boolean).join(' and ') + '.' +
      (left ? ' Some work still did not fit safely, so it was left out.' : '')),
    why(missedInfo.missed >= 2 && missedInfo.cut && !post && !deload, 'Smaller week', 'After ' + missedInfo.missed + ' missed sessions, so you build up again.',
      missedInfo.missed + ' missed sessions, counting this week and the two before it. This week is smaller, so you don\'t jump back into work you haven\'t built up to.'),
    why(heavyWeek && !post && openDayCount < 4, 'Busy week', openDayCount ? 'Only ' + plural(openDayCount, 'day') + ' without a practice, game or event, so do less.' : 'No day without a practice, game or event, so do less.',
      (left ? 'Some work did not fit and was left out. The lifts and speed work that fit are short and as far from your games as the week allows. ' : '') + 'Recovery matters more right now than finishing everything.'),
    why(phase === 'inseason', 'In-season week', 'Less lifting, because games are the hard work.', inSeasonNote(season, onBarbells(days[0].lifts) && days[0].lifts !== 'advanced')),
    why(lowWeeks, 'Slightly lighter', 'Less conditioning. The row below says why.', ''),
    why(limited, 'Within your limits', 'The plan works around your injury.', 'The plan works around your injury limits, from today on. The days with a bandage have work that was planned around them.'),
    why(heavyWeek && !post && openDayCount >= 4, 'Full week', 'Some extra work is left out, so that hard days stay apart.',
      'Some work was left out. Fitting it in would have meant hard days too close together (lifting the day before sprints, or lifts on two days in a row), a session that is too long or a third conditioning day. Your minimum lifts and speed session are kept.')
  ].filter(Boolean);
  const first = reasons[0] || { words: 'Full week', says: days.some(d=>changesDay(d) || hasUpperSpot(d)) ? 'Full, except where a check-in took work out.' : plays ? 'Planned around your games and practices.' : 'Nothing is left out.' };
  const rest = days.filter(d=>d.isRest && !d.status.isOff).map(d=>d.day), split = days.some(d=>d.speedPart);
  const lifts = minLifts > 0 ? 'at least ' + plural(minLifts, 'lift') : '', speed = targets.redTarget > 0 ? 'one speed session' : '';
  const kept = post || taperFor || !(lifts || speed) ? '' : ('Kept every week: ' + [lifts, speed].filter(Boolean).join(' and ') + '.') + (lifts && speed ? '' : lifts ? ' Your limits leave no speed work.' : ' Your limits leave no lifting.') + (speed && split ? ' This week the speed session is split over two short days.' : '');
  // What to do shows, and only why is behind the button. It is about a day in sight: for one in an earlier week it is only a reason.
  const missedMany = missedInfo.missed >= 2 && !post && !deload, missedHere = missedDays.length > 0;
  const does = reasons.map(r=>r.does).concat(missedMany && missedHere ? 'Trained on a missed day? Tick it late. Meant to rest? Make it a day off.' : '');
  return { words: first.words, says: first.says, does: does.filter(Boolean).join(' '), paras: [
    ...reasons.map(r=>r.para),
    missedMany && !missedInfo.cut ? missedInfo.missed + ' missed sessions, counting this week and the two before it. This week stays the same size, but missing more can make it smaller.' : '',
    missedMany && !missedHere ? 'Trained on one of those days? Open it in its week and tick it late. Meant to rest? Make it a day off.' : '',
    post ? '' : 'Hard practices and games leave less speed work, and all of them less conditioning.', kept,
    rest.length ? (rest.length > 1 ? 'Rest days: ' : 'Rest day: ') + listOf(rest) + '.' : post ? '' : 'Rest: a day you marked off.',
    (goalLimits(monday) ? 'Goal: ' + goal.label + '. ' : '') + 'Season: ' + SEASON_PHASES[phase].label + seasonSource(season.why) + ', week ' + progWeek + ' of 4.'
  ].filter(Boolean) };
}
// [{ color, done, total }] for the pillars that have work in the week.
export function weekTally(rows){
  return COLOR_ORDER.map(color=>{ const own = rows.filter(r=>r.color === color); return { color, done: tickedIn(own), total: own.length }; }).filter(x=>x.total);
}

// ---------- a day ----------
const RESULTS = { complete: 'Done', partial: 'Partly done', missed: 'Missed', played: 'Played', external: 'Activity logged' };
const NO_TRAINING = ['off', 'rest', 'recovery', 'event'];
// Whether a day's work is planned around the injury limits. The week and the month mark the same days.
export const worksAroundLimits = d => d.dateStr >= todayStr && limitsActive() && NO_TRAINING.indexOf(kindOfDay(d)) < 0;
const SMALLER = ['Rest first', 'Only easy work', 'Lighter day', 'Around your sore spot', 'Easy throwing only'];   // from day-level.js
const small = text => text.charAt(0).toLowerCase() + text.slice(1);
// What a day's row says: { when, today, title, says, big, unit, done, passed, mark, limited, kept }. `mark` is an icon's name or a
// pillar, `passed` a day the path has gone by. `ifBetter` is the next day with work after one that someone ill or hurt should rest on.
export function dayInWords(d, rows, ifBetter = false){
  const { dateStr } = d, past = dateStr < todayStr, today = dateStr === todayStr, kind = kindOfDay(d), parts = partsOf(d, rows), { status } = scoreOn(dateStr) || {};
  const stored = readinessCache[dateStr] || DEFAULT_READINESS, level = d.session && kind !== 'event' ? levelSet(dateStr) : 0, unwell = today && (restComesFirst(d) || hasStopped(d));
  const done = past ? status === 'complete' || status === 'played' : today && !!dayEnd(d, rows), ticked = tickedIn(rows);
  const size = dayLevel(d, stored), smaller = !past && size && SMALLER.indexOf(size.words) >= 0 ? size.words : '';
  const { event } = d.status, days = kind === 'event' && event.end > event.start ? 'day ' + (daysBetween(event.start, dateStr) + 1) + ' of ' + (daysBetween(event.start, event.end) + 1) : '';
  const state = ifBetter ? 'Only if you are better' : hasStopped(d) ? 'Stopped' : past ? RESULTS[status] || '' : done ? 'Done' : smaller;
  // "Easy" is no advice to play at "High": on such a day only the check-in's words show.
  const hard = level && !past && !done && !ifBetter && !unwell && !isEasyScale(d.readinessScale.scale) ? GAME_LEVELS[level].abbr + ' intensity' : '';
  // For someone ill or hurt that is the day. Its own name is for work they shouldn't do.
  const name = dayTitle(d, rows), rests = today && !done && restComesFirst(d) && !hasStopped(d) && NO_TRAINING.indexOf(kind) < 0;
  // Over a tournament of several days there is room for one thing beside its name, and this is it.
  const first = ifBetter || (!done && today && kind === 'event' && (restComesFirst(d) || hasStopped(d)));
  const says = first ? [ifBetter ? state : hasStopped(d) ? 'Stopped' : 'Rest first', kind === 'event' ? event.name : ''].filter(Boolean).join(', ') : rests ? (kind === 'session' || kind === 'pickup' ? name : '') : [kind === 'event' ? event.name : '', days, hard, state, changesInWords(dateStr)].filter(Boolean).slice(0, 2).map((t, i)=>i && t !== (event || {}).name ? small(t) : t).join(', ');
  const minutes = (dayLine(d, rows, parts).strong.match(/^About (\d+) min$/) || [])[1];
  const asked = rows.filter(r=>!isSkippedToday(d, r)).length;
  const number = unwell ? ['', ''] : ticked ? [String(ticked), ticked < asked ? 'of ' + asked + ' done' : 'done'] : past || ifBetter || NO_TRAINING.indexOf(kind) >= 0 || !minutes ? ['', ''] : [(d.session ? '+' : '') + minutes, 'min'];
  return { when: said(dateStr, { weekday: 'long' }) + ' ' + parseISODate(dateStr).getDate(), today, title: rests ? 'Rest first' : name, says, big: number[0], unit: number[1], done,
    passed: done || (past && (status === 'off' || status === 'external' || ((!status || status === 'none') && NO_TRAINING.indexOf(kind) >= 0))),
    mark: rests ? 'zzz' : { event: 'trophy', session: d.session === 'game' ? 'trophy' : 'calendar', off: 'zzz', rest: 'zzz', recovery: 'battery-charging', taper: 'trending-down', pickup: 'calendar' }[kind] || leadPillars(rows)[0],
    limited: worksAroundLimits(d), kept: isDayLocked(dateStr) };
}
// The day someone ill or hurt should look at first: the next one with training, a practice or a game, or null.
export function nextWorkDay(days, rowsByDate){
  const next = days.find(d=>d.dateStr > todayStr && !d.status.isOff && (d.session || (rowsByDate[d.dateStr] || []).some(r=>TRAINABLE.indexOf(r.color) >= 0)));
  return next ? next.dateStr : null;
}
