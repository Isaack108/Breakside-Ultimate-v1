// The season question on Today, and the Season page in You.
import { COLORS, SEASON_PHASES } from '../data.js';
import { addDays, esc, formatShort, mondayOf, parseISODate } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import { askSeasonLater, changePostWeeks, movedSeason, postSeasonNow, previewSeasons, saveSeasons, seasonDue, seasonNow, seasonProblem, seasonsGiven, setSeasonPhase } from '../engine/season.js';
import { returnAhead } from '../engine/time-away.js';
import { $, $$, toast } from './dom.js';
import { icon } from './icons.js';
import { answersHtml, noticeHtml } from './notices.js';
import { openPage, rerenderActive } from './panels.js';
import { choose } from './sheet.js';
import { leadHtml } from './why.js';

export const phaseName = phase => SEASON_PHASES[phase].label;
const label = phaseName;
// "Feb 16 – May 10, 2026", and with both years when they differ.
const dayAndMonth = (date, year) => parseISODate(date).toLocaleDateString(undefined, Object.assign({ month: 'short', day: 'numeric' }, year && { year: 'numeric' }));
const range = s => dayAndMonth(s.start, s.start.slice(0, 4) !== s.end.slice(0, 4)) + ' – ' + dayAndMonth(s.end, true);

let cardShown = false;
// Whether Today was drawn without this card, or the question about easy weeks, while history was loading.
export const seasonCardWaiting = () => (seasonDue() && !cardShown) || (!askShown && !!(postSeasonNow() || {}).ask);
export function seasonCardHtml(){
  cardShown = seasonDue();
  if(!cardShown) return '';
  // Setup has asked it once. This is for when a season is over, or 8 weeks after *Not sure*.
  return '<div class="prompt" data-notice="season"><span>When is your ' + (seasonsGiven().length ? 'next ' : '') + 'season?</span><button type="button" class="link" data-season-open>Add dates</button>' +
    '<button type="button" class="round" data-season-later aria-label="Not sure yet">' + icon('x', 's') + '</button></div>';
}
export function wireSeasonCard(el){
  const add = $('[data-season-open]', el), later = $('[data-season-later]', el);
  if(add) add.onclick = ()=> openPage('season');
  if(later) later.onclick = async ()=>{
    await askSeasonLater();
    await rerenderActive();
    toast('For now the plan goes by the events on your calendar. The app asks again in 8 weeks, and you can add dates any time: tap the circle at the top right, then Season.', 'success', 8000);
  };
}


// ---------- the easy weeks after a season ----------
const nextMonday = post => formatShort(addDays(post.until, 1));
const thenText = weeks => weeks === 1 ? 'a week at half the sets' : (weeks === 2 ? 'two' : 'four') + ' weeks building back up';
// What another week would do to the start of the next season, or ''.
function clashText(post){
  if(!post.next) return '';
  const back = addDays(post.until, 1 + 7 * (1 + returnAhead(post.run + 1, addDays(post.until, 7))));
  return back <= post.next.start ? '' : ' With another easy week, you would still be building back up when your season starts on ' + formatShort(post.next.start) + '.';
}
const ADD_WEEK = 'Take another week', READY = 'I\'m ready';
let askShown = false;
// Whether this is the question, which can wait in the notice line, or what the week asks for, which always shows.
export const asksEasyWeek = () => !!(postSeasonNow() || {}).ask;
export function postSeasonCardHtml(){
  const post = postSeasonNow();
  askShown = !!post && post.ask;
  if(!post) return '';
  const back = returnAhead(post.run, post.until);
  if(post.ask) return noticeHtml('easy-week', 'Do you need another easy week?', '<p>Still sore, tired or carrying an injury? Take one. If not, training starts again on ' + nextMonday(post) + ', with ' + thenText(back) + '.' + esc(clashText(post)) + '</p>' +
    answersHtml([['data-post="1"', ADD_WEEK], ['data-post="0"', READY]]));
  return '<div class="panel day-card" id="post-card"><h3 class="heading">' + (post.weeks > 1 ? 'Easy week ' + post.week + ' of ' + post.weeks : 'An easy week') + '</h3>' +
    '<p>' + ((post.why === 'held' ? 'This week stays easy until ' : 'Your season is over, so rest until ') + formatShort(post.until) + '. See a physio about anything that still hurts. You can skip the lift and the aerobic work, but keep the short prevention work. Then ' + (back === 1 ? 'comes ' : 'come ') + thenText(back) + '.') + '</p></div>';
}
export function wirePostSeason(el, redraw){
  $$('[data-post]', el).forEach(b=>{ b.onclick = async ()=>{
    await changePostWeeks(Number(b.dataset.post));
    await redraw();
  }; });
}
function postSectionHtml(){
  const post = postSeasonNow();
  if(!post || (!post.canAdd && !post.canTakeBack)) return '';
  return '<p>Your easy weeks end on ' + formatShort(post.until) + '.' + (post.canAdd ? esc(clashText(post)) : '') + '</p><div class="acts">' +
    (post.canAdd ? '<button type="button" class="button" data-post="1">Add an easy week</button>' : '') +
    (post.canTakeBack ? '<button type="button" class="button plain" data-post="-1">Take one back</button>' : '') + '</div>';
}
// Plan's reasons for these weeks, as plain text.
export const postSeasonNote = () => 'After your season: one light lift and easy aerobic work, with no sprints, jumps or throwing drills. You can skip the lift and the aerobic work, but keep the short prevention work. Nothing here counts as missed. Training builds back up afterwards.';

