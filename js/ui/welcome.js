// The welcome line on Today: a greeting, and at most one sentence written from the day's plan and the player's own
// answers. Never at random, and never cheerful around pain, illness or injury: a sentence shows only on a day that
// nothing has changed, and every other day gets the greeting alone. Each has to stay true until the day is done: a line that
// went with the first tick would move the list under the finger that makes the second.
import { addDays, esc, parseISODate } from '../util.js';
import { hurtDays, settings, todayStr } from '../storage/state.js';
import { isJump } from '../engine/build.js';
import { needsField } from '../engine/equipment.js';
import { tookHardNote } from '../engine/hard-days.js';
import { limitsActive } from '../engine/limits.js';
import { BUILD_UPS, changesDay, hasSoreSpot, hasUpperSpot, isTrimmed, nextQuestion, rating } from '../engine/readiness.js';
import { playerName } from '../engine/setup.js';
import { inDeload } from '../engine/taper.js';
import { tookThrowsNote } from '../engine/throwing.js';
import { timeAwayToday } from '../engine/time-away.js';
import { dayEnd, hasStopped, kindOfDay, restComesFirst, saidHurtToday } from './day-end.js';
import { $ } from './dom.js';

// ---------- the greeting ----------
// "Evening, Sam.", or "Evening." for someone without a name. Before five in the morning nobody agrees on a word.
const timeOfDay = hour => hour < 5 ? 'Hi' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
const hello = word => word + (playerName() ? ', ' + playerName() : '') + '.';
export const greetingNow = () => hello(timeOfDay(new Date().getHours()));
// The app can stay open for hours. Only the words change: a redraw would clear a weight being typed.
export function refreshGreeting(){
  const at = $('#panel-day [data-greeting]');
  if(at && at.textContent !== greetingNow()) at.textContent = greetingNow();
}

// ---------- the sentence ----------
// Both have to be today: on a phone that an old account signs in on, only setup's is.
const isFirstDay = () => settings.setupDone === todayStr && settings.foundationStart === todayStr;
// The plan as it was made for this day. What takes away from it has its own words elsewhere on the screen, and some of
// them are "Nothing extra, even if you feel fresh".
const isAsPlanned = d => !d.back && !tookHardNote(d) && !tookThrowsNote(d) && !inDeload(d) && !hasSoreSpot(d) && !hasUpperSpot(d) && !isNearEvent(d) && d.throwsOff !== 'arm' && !(d.throwStep < 0);
// In a taper, or a practice or game in the days around an event, which says to do less of it. The last days before a
// tournament and the rest after one are what the plan is, and have words of their own.
const isNearEvent = d => ['taper', 'recovery'].indexOf(kindOfDay(d)) < 0 && (!!d.taper || d.status.source === 'taper' || d.status.source === 'recovery');
// Nothing hurts, as far as the app was told, and nothing is being worked around.
const isWell = low => !low && !limitsActive() && !saidHurtToday() && !hurtDays.has(todayStr) && !hurtDays.has(addDays(todayStr, -1)) && !timeAwayToday().ask;
const eventNames = { Tournament: 'tournament', Tryout: 'tryout' };
// What the next day with something on it is, or '' for one without a plain name.
function nameOfNext(d){
  const kind = kindOfDay(d);
  return !isAsPlanned(d) || changesDay(d) ? '' : kind === 'event' ? eventNames[d.status.event.type] || '' : kind === 'session' ? (d.session === 'game' ? 'game' : 'practice') : { pickup: 'pickup', training: 'training' }[kind] || '';
}
const whose = dateStr => (dateStr === addDays(todayStr, 1) ? 'tomorrow' : parseISODate(dateStr).toLocaleDateString(undefined, { weekday:'long' })) + '\'s ';
// By the exercises on the day and not its name: one with jumps and no sprints is called a Speed day as well.
const isSprint = r => r.catKey === 'acceleration' || r.catKey === 'top_speed';
function trainingWords(rows, fresh){
  const of = color => rows.filter(r=>r.color === color), red = of('red'), fast = red.some(isSprint) ? 'sprint' : red.length && red.every(isJump) ? 'jump' : '', lifts = of('orange').length > 0;
  // They stand in for speed that was lost to sore days.
  if(red.some(r=>r.ex.id === BUILD_UPS)) return '';
  const good = red.length ? fast : lifts ? 'lift' : of('blue').some(r=>needsField(r.ex)) ? 'run' : '';
  if(fresh && good) return 'Fresh legs, good day to ' + good + '.';
  if(red.length) return lifts ? 'The fast work comes before the lifts.' : 'Take your full rest, so every ' + (fast === 'sprint' ? 'sprint is fast.' : (fast || 'rep') + ' is sharp.');
  return lifts ? 'Clean reps count more than heavy ones.' : of('blue').length ? 'Today is for the long points.' : of('skill').length ? 'Bring a disc.' : 'This is the work that helps keep you playing.';
}
// '' for the greeting alone. `ahead` is the next day with something on it, on a day without.
function sentenceFor(d, rows, stored, low, ahead){
  const kind = kindOfDay(d), { source } = d.readinessScale;
  if(!isWell(low) || !isAsPlanned(d)) return '';
  if(isTrimmed(d)) return source === 'answers' && !nextQuestion(stored) && (kind === 'training' || kind === 'easy') ? 'Doing a bit less is part of the plan.' : '';
  if(source === 'settled') return '';
  if(isFirstDay() && kind === 'training') return 'Your plan starts today.';
  if(kind === 'rest' || kind === 'recovery'){
    const next = ahead && nameOfNext(ahead.d);
    return next ? 'Rest up for ' + whose(ahead.d.dateStr) + next + '.' : '';
  }
  if(kind === 'event') return eventNames[d.status.event.type] ? 'This is what you train for.' : '';
  if(kind === 'session') return d.session === 'game' ? 'This is what you train for.' : 'Today you train with your team.';
  if(kind === 'training') return trainingWords(rows, stored.logged && rating(stored.feel) >= 4 && rating(stored.freshness) >= 4);
  return { pickup: 'Playing is training too.', taper: 'Not long now.' }[kind] || '';
}
// { first, words }, or null for no line: on any other day, once the day is done, and for someone who stopped or should
// rest first, whose advice leads.
export function welcomeWords(d, rows, stored, low, ahead){
  if(d.dateStr !== todayStr || restComesFirst(d) || hasStopped(d) || dayEnd(d, rows)) return null;
  return { first: isFirstDay(), words: sentenceFor(d, rows, stored, low, ahead) };
}
export function welcomeHtml(...day){
  const say = welcomeWords(...day);
  return say ? '<p class="welcome" data-part="welcome" data-is="' + esc(say.words) + '"><span' + (say.first ? '>' + esc(hello('Welcome')) : ' data-greeting>' + esc(greetingNow())) + '</span>' + (say.words ? ' ' + esc(say.words) : '') + '</p>' : '';
}
