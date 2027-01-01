// First-run setup: who still has to answer what, and the day a new player's training counts from.
// js/ui/setup.js asks. Where the player is in it stays on the device; the answers are settings like any other.
import { addDays, isDate, isObj, mondayOf } from '../util.js';
import { allLocalKeys, metaGet, metaSet, storageAPI } from '../storage/local.js';
import {
  activities, compliance, events, overloadLog, saveProgressionStart, saveSettings, setScoresFrom, settings, tests, todayStr, UNFINISHED
} from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { equipmentEntry } from './equipment.js';
import { goalOn, GOALS, hasGoal, nextGoal, noteGoalSteps } from './goals.js';
import { notePostWeeks, seasonMissing } from './season.js';

export const setupDue = () => !isDate(settings.setupDone);

// ---------- the name and the age ----------
export const NAME_LETTERS = 30;
export const cleanName = text => Array.from(String(text || '').replace(/\s+/g, ' ').trim()).slice(0, NAME_LETTERS).join('').trim();
export const playerName = () => typeof settings.name === 'string' ? cleanName(settings.name) : '';
export async function saveName(text){
  settings.name = cleanName(text);
  await saveSettings();
}
export async function confirmAdult(){
  settings.adult = true;
  await saveSettings();
}

// A Yes that is taken back. Of a new player the name goes too.
export async function notAdult(isNew){
  if(!settings.adult) return;
  settings.adult = false;
  if(isNew) settings.name = '';
  await saveSettings();
}

// ---------- who is asked what ----------
// Anything trained or logged before a day.
function trainedBefore(end){
  return allLocalKeys().some(k=>{ const [, date] = k.match(/^(?:check|swap|readiness):(.+)$/) || []; return !!date && date < end; }) ||
    [compliance, overloadLog].some(log=>Object.keys(log).some(date=>date < end)) || tests.concat(activities).some(x=>x.date < end);
}
// Whether a game or a practice is set on any day, past or to come.
export async function hasPlays(){
  for(const k of allLocalKeys()){
    if(k.indexOf('daystatus2:') !== 0) continue;
    const saved = await storageAPI.get(k);
    try { if(JSON.parse(saved.value).level > 0) return true; } catch(e){}
  }
  return false;
}
// Settings alone don't make someone a player, and nor do games once the age is answered: those can be from a setup that was
// left halfway, here or on another device.
export const alreadyTrains = async () => trainedBefore(UNFINISHED) || events.length > 0 || (!('adult' in settings) && await hasPlays());

const SETUP_ASKS = ['age', 'name', 'goal', 'equipment', 'week', 'season', 'watch'];
// The screens for this player, in order: all of them for a new one, and only what is missing for one who trains.
export async function stepsFor(trains){
  if(!trains) return ['welcome', ...SETUP_ASKS, 'ready'];
  const now = mondayOf(todayStr), missing = {
    age: !settings.adult, name: !playerName(), goal: !hasGoal(now) && !nextGoal(), equipment: !isObj(settings.equipment),
    week: !events.length && !await hasPlays(), season: seasonMissing(), watch: !isObj(settings.watch)
  };
  return SETUP_ASKS.filter(q=>missing[q]);
}

// ---------- a new player's first day ----------
// Nothing counts before setup is done: someone who stops halfway and comes back on Thursday has missed nothing.
export function startUncounted(isNew){
  setScoresFrom(isNew ? UNFINISHED : isDate(metaGet('newFrom', null)) ? metaGet('newFrom', null) : '');
}
// Makes a day the first one. A wrong tap the day before leaves no trace: no goal to climb up to, no time without a gym, no
// season that held this week. What was changed in You since then stays.
async function startCounting(from){
  const monday = mondayOf(from), isToday = from === todayStr, next = isToday && nextGoal(), goal = next ? next.goal : goalOn(monday), kit = settings.equipment, { has } = equipmentEntry();
  settings.goalPicks = (goal === GOALS[0].key ? [] : [{ from: monday, goal }]).concat(isToday ? [] : (settings.goalPicks || []).filter(x=>x.from > monday));
  settings.goalSteps = null;
  if(!isObj(kit) || !(kit.since > from)) settings.equipment = has === 'gym' ? null : { has, since: from, was: null, gone: from, before: null };
  settings.seasonHeld = null;
  settings.postWeeks = null;
  // Season dates and events decide from the first week on. Counting practices was for weeks before players gave dates.
  settings.seasonsSince = addDays(monday, -7);
  settings.foundationStart = from;
  settings.plansSince = from;
  await saveSettings();
  await saveProgressionStart(from);
  await notePostWeeks();
  await noteGoalSteps();
}
// For the week that *Ready* shows. Until the server has confirmed that the account is empty, nothing is put right: the account
// may have years of training, and what is saved here would replace it.
export async function previewStart(){
  if(historyMode() === 'save') await startCounting(todayStr);
}
export async function finishSetup(isNew){
  settings.setupDone = todayStr;
  await saveSettings();
  if(!isNew) return;
  metaSet('newFrom', todayStr);
  startUncounted(false);
  await settleStart();
}
// Training counts from the day setup was done. On a signed-in device that waits until the server has confirmed the history:
// an account that another device trained on keeps its own dates.
export async function settleStart(){
  const from = metaGet('newFrom', null);
  if(!isDate(from) || historyMode() !== 'save') return;
  if(!trainedBefore(from)) await startCounting(from);
  metaSet('newFrom', null);
  setScoresFrom('');
}