// Why this week has the phase it has, after "This week: Off-Season."
function whyText({ phase, why, season, event }){
  const post = phase === 'postseason';
  switch(why){
    case 'hand': return 'You set it by hand, so season dates and events don\'t change it.';
    case 'held': if(post) return 'An easy week stays one until Sunday, so it doesn\'t get harder halfway through.';
      return 'Your change counts from ' + formatShort(addDays(mondayOf(todayStr), 7)) + ', so this week doesn\'t get harder halfway through.';
    case 'season': return 'Your season runs until ' + formatShort(season.end) + '.';
    case 'between': if(post) return 'One easy week before ' + (event ? event.name + ' on ' + formatShort(event.start) : 'your next season starts on ' + formatShort(season.start)) + '.';
      return 'Your next season starts on ' + formatShort(season.start) + ', too soon to build up again.';
    case 'after': return post ? 'Your season is over, and these weeks are for recovering from it.' : 'You are easing out for two weeks after your season.';
    case 'event': return 'This is a smaller week around ' + event.name + '.';
    case 'preseason': return 'Your season starts on ' + formatShort(season.start) + '.';
    case 'before': return 'Your season starts on ' + formatShort(season.start) + ', and pre-season is the 8 weeks before it.';
    case 'practices': return 'You have several practices or games. From next week, only season dates and events decide.';
    default: return 'No season is coming up, so the plan goes by the events on your calendar.';
  }
}
export const seasonSource = why => why === 'hand' ? ' (set by hand)' : why === 'held' ? ' (until Monday)' : why === 'events' ? ' (from your events)' : why === 'practices' ? ' (from your games)' : ' (from your season dates)';
// The same for in-season weeks, for a player with the season's barbell lifts or without.
export const inSeasonNote = (now, barbells) => (now.why === 'after' ? 'Easing out of the season' : now.why === 'event' ? 'Smaller week around ' + now.event.name : 'In-season maintenance') + ': lifting is cut to about two-thirds, at the same effort. ' +
  (now.why === 'after' ? 'Your body is still recovering from the season, so building starts again after two weeks.' : 'Games carry the load; the lifts exist to hold what you built.') +
  (barbells ? ' The barbell lifts are the same every week, so they stay familiar. A week with a tournament has one lift.' : '');

function movedWords(season){
  const { start, end, startEvent, endEvent } = movedSeason(season);
  return [startEvent && 'Starts early, on ' + formatShort(start) + ', for ' + startEvent.name + '.', endEvent && 'Runs on to ' + formatShort(end) + ' for ' + endEvent.name + '.'].filter(Boolean).join(' ');
}

