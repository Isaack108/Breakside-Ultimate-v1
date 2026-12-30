// You, behind the avatar: a list with each setting's value, and the page behind each row. The
// exercise library and the guide are pages too, drawn by bank.js and how-it-works.js.
import { ORDERED_DAYS } from '../data.js';
import { esc, formatShort, mondayOf } from '../util.js';
import { saveSettings, settings, todayStr } from '../storage/state.js';
import { hasClaudeStorage } from '../storage/local.js';
import { EQUIPMENT, equipmentEntry } from '../engine/equipment.js';
import { goalOn, GOALS, nextGoal } from '../engine/goals.js';
import { hasAdvancedLifts, liftingStep, onBarbells } from '../engine/lifting.js';
import { limits, limitsActive } from '../engine/limits.js';
import { seasonNow } from '../engine/season.js';
import { renderBank } from './bank.js';
import { $, $$, toast } from './dom.js';
import { equipmentSectionHtml, wireEquipmentSection } from './equipment.js';
import { buzzCardHtml, canBuzz, wantsBuzz, wireBuzzCard } from './haptics.js';
import { restSoundHtml, restSoundWords, wireRestSound } from './rest-sound.js';
import { icon } from './icons.js';
import { liftingStepsHtml, wireBarbells } from './lifting.js';
import { limitCount, limitsListHtml } from './limits.js';
import { watch } from './motion.js';
import { openPage } from './panels.js';
import { phaseName, seasonSectionHtml, wireSeasonSection } from './season.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { renderSyncCard, syncWords } from './sync-card.js';
import { goalSectionHtml, wireGoalSection } from './training-goal.js';
import { watchPageHtml, watchValue, wireWatchPage } from './watch-names.js';
import { renderDays } from './week.js';

const again = name => { renderYouPage(name); renderDays(); };
const saveNumber = async ()=>{ await saveSettings(); renderDays(); };
function goalValue(){
  const next = nextGoal(), name = key => GOALS.find(g=>g.key === key).label;
  return next ? name(next.goal) + ' from ' + formatShort(next.from) : name(goalOn(mondayOf(todayStr)));
}
const limitsValue = () => limitsActive() ? limitCount() + ' set' : 'None';

function restDayHtml(){
  return '<div class="hp-ref-card">' +
    '<p>Every week keeps one day free of training. Auto picks the day that fits around your games best, usually one wedged between hard sessions. A game or practice always takes priority over a chosen rest day, so you can still play any day: the rest day moves for that week.</p>' +
    '<div class="hp-field" style="margin-bottom:0"><label for="hp-rest-day">Preferred rest day</label>' +
      '<select id="hp-rest-day">' + ['auto'].concat(ORDERED_DAYS).map(k=>
        '<option value="' + k + '"' + ((settings.restDay || 'auto') === k ? ' selected' : '') + '>' + (k === 'auto' ? 'Auto' : k) + '</option>').join('') +
      '</select></div></div>';
}
function wireRestDay(el){
  $('#hp-rest-day', el).onchange = async (e)=>{
    settings.restDay = e.target.value;
    await saveSettings();
    toast(settings.restDay === 'auto' ? 'Rest day: picked automatically each week.' : 'Rest day: ' + settings.restDay + ', unless a game is on it.', 'success');
    renderDays();
  };
}
function limitsHtml(){
  return '<div class="hp-ref-card">' +
    '<p>Hurt something? Mark what hurts rather than the diagnosis. Each area (top-speed sprinting, jumping, running, the main lifts, pulling and grip, throwing, catching) can be Full, Easier or Skip, and single exercises can be skipped by name. The plan works around it from today on.</p>' +
    (limitsActive() ? limitsListHtml() + '<div class="hp-btn-row"><button class="hp-btn" data-open-limits>Edit limits</button></div>'
      : '<div class="hp-sub" style="margin-top:0">No limits set: you get the full plan.</div><div class="hp-btn-row"><button class="hp-btn" data-open-limits>Set limits</button></div>') + '</div>';
}
const pointLengthHtml = () => '<div class="hp-ref-card"><p>How long you are usually on the field for one point. It sets the length of Advanced intervals in-season.</p>' +
  '<div class="hp-field" style="margin-bottom:0"><label>Average point length (seconds)</label>' + stepperHtml('avgPointLength', settings.avgPointLength, {step:5, min:15, max:180, def:90, sub:'sec'}) + '</div></div>';
const bodyHtml = () => '<div class="hp-ref-card"><p>Saved with each fitness test, and used to show your best squat next to your bodyweight.</p><div class="hp-grid2">' +
  '<div class="hp-field"><label>Bodyweight (lb)</label>' + stepperHtml('bodyweight', settings.bodyweight, {step:1, min:60, max:400, def:165, sub:'lb'}) + '</div>' +
  '<div class="hp-field"><label>Height (in)</label>' + stepperHtml('height', settings.height, {step:1, min:48, max:90, def:70, sub:'in'}) + '</div></div></div>';
