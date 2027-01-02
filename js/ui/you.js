// You, behind the avatar: a list with each setting's value, and the page behind each row. The
// exercise library and the guide are pages too, drawn by bank.js and how-it-works.js.
import { ORDERED_DAYS } from '../data.js';
import { esc, formatShort, mondayOf } from '../util.js';
import { saveSettings, settings, todayStr } from '../storage/state.js';
import { hasClaudeStorage } from '../storage/local.js';
import { EQUIPMENT, equipmentEntry } from '../engine/equipment.js';
import { goalOn, GOALS, nextGoal } from '../engine/goals.js';
import { hasAdvancedLifts, liftingStep, onBarbells } from '../engine/lifting.js';
import { limitsActive } from '../engine/limits.js';
import { seasonNow } from '../engine/season.js';
import { playerName } from '../engine/setup.js';
import { $, $$ } from './dom.js';
import { equipmentSectionHtml, wireEquipmentSection } from './equipment.js';
import { buzzCardHtml, canBuzz, wantsBuzz, wireBuzzCard } from './haptics.js';
import { restSoundHtml, restSoundWords, wireRestSound } from './rest-sound.js';
import { icon } from './icons.js';
import { liftingStepsHtml, wireBarbells } from './lifting.js';
import { limitCount } from './limits.js';
import { watch } from './motion.js';
import { openPage } from './panels.js';
import { phaseName, seasonSectionHtml, wireSeasonSection } from './season.js';
import { namePageHtml, wireNamePage } from './setup.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { themeHtml, themeWords, wireTheme } from './theme.js';
import { accountHtml, backupHtml, backupWords, paintOnlyHere, renderSyncCard, syncWords, wireBackup } from './sync-card.js';
import { goalSectionHtml, wireGoalSection } from './training-goal.js';
import { leadHtml, wireWhys } from './why.js';
import { watchPageHtml, watchValue, wireWatchPage } from './watch-names.js';
import { renderDays } from './week.js';

const again = name => { renderYouPage(name); renderDays(); };
const saveNumber = async ()=>{ await saveSettings(); renderDays(); };
function goalValue(){
  const next = nextGoal(), name = key => GOALS.find(g=>g.key === key).label;
  return next ? name(next.goal) + ' from ' + formatShort(next.from) : name(goalOn(mondayOf(todayStr)));
}
const limitsValue = () => limitsActive() ? limitCount() + ' set' : 'None';

// ---------- the small pages ----------
const restDay = () => settings.restDay || 'auto';
const restDayHtml = () => leadHtml('rest', 'One day a week stays free of training. A game or practice always comes first.', 'How the rest day is picked', [
    'Auto picks the day that fits around your games best, usually one wedged between hard sessions.',
    'You can still play on any day. When a game or practice is on your rest day, the rest day moves for that week.']) +
  '<div class="choices days" role="group" aria-label="Rest day">' + ['auto'].concat(ORDERED_DAYS).map(k=>'<button type="button" class="choice" id="rest-' + k + '" data-rest-day="' + k + '" aria-pressed="' + (restDay() === k) + '"' +
    '>' + (k === 'auto' ? 'Auto' : k.slice(0, 3) + '<span class="sr-only">' + k.slice(3) + '</span>') + '</button>').join('') + '</div>';
function wireRestDay(el){
  $$('[data-rest-day]', el).forEach(b=>{ b.onclick = async ()=>{
    settings.restDay = b.dataset.restDay;
    await saveSettings();
    again('rest');
  }; });
}
const numberField = (field, name, unit, opts) => '<div class="field"><span>' + name + '</span>' + stepperHtml(field, settings[field], { ...opts, sub: unit, aria: name + ', ' + unit }) + '</div>';
const pointLengthHtml = () => '<div class="fields"><p>How long you are usually on the field for one point. It sets the length of Advanced intervals in-season.</p>' + numberField('avgPointLength', 'Average point length', 'sec', { step: 5, min: 15, max: 180, def: 90 }) + '</div>';
const bodyHtml = () => '<div class="fields"><p>Saved with each fitness test, and used to show your best squat next to your bodyweight.</p>' +
  numberField('bodyweight', 'Bodyweight', 'lb', { step: 1, min: 60, max: 400, def: 165 }) + numberField('height', 'Height', 'in', { step: 1, min: 48, max: 90, def: 70 }) + '</div>';
const numbers = el => wireSteppers(el, settings, saveNumber);

