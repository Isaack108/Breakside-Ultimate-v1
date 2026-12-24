// The season question on Today, and the Season section of the Athlete tab.
import { SEASON_PHASES } from '../data.js';
import { addDays, esc, formatShort, mondayOf, parseISODate } from '../util.js';
import { settings, todayStr } from '../storage/state.js';
import { askSeasonLater, movedSeason, previewSeasons, saveSeasons, seasonDue, seasonNow, seasonProblem, seasonsGiven, setSeasonPhase } from '../engine/season.js';
import { $, $$, choose, toast } from './dom.js';
import { rerenderActive, showPanel } from './panels.js';

const label = phase => SEASON_PHASES[phase].label;
const withYear = date => formatShort(date) + ' ' + parseISODate(date).getFullYear();
const range = s => withYear(s.start) + ' – ' + withYear(s.end);

let cardShown = false;
// Whether Today was drawn without the card while history was loading.
export const seasonCardWaiting = () => seasonDue() && !cardShown;
export function seasonCardHtml(){
  cardShown = seasonDue();
  if(!cardShown) return '';
  const again = seasonsGiven().length > 0;
  return '<div class="hp-ref-card" id="hp-season-card"><h3>When is your ' + (again ? 'next ' : '') + 'season?</h3>' +
    '<div class="hp-sub" style="margin-top:0">The plan builds strength in the off-season, adds speed and conditioning in the 8 weeks before your season, and lifts less during it. ' +
      (again ? 'Your last season is over. ' : '') + 'Rough dates are fine: to change them, remove the season and add it again.</div>' +
    '<div class="hp-readiness-buttons stack" role="group"><button type="button" class="hp-readiness-btn-option" data-season-open>Add season dates</button>' +
      '<button type="button" class="hp-readiness-btn-option" data-season-later>Not sure</button></div></div>';
}
export function wireSeasonCard(el){
  const add = $('[data-season-open]', el), later = $('[data-season-later]', el);
  if(add) add.onclick = async ()=>{
    await showPanel('athlete');
    const section = $('#hp-season-section');
    if(section) section.scrollIntoView({ block: 'start' });
  };
  if(later) later.onclick = async ()=>{
    await askSeasonLater();
    await rerenderActive();
    toast('For now the plan goes by the events on your calendar. The app asks again in 8 weeks, and you can add dates in the Athlete tab.', 'success', 8000);
  };
}

// Why this week has the phase it has, after "This week: Off-Season."
function whyText({ why, season, event }){
  switch(why){
    case 'hand': return 'You set it by hand, so season dates and events don\'t change it.';
    case 'held': return 'Your change counts from ' + formatShort(addDays(mondayOf(todayStr), 7)) + ', so this week doesn\'t get harder halfway through.';
    case 'season': return 'Your season runs until ' + formatShort(season.end) + '.';
    case 'between': return 'Your next season starts on ' + formatShort(season.start) + ', too soon to build up again.';
    case 'after': return 'You are easing out for two weeks after your season.';
    case 'event': return 'This is a lighter week around ' + event.name + '.';
    case 'preseason': return 'Your season starts on ' + formatShort(season.start) + '.';
    case 'before': return 'Your season starts on ' + formatShort(season.start) + ', and pre-season is the 8 weeks before it.';
    case 'practices': return 'You have several practices or games. From next week, only season dates and events decide.';
    default: return 'No season is coming up, so the plan goes by the events on your calendar.';
  }
}
export const seasonSource = why => why === 'hand' ? ' (set by hand)' : why === 'held' ? ' (until Monday)' : why === 'events' ? ' (from your events)' : why === 'practices' ? ' (from your games)' : ' (from your season dates)';
// The Week tab's note about in-season weeks.
export const inSeasonNote = now => '<b>' + (now.why === 'after' ? 'Easing out of the season' : now.why === 'event' ? 'Lighter week around ' + esc(now.event.name) : 'In-season maintenance') + '</b> — Orange volume is cut to about two-thirds while the RPE target stays where it is. ' +
  (now.why === 'after' ? 'Your body is still recovering from the season, so building starts again after two weeks.' : 'Games carry the load; the lifts exist to hold what you built.');