// ---------- the page in You ----------
// The phases to come, this week's first, with the Monday each starts on. It asks the engine about each week of the next
// year, so it says what the plan will do, and saves nothing. Each season has its own stop, even when nothing lies between
// two, and smaller weeks around an event aren't a season, so they are apart.
const WEEKS_AHEAD = 52, PHASES_SHOWN = 6;
let wholeYear = false;   // for this visit only
const forEvents = now => now.why === 'event' || (now.why === 'events' && now.phase !== 'offseason');
// Weeks with the same one are one stop.
const stopKey = now => now.phase + (forEvents(now) ? ' events' : now.phase !== 'inseason' ? '' : now.season && now.why !== 'after' ? ' ' + now.season.start : ' ' + now.why);
export function seasonsAhead(){
  const out = [];
  for(let i = 0; i < WEEKS_AHEAD; i++){
    const from = addDays(mondayOf(todayStr), 7 * i), now = seasonNow(from), last = out[out.length - 1];
    if(last && stopKey(last.now) === stopKey(now)) last.weeks++; else out.push({ phase: now.phase, from, weeks: 1, now, names: [] });
    const at = out[out.length - 1];
    if(now.why === 'season') at.season = now.season;
    if(now.event && !at.names.includes(now.event.name)) at.names.push(now.event.name);
  }
  return out;
}
const WHAT_FOR = { offseason: 'Build strength and skills.', preseason: 'Speed and conditioning come first.', inseason: 'Less lifting: games carry the load.', postseason: 'Recover. Training builds back up after it.' };
const PHASE_ICONS = { offseason: 'barbell', preseason: 'run', inseason: 'trophy', postseason: 'battery-charging' };
const weeksText = n => n + ' week' + (n === 1 ? '' : 's');
// A phase begins on a Monday, and a season on its own first day, or that of an event that starts it early.
function aheadText({ phase, from, weeks, now, season, names }, last){
  const dates = season && formatShort(season.start) + ' to ' + formatShort(season.end);
  if(now.why === 'season') return dates + '. ' + WHAT_FOR[phase];
  if(season) return 'From ' + formatShort(from) + '. Your next season starts on ' + formatShort(season.start) + ', too soon to build up again first.';
  return 'From ' + formatShort(from) + (last ? '' : ', for ' + weeksText(weeks)) + '. ' +
    (now.why === 'event' ? 'Smaller weeks around ' + (names.length > 2 ? names.length + ' events' : names.join(' and ')) + '.' : forEvents(now) ? 'For the events on your calendar.' : WHAT_FOR[phase]);
}
function aheadHtml(){
  // Never cut off before the last season and its easy weeks.
  const all = seasonsAhead(), least = Math.max(PHASES_SHOWN, all.findLastIndex(s=>s.season) + 2), shown = wholeYear || all.length <= least + 1 ? all.length : least;
  return '<ol class="stops stages" id="season-ahead">' + all.slice(0, shown).map((s, i)=>'<li class="stop mark" data-part="phase-' + (i ? s.phase + '-' + s.from : 'now') + '"><div class="line"><span class="node' + (i ? '' : ' next') + '">' + icon(i ? PHASE_ICONS[s.phase] : 'map-pin', 's') + '</span>' +
    '<div class="line-name">' + (i ? '' : '<span class="now">This week</span>') + '<b class="title-s">' + label(s.phase) + '</b><span class="quiet">' + esc(i ? aheadText(s, i === all.length - 1) : whyText(s.now)) + '</span></div></div>' + (i ? '' : postSectionHtml()) + '</li>').join('') + '</ol>' +
    (shown < all.length ? '<button type="button" class="link" id="season-all">Show the rest of the year</button>' : '');
}
// The phase's amounts next to a normal week. An easy week has amounts of its own.
const amountsText = phase => phase === 'postseason' ? '' : 'Next to a normal week: ' + ['orange', 'red', 'blue', 'skill'].map(c=>COLORS[c].label + ' ' + Math.round(100 * SEASON_PHASES[phase].mult[c]) + '%').join(', ') + '.';
export function seasonSectionHtml(){
  const now = seasonNow(todayStr), seasons = seasonsGiven(), ahead = seasons.some(s=>s.end >= todayStr), title = ahead ? 'Add another season' : 'Add your season';
  return leadHtml('season', 'Your season dates decide what each week is for.', 'How seasons work', [
      'Pre-season is the 8 weeks before a season, after it come two easy weeks, and the rest of the year is off-season.',
      'An event up to 3 weeks before or after a season counts as part of it.',
      'This week is ' + label(now.phase) + '. ' + SEASON_PHASES[now.phase].desc, amountsText(now.phase)]) +
    aheadHtml() +
    (seasons.length ? '<section class="list"><h3 class="heading">Your seasons</h3>' + seasons.map((s, i)=>'<div class="row season" data-part="season-' + s.start + '-' + s.end + '"><span class="main"><b>' + range(s) + '</b>' + (movedWords(s) ? '<span class="quiet">' + esc(movedWords(s)) + '</span>' : '') + '</span>' +
      '<button type="button" class="round" data-season-remove="' + i + '" aria-label="Remove the season ' + range(s) + '">' + icon('x') + '</button></div>').join('') + '</section>' : '') +
    '<section class="list" id="season-add"><h3 class="heading">' + title + '</h3><p>' + (ahead ? 'Play two, such as college and club? Add both.' : 'The one you are in, or the next one.') + '</p>' +
      '<div class="pair"><label class="field"><span>First day</span><input class="input" type="date" id="season-start"></label><label class="field"><span>Last day</span><input class="input" type="date" id="season-end"></label></div>' +
      '<div class="acts"><button type="button" class="button' + (ahead ? '' : ' main') + '" id="season-save">Add season</button></div></section>' +
    '<section class="list" id="season-by-hand"><h3 class="heading">Set it yourself</h3><p>Auto goes by your dates and events. A phase you set stays until you change it.</p>' +
      '<div class="choices two" role="group" aria-label="Season phase">' + ['auto', 'offseason', 'preseason', 'inseason'].map(k=>'<button type="button" class="choice" id="phase-' + k + '" data-phase="' + k + '" aria-pressed="' + (settings.seasonPhase === k) + '">' + (k === 'auto' ? 'Auto' : label(k)) + '</button>').join('') + '</div></section>';
}

