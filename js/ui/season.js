// The season question on Today, and the Season section of the Athlete tab.
import { SEASON_PHASES } from '../data.js';
import { addDays, esc, formatShort, mondayOf, parseISODate } from '../util.js';
import { saveSettings, settings, todayStr } from '../storage/state.js';
import { askSeasonLater, movedSeason, previewSeasons, saveSeasons, seasonDue, seasonNow, seasonProblem, seasonsGiven } from '../engine/season.js';
import { $, $$, choose, toast } from './dom.js';
import { rerenderActive, showPanel } from './panels.js';

const label = phase => SEASON_PHASES[phase].label;
const withYear = date => formatShort(date) + ' ' + parseISODate(date).getFullYear();
const range = s => withYear(s.start) + ' – ' + withYear(s.end);

export function seasonCardHtml(){
  if(!seasonDue()) return '';
  const again = seasonsGiven().length > 0;
  return '<div class="hp-ref-card" id="hp-season-card"><h3>When is your ' + (again ? 'next ' : '') + 'season?</h3>' +
    '<div class="hp-sub" style="margin-top:0">The plan builds strength in the off-season, adds speed and conditioning in the 8 weeks before your season, and lifts less during it. ' +
      (again ? 'Your last season is over. ' : '') + 'Rough dates are fine: you can change them.</div>' +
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

// Why this week has the phase it has.
function whyText({ why, season, event }){
  switch(why){
    case 'hand': return 'you set it by hand, so season dates and events don\'t change it';
    case 'held': return 'your new dates count from ' + formatShort(addDays(mondayOf(todayStr), 7)) + ', so this week doesn\'t change halfway through';
    case 'season': return 'your season runs until ' + formatShort(season.end);
    case 'between': return 'your next season starts on ' + formatShort(season.start) + ', too soon to build up again';
    case 'after': return 'easing out for two weeks after your season';
    case 'event': return 'this is a lighter week around ' + event.name;
    case 'preseason': return 'your season starts on ' + formatShort(season.start);
    case 'before': return 'your season starts on ' + formatShort(season.start) + ', with pre-season in the 8 weeks before';
    case 'practices': return 'you have several practices or games. From next week only season dates and events decide';
    default: return 'going by the events on your calendar, as no season is coming up';
  }
}
export const seasonSource = why => why === 'hand' ? ' (set by hand)' : why === 'events' ? ' (from your events)' : why === 'practices' ? ' (from your games)' : ' (from your season dates)';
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
    '<div class="hp-sub">This week: <b style="color:var(--ink)">' + label(now.phase) + '</b>, because ' + esc(whyText(now)) + '. ' + SEASON_PHASES[now.phase].desc +
      '<br>Multipliers: Orange &times;' + m.orange + ' · Red &times;' + m.red + ' · Blue &times;' + m.blue + ' · Skill &times;' + m.skill + '</div>' +
    '<div class="hp-sub">Auto uses your dates and events. Or set the phase by hand, and it stays until you change it:</div>' +
    '<div class="hp-seg" id="hp-season-seg">' + ['auto','offseason','preseason','inseason'].map(k=>
      '<button class="hp-seg-btn' + (settings.seasonPhase === k ? ' on' : '') + '" data-phase="' + k + '">' + (k === 'auto' ? 'Auto' : label(k)) + '</button>').join('') + '</div>' +
  '</div>';
}

// Shows what the new dates do before saving them. Someone who set the phase by hand chooses.
async function confirmSeasons(title, lead, list, saveLabel){
  const byHand = settings.seasonPhase !== 'auto', p = previewSeasons(list);
  const effect = 'This week is <b>' + label(p.thisWeek) + '</b> and next week <b>' + label(p.nextWeek) + '</b>.';
  const body = (lead ? '<p><b>' + lead + '</b></p>' : '') + '<p>' + (byHand ? 'You set <b>' + label(settings.seasonPhase) + '</b> by hand. If you use your dates instead: ' + effect.charAt(0).toLowerCase() + effect.slice(1) : effect) + '</p>' +
    (list.length && p.outside.length ? '<p>Not in any season: ' + p.outside.map(ev=>esc(ev.name) + ' on ' + formatShort(ev.start)).join(', ') + '. If your season is already under way, add that one too.</p>' : '');
  const answer = await choose(title, body, (byHand
    ? [{ label: 'Use my dates', value: 'dates', cls: 'save' }, { label: 'Keep ' + label(settings.seasonPhase), value: 'hand', cls: 'cancel' }]
    : [{ label: saveLabel, value: 'dates', cls: 'save' }]).concat([{ label: 'Go back', value: null, cls: 'cancel' }]));
  if(!answer) return false;
  await saveSeasons(list, answer === 'dates');
  return true;
}
export function wireSeasonSection(el, redraw){
  $('#hp-season-add', el).onclick = async ()=>{
    const start = $('#hp-season-start').value, end = $('#hp-season-end').value, problem = seasonProblem(start, end);
    if(problem){ toast(problem, 'warn'); return; }
    if(!await confirmSeasons('Add this season?', range({ start, end }), seasonsGiven().concat({ start, end }), 'Add season')) return;
    toast('Season added. You can add another.', 'success');
    redraw();
  };
  $$('[data-season-remove]', el).forEach(b=>{ b.onclick = async ()=>{
    const all = seasonsGiven(), gone = all[Number(b.dataset.seasonRemove)];
    if(await confirmSeasons('Remove this season?', range(gone), all.filter(s=>s !== gone), 'Remove')) redraw();
  }; });
  $$('#hp-season-seg .hp-seg-btn', el).forEach(btn=>{ btn.onclick = async ()=>{
    settings.seasonPhase = btn.dataset.phase;
    await saveSettings();
    redraw();
  }; });
}
