// Deloads: which weeks have about half the sets. Outside the season it is week 4 of the strength
// wave. In-season, tournaments usually do the job, so it comes after six full weeks in a row.
// How much each exercise keeps is setShare in taper.js.
import { addDays, daysBetween, isDate, isObj, mondayOf, weekDates } from '../util.js';
import { events, planCache, progressionStart, saveSettings, settings, todayStr } from '../storage/state.js';
import { historyMode } from '../storage/sync.js';
import { getEventPhase, isMainEvent, taperLength, taperOn } from './calendar.js';
import { liftingStep, onBarbells } from './lifting.js';
import { firstKnownDay, getProgressionWeek, loggedOn, trainedOn } from './progression.js';
import { weeksTrainedBefore } from './scoring.js';
import { activeSeasonPhase, isPostWeek } from './season.js';
import { easedWeeks } from './time-away.js';

const TRAINED_WEEKS = 8, FULL_WEEKS = 6, WEEKS_BETWEEN = 3, TRAINING_DAYS = 3;

// New lifters don't need one: their loads are low. Weeks still to come count as trained.
function deloadsStarted(monday){
  const step = liftingStep(monday), ahead = Math.max(0, daysBetween(mondayOf(todayStr), monday) / 7);
  return step !== 'learn' && (onBarbells(step) || weeksTrainedBefore(monday) + ahead >= TRAINED_WEEKS);
}
const hasEvent = monday => weekDates(monday).some(d=>getEventPhase(d) || taperOn(d));
// A main event's taper that starts this week or next takes the place of a deload.
const mainTaperNear = monday => events.some(ev=>isMainEvent(ev) && ev.start > monday && addDays(ev.start, -taperLength(ev)) <= addDays(monday, 13));
// A main event is a break of its own, from the first day of its taper to its recovery days.
const hasMainEvent = monday => weekDates(monday).some(d=>[getEventPhase(d), taperOn(d)].some(x=>!!x && isMainEvent(x.event)));
// Whether the week gave the player no break. One still to come counts as full.
function wasFull(monday){
  const dates = weekDates(monday);
  return !hasEvent(monday) && (dates[6] >= todayStr || (dates.filter(trainedOn).length >= TRAINING_DAYS && dates.some(loggedOn)));
}

// Each deload is written down as its week starts, so that a new event or season can't make the
// week harder partway through, or make the app forget one that has been done.
const notedDeloads = () => { const n = settings.deloadWeeks; return isObj(n) && isDate(n.noted) && Array.isArray(n.weeks) ? n : null; };
// Without a signal nothing is written down yet, but a day trained or finished this week says what it was.
const startedAsDeload = monday => weekDates(monday).some(d=>planCache[d] && planCache[d].deload && planCache[d].why !== 'locked');
// Every deload up to that week, walking through the weeks on record and those to come.
export function deloadsUntil(last){
  const found = [];
  if(!progressionStart) return found;
  const now = mondayOf(todayStr), notes = notedDeloads(), eased = easedWeeks();
  let full = 0, sinceEasy = Infinity;
  for(let monday = mondayOf(firstKnownDay()); monday <= last; monday = addDays(monday, 7)){
    const easier = isPostWeek(monday) || eased.has(monday), noted = (!!notes && notes.weeks.indexOf(monday) >= 0) || (monday === now && startedAsDeload(now));
    const due = () => !easier && !mainTaperNear(monday) &&
      (activeSeasonPhase(monday) === 'inseason' ? full >= FULL_WEEKS && !hasEvent(monday) : getProgressionWeek(monday) === 4 && sinceEasy >= WEEKS_BETWEEN) && deloadsStarted(monday);
    const deload = !isPostWeek(monday) && (noted || (!(notes && monday <= notes.noted && monday < now) && due()));
    if(deload) found.push(monday);
    sinceEasy = deload || easier || hasMainEvent(monday) ? 0 : sinceEasy + 1;
    full = deload || easier || !wasFull(monday) ? 0 : full + 1;
  }
  return found;
}
export const isDeloadWeek = monday => deloadsUntil(monday).indexOf(monday) >= 0;
export async function noteDeloads(){
  const now = mondayOf(todayStr), old = notedDeloads();
  if(historyMode() !== 'save' || !progressionStart) return;
  const weeks = deloadsUntil(now);
  if(old && old.noted === now && old.weeks.join() === weeks.join()) return;
  settings.deloadWeeks = { noted: now, weeks };
  await saveSettings();
}