// `value` is what the list shows, `html` the page. `when` hides a row that has nothing behind it, and `opens` is for one that
// opens a sheet in place of a page.
export const YOU_PAGES = {
  goal: { title: 'Training goal', value: goalValue, html: goalSectionHtml, wire: el => wireGoalSection(el, ()=>again('goal')) },
  equipment: { title: 'Equipment', value: ()=> EQUIPMENT.find(x=>x.key === equipmentEntry().has).label, html: equipmentSectionHtml, wire: el => wireEquipmentSection(el, ()=>again('equipment')) },
  season: { title: 'Season', value: ()=> phaseName(seasonNow(todayStr).phase), html: seasonSectionHtml, wire: el => wireSeasonSection(el, ()=>again('season')) },
  rest: { title: 'Rest day', value: ()=> restDay() === 'auto' ? 'Auto' : restDay(), html: restDayHtml, wire: wireRestDay },
  limits: { title: 'Injuries and limits', value: limitsValue, opens: 'data-open-limits' },
  lifting: { title: 'Lifting steps', when: ()=> !hasAdvancedLifts(), value: ()=> onBarbells(liftingStep(todayStr)) ? 'Barbells' : 'First lifts', wire: wireBarbells,
    html: ()=> liftingStepsHtml() || '<p class="quiet">There are no steps left: you have Advanced\'s own lifts.</p>' },
  points: { title: 'Point length', value: ()=> settings.avgPointLength ? settings.avgPointLength + ' seconds' : 'Not set', html: pointLengthHtml, wire: numbers },
  name: { title: 'Name', value: ()=> playerName() || 'Not set', html: namePageHtml, wire: wireNamePage },
  watch: { title: 'Watch', value: watchValue, html: watchPageHtml, wire: el => wireWatchPage(el, ()=>renderYouPage('watch')) },
  body: { title: 'Bodyweight and height', value: ()=> [settings.bodyweight && settings.bodyweight + ' lb', settings.height && settings.height + ' in'].filter(Boolean).join(', ') || 'Not set', html: bodyHtml, wire: numbers },
  theme: { title: 'Theme', value: themeWords, html: themeHtml, wire: el => wireTheme(el, ()=>renderYouPage('theme')) },
  buzz: { title: 'Vibration on taps', when: canBuzz, value: ()=> wantsBuzz() ? 'On' : 'Off', html: buzzCardHtml, wire: el => wireBuzzCard(el, ()=>renderYouPage('buzz')) },
  sound: { title: 'Rest alert', value: restSoundWords, html: restSoundHtml, wire: el => wireRestSound(el, ()=>renderYouPage('sound')) },
  sync: { title: 'Account and sync', value: ()=> hasClaudeStorage ? '' : syncWords(), html: accountHtml, wire: renderSyncCard },
  backup: { title: 'Backup', value: backupWords, html: backupHtml, wire: el => wireBackup(el, ()=>renderYouPage('backup')) }
};
const YOU_GROUPS = [
  ['Training', ['goal', 'equipment', 'season', 'rest', 'limits', 'lifting', 'points']],
  ['About you', ['name', 'watch', 'body']],
  ['App', ['theme', 'sound', 'buzz']],
  ['Account and data', ['sync', 'backup', 'privacy']],
  ['Learn', ['library', 'guide']]
];
const LINKS = { library: 'Exercise library', guide: 'How Breakside works' };
export const isYouPage = name => name === 'you' || (!!YOU_PAGES[name] && !YOU_PAGES[name].opens);

const rowHtml = (tag, id, title, value) => '<' + tag + ' class="row tap" id="you-' + id + '"><b class="main">' + title + '</b>' +
  '<span class="quiet" data-value="' + id + '">' + esc(value) + '</span>' + icon('chevron-right', 's') + '</' + tag.split(' ')[0] + '>';
function listHtml(){
  return YOU_GROUPS.map(([group, names])=>{
    const rows = names.map(name=> name === 'privacy' ? rowHtml('a href="privacy.html"', name, 'Privacy', '')
      : LINKS[name] ? rowHtml('button type="button"', name, LINKS[name], '')
      : YOU_PAGES[name].when && !YOU_PAGES[name].when() ? '' : rowHtml('button type="button"' + (YOU_PAGES[name].opens ? ' ' + YOU_PAGES[name].opens + ' aria-haspopup="dialog"' : ''), name, YOU_PAGES[name].title, YOU_PAGES[name].value())).join('');
    return rows && '<section class="list"><h3 class="quiet">' + group + '</h3>' + rows + '</section>';
  }).join('');
}

let drawnPage = '';
export function renderYouPage(name){
  const el = $('#panel-you'), page = YOU_PAGES[name], play = drawnPage === name ? watch(el) : ()=>{};
  drawnPage = name;
  el.innerHTML = '<h2 class="title-m" id="you-title" tabindex="-1">' + (page ? page.title : 'You') + '</h2>' + (page ? page.html() : '<div id="only-here"></div>' + listHtml());
  if(!page) paintOnlyHere();
  if(page && page.wire) page.wire(el);
  wireWhys(el);
  $$('button.row[id^="you-"]:not([data-open-limits])', el).forEach(row=>{ row.onclick = ()=> openPage(row.id.slice('you-'.length)); });
  play();
}