function movedNote(season){
  const { start, end, startEvent, endEvent } = movedSeason(season);
  return [startEvent && 'Starts early, on ' + formatShort(start) + ', for ' + startEvent.name + '.', endEvent && 'Runs on to ' + formatShort(end) + ' for ' + endEvent.name + '.']
    .filter(Boolean).map(t=>'<div class="hp-event-dates">' + esc(t) + '</div>').join('');
}
export function seasonSectionHtml(){
  const now = seasonNow(todayStr), seasons = seasonsGiven(), m = SEASON_PHASES[now.phase].mult;
  return '<div class="hp-ref-card" id="hp-season-section">' +
    '<h3>Season</h3>' +
    '<p>Add the season you are in or the next one. Play two, such as college and club? Add both. Pre-season is the 8 weeks before, and the rest of the year is off-season. An event up to 3 weeks before or after a season counts as part of it.</p>' +
    (seasons.length ? '<div class="hp-events-list">' + seasons.map((s, i)=>'<div class="hp-event-card"><div class="hp-event-info"><div class="hp-event-name">' + range(s) + '</div>' + movedNote(s) + '</div>' +
      '<button type="button" class="hp-event-delete" data-season-remove="' + i + '" title="Remove season" aria-label="Remove the season ' + range(s) + '">✕</button></div>').join('') + '</div>' : '') +
    '<div class="hp-event-form-grid">' +
      '<div class="hp-field"><label for="hp-season-start">' + (seasons.length ? 'Another season: first day' : 'First day') + '</label><input type="date" id="hp-season-start"></div>' +
      '<div class="hp-field"><label for="hp-season-end">Last day</label><input type="date" id="hp-season-end"></div>' +
    '</div>' +
    '<div class="hp-btn-row"><button type="button" class="hp-btn primary" id="hp-season-add">Add season</button></div>' +
    '<div class="hp-sub">This week: <b style="color:var(--ink)">' + label(now.phase) + '</b>. ' + esc(whyText(now)) + '<br>' + SEASON_PHASES[now.phase].desc +
      '<br>Multipliers: Orange &times;' + m.orange + ' · Red &times;' + m.red + ' · Blue &times;' + m.blue + ' · Skill &times;' + m.skill + '</div>' +
    '<div class="hp-sub">Auto uses your dates and events. Or set the phase by hand, and it stays until you change it:</div>' +
    '<div class="hp-seg" id="hp-season-seg">' + ['auto','offseason','preseason','inseason'].map(k=>
      '<button class="hp-seg-btn' + (settings.seasonPhase === k ? ' on' : '') + '" data-phase="' + k + '">' + (k === 'auto' ? 'Auto' : label(k)) + '</button>').join('') + '</div>' +
  '</div>';
}

// Shows what the new dates do before saving them. Someone who set the phase by hand chooses when adding a season.
async function confirmSeasons(removing, season, list){
  const byHand = settings.seasonPhase !== 'auto', set = label(settings.seasonPhase === 'auto' ? 'offseason' : settings.seasonPhase), p = previewSeasons(list);
  const effect = 'his week is <b>' + label(p.thisWeek) + '</b> and next week <b>' + label(p.nextWeek) + '</b>.';
  const body = '<p><b>' + range(season) + '</b></p><p>' + (!byHand ? 'T' + effect : removing ? 'You set <b>' + set + '</b> by hand, and it stays.' : 'You set <b>' + set + '</b> by hand. If you use your dates instead, t' + effect) + '</p>' +
    (!removing && p.outside.length ? '<p>Not in any season: ' + p.outside.map(ev=>esc(ev.name) + ' on ' + formatShort(ev.start)).join(', ') + '. If your season is already under way, add that one too.</p>' : '');
  const save = (text, value) => ({ label: text, value, cls: 'save' }), back = { label: 'Go back', value: null, cls: 'cancel' };
  const answer = await choose(removing ? 'Remove this season?' : 'Add this season?', body, removing ? [save('Remove', 'keep'), back]
    : byHand ? [save('Use my dates', 'dates'), { label: 'Keep ' + set, value: 'keep', cls: 'cancel' }, back] : [save('Add season', 'dates'), back]);
  if(!answer) return false;
  await saveSeasons(list, answer === 'dates');
  return true;
}
export function wireSeasonSection(el, redraw){
  $('#hp-season-add', el).onclick = async ()=>{
    const start = $('#hp-season-start').value, end = $('#hp-season-end').value, problem = seasonProblem(start, end);
    if(problem){ toast(problem, 'warn'); return; }
    if(!await confirmSeasons(false, { start, end }, seasonsGiven().concat({ start, end }))) return;
    toast('Season added. You can add another.', 'success');
    redraw();
  };
  $$('[data-season-remove]', el).forEach(b=>{ b.onclick = async ()=>{
    const all = seasonsGiven(), gone = all[Number(b.dataset.seasonRemove)];
    if(await confirmSeasons(true, gone, all.filter(s=>s !== gone))) redraw();
  }; });
  $$('#hp-season-seg .hp-seg-btn', el).forEach(btn=>{ btn.onclick = async ()=>{
    await setSeasonPhase(btn.dataset.phase);
    redraw();
  }; });
}