// Shows what the new dates do before saving them. Someone who set the phase by hand chooses when adding a season.
export async function confirmSeasons(removing, season, list){
  const byHand = settings.seasonPhase !== 'auto', set = label(settings.seasonPhase === 'auto' ? 'offseason' : settings.seasonPhase), p = previewSeasons(list);
  const effect = 'his week is <b>' + label(p.thisWeek) + '</b> and next week <b>' + label(p.nextWeek) + '</b>.';
  const body = '<p><b>' + range(season) + '</b></p><p>' + (!byHand ? 'T' + effect : removing ? 'You set <b>' + set + '</b> by hand, and it stays.' : 'You set <b>' + set + '</b> by hand. If you use your dates instead, t' + effect) + '</p>' +
    (!removing && p.outside.length ? '<p>Not in any season: ' + p.outside.map(ev=>esc(ev.name) + ' on ' + formatShort(ev.start)).join(', ') + '. If your season is already under way, add that one too.</p>' : '');
  const save = (text, value) => ({ label: text, value, cls: 'do' }), back = { label: 'Go back', value: null, cls: 'plain', out: true };
  const answer = await choose(removing ? 'Remove this season?' : 'Add this season?', body, removing ? [save('Remove', 'keep'), back]
    : byHand ? [save('Use my dates', 'dates'), { label: 'Keep ' + set, value: 'keep', cls: 'plain' }, back] : [save('Add season', 'dates'), back]);
  if(!answer) return false;
  await saveSeasons(list, answer === 'dates');
  return true;
}
export function wireSeasonSection(el, redraw){
  wirePostSeason(el, redraw);
  const more = $('#season-all', el);
  if(more) more.onclick = ()=>{ wholeYear = true; redraw(); };
  $('#season-save', el).onclick = async ()=>{
    const start = $('#season-start', el).value, end = $('#season-end', el).value, problem = seasonProblem(start, end);
    if(problem){ toast(problem, 'warn'); return; }
    if(!await confirmSeasons(false, { start, end }, seasonsGiven().concat({ start, end }))) return;
    toast('Season added. You can add another.', 'success');
    redraw();
  };
  $$('[data-season-remove]', el).forEach(b=>{ b.onclick = async ()=>{
    const all = seasonsGiven(), gone = all[Number(b.dataset.seasonRemove)];
    if(await confirmSeasons(true, gone, all.filter(s=>s !== gone))) redraw();
  }; });
  $$('[data-phase]', el).forEach(btn=>{ btn.onclick = async ()=>{
    await setSeasonPhase(btn.dataset.phase);
    redraw();
  }; });
}