const numbers = el => wireSteppers(el, settings, saveNumber);

// `value` is what the list shows, `html` the page. `when` hides a row that has nothing behind it.
const YOU_PAGES = {
  goal: { title: 'Training goal', value: goalValue, html: goalSectionHtml, wire: el => wireGoalSection(el, ()=>again('goal')) },
  equipment: { title: 'Equipment', value: ()=> EQUIPMENT.find(x=>x.key === equipmentEntry().has).label, html: equipmentSectionHtml, wire: el => wireEquipmentSection(el, ()=>{ again('equipment'); renderBank(); }) },
  season: { title: 'Season', value: ()=> phaseName(seasonNow(todayStr).phase), html: seasonSectionHtml, wire: el => wireSeasonSection(el, ()=>again('season')) },
  rest: { title: 'Rest day', value: ()=> !settings.restDay || settings.restDay === 'auto' ? 'Auto' : settings.restDay, html: restDayHtml, wire: wireRestDay },
  limits: { title: 'Injuries and limits', value: limitsValue, html: limitsHtml },
  lifting: { title: 'Lifting steps', when: ()=> !hasAdvancedLifts(), value: ()=> onBarbells(liftingStep(todayStr)) ? 'Barbells' : 'First lifts', wire: wireBarbells,
    html: ()=> liftingStepsHtml() || '<p class="quiet">There are no steps left: you have Advanced\'s own lifts.</p>' },
  points: { title: 'Point length', value: ()=> settings.avgPointLength ? settings.avgPointLength + ' seconds' : 'Not set', html: pointLengthHtml, wire: numbers },
  watch: { title: 'Watch', value: watchValue, html: watchPageHtml, wire: el => wireWatchPage(el, ()=>renderYouPage('watch')) },
  body: { title: 'Bodyweight and height', value: ()=> [settings.bodyweight && settings.bodyweight + ' lb', settings.height && settings.height + ' in'].filter(Boolean).join(', ') || 'Not set', html: bodyHtml, wire: numbers },
  buzz: { title: 'Vibration on taps', when: canBuzz, value: ()=> wantsBuzz() ? 'On' : 'Off', html: buzzCardHtml, wire: el => wireBuzzCard(el, ()=>renderYouPage('buzz')) },
  sound: { title: 'Sound when a rest ends', value: restSoundWords, html: restSoundHtml, wire: el => wireRestSound(el, ()=>renderYouPage('sound')) },
  sync: { title: 'Sync and backup', value: ()=> hasClaudeStorage ? '' : syncWords(), html: ()=> '<div class="hp-ref-card" id="hp-sync-card"><div id="hp-sync-card-body"></div></div>', wire: renderSyncCard }
};
const YOU_GROUPS = [
  ['Training', ['goal', 'equipment', 'season', 'rest', 'limits', 'lifting', 'points']],
  ['About you', ['watch', 'body']],
  ['App', ['sound', 'buzz']],
  ['Account and data', ['sync', 'privacy']],
  ['Learn', ['library', 'guide']]
];
const LINKS = { library: 'Exercise library', guide: 'How Breakside works' };
export const isYouPage = name => name === 'you' || !!YOU_PAGES[name];

const rowHtml = (tag, id, title, value) => '<' + tag + ' class="row tap" id="you-' + id + '"><b class="main">' + title + '</b>' +
  '<span class="quiet" data-value="' + id + '">' + esc(value) + '</span>' + icon('chevron-right', 's') + '</' + tag.split(' ')[0] + '>';
function listHtml(){
  return YOU_GROUPS.map(([group, names])=>{
    const rows = names.map(name=> name === 'privacy' ? rowHtml('a href="privacy.html"', name, 'Privacy', '')
      : LINKS[name] ? rowHtml('button type="button"', name, LINKS[name], '')
      : YOU_PAGES[name].when && !YOU_PAGES[name].when() ? '' : rowHtml('button type="button"', name, YOU_PAGES[name].title, YOU_PAGES[name].value())).join('');
    return rows && '<section class="list"><h3 class="quiet">' + group + '</h3>' + rows + '</section>';
  }).join('');
}

let drawnPage = '';
export function renderYouPage(name){
  const el = $('#panel-you'), page = YOU_PAGES[name], play = drawnPage === name ? watch(el) : ()=>{};
  drawnPage = name;
  el.innerHTML = '<h2 class="title-m" id="you-title" tabindex="-1">' + (page ? page.title : 'You') + '</h2>' + (page ? page.html() : listHtml());
  if(page && page.wire) page.wire(el);
  $$('button.row', el).forEach(row=>{ row.onclick = ()=> openPage(row.id.slice('you-'.length)); });
  play();
}
