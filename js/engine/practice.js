// The warm-up before a practice or game, and the Nordics and Copenhagens after practice:
// which parts a day gets and how much. Which days get Nordics is decided with the rest of
// the week, in planner.js.
import { findExercise } from '../data.js';
import { playsOn } from './calendar.js';
import { filmingNote } from './landing.js';
import { exerciseBlocked } from './limits.js';
import { ARM_CARE } from './throwing.js';

export const SESSION_WARM_UP = 'session_warm_up', HAMSTRING_CAT = 'posterior_chain_prehab', NORDIC = 'g1', COPENHAGEN = 'g2';
export const BALANCE_PART = 'g25';
// The parts in order. Easy runs take the place of the build-ups when a limit rules those out.
const PARTS = [['g23'], ['g24'], [BALANCE_PART], ['g26'], ['g27', 'g28']];
const BALANCE_SLOT = 2, WARM_UP_RUNS = 'g27', EASY_RUNS = 'g28';
const partOf = id => PARTS.findIndex(ids=>ids.indexOf(id) >= 0);
export const samePart = (a, b) => partOf(a) >= 0 && partOf(a) === partOf(b);

// The parts for one day. The short version, for games and for practices close to a
// tournament, leaves out balance.
export function warmUpParts(d){
  if(!d.session) return [];
  const noBalance = d.session === 'game' || d.status.source !== 'manual';
  return PARTS.map((ids, slot)=>({ slot, part: ids.map(findExercise).find(ex=>!exerciseBlocked(ex)) }))
    .filter(x=>x.part && !(noBalance && x.slot === BALANCE_SLOT));
}
// Landing drills go in after balance and before the cuts.
export const isBeforeLandings = slot => slot <= BALANCE_SLOT;

// Sets of Nordics or Copenhagens after 0, 1, 2 and 3 or more weeks that had them.
const NORDIC_SETS = [1, 2, 2, 3], BANK_SETS = 3;
export const nordicSetsFor = weeks => NORDIC_SETS[Math.min(weeks, NORDIC_SETS.length - 1)];
// Today's dose. A day saved before the build-up existed has no `nordicSets`, and keeps
// the three sets it showed. `groinSets` is only there when Copenhagens have a dose of their own.
export function doseNordic(ex, d){
  if((ex.id !== NORDIC && ex.id !== COPENHAGEN) || !d.nordicSets) return ex;
  const sets = d.nordicShort ? 1 : ex.id === COPENHAGEN && d.groinSets ? d.groinSets : d.nordicSets;
  const vol = sets + (ex.id === COPENHAGEN ? 'x20-30s/side' : d.nordicShort ? 'x3-4 slow' : 'x3-5 slow');
  return Object.assign({}, ex, { vol, timeShare: sets / BANK_SETS });
}

// A tournament has several games. A game the player set is one session, like a practice.
// One whose event was deleted since still reads as a tournament.
export const isTournament = d => d.session === 'game' && !playsOn(d.dateStr);

const TEAM_WARM_UP = ' If your team runs its own warm-up, jog first, or add the balance and any landings after the team\'s running. Tick the parts the team\'s covers.';
const laterGames = runs => 'Before each later game: 4–5 minutes of jogging and mobility, then two ' + runs;
// The same from the warm-up the day has left, once a check-in, a limit or easing back has changed it. '' with no
// warm-up: then the advice is to throw and walk through only. `hurt` leaves out the build-ups, which may have been
// ticked before the player said so.
export function laterGamesText(rows, hurt = false){
  const has = id => rows.some(r=>r.catKey === SESSION_WARM_UP && r.ex.id === id), runs = has(EASY_RUNS) ? 'easy runs' : has(WARM_UP_RUNS) && !hurt ? 'build-ups' : '';
  return !rows.some(r=>r.catKey === SESSION_WARM_UP) ? '' : runs ? laterGames(runs) + '.' : laterGames('').split(', then')[0] + '.';
}
// Puts the Nordic dose on a day's rows, and says when to do each part around the session.
export function doseSession(rows, d){
  const parts = rows.filter(r=>r.catKey === SESSION_WARM_UP), first = parts[0], last = parts[parts.length - 1];
  const landing = parts.length && rows.find(r=>r.catKey === 'landing');
  const armCare = rows.find(r=>r.catKey === ARM_CARE);
  const event = isTournament(d), session = d.session === 'game' ? 'the game' : 'practice';
  const noteFor = r => {
    if(r === last && event) return (r === first ? 'Before your first game. ' : '') + laterGames(r.ex.id === EASY_RUNS ? 'easy runs' : 'build-ups');
    if(r === first) return event ? 'Before your first game' : 'Before ' + session + '.' + (landing || parts.some(p=>p.ex.id === BALANCE_PART) ? TEAM_WARM_UP : '');
    if(r === landing) return 'Before the cuts, while fresh' + filmingNote(d);
    if(!d.session || event) return r.orderNote;
    if(r.catKey === 'warm_up') return 'After ' + session + ', before you lift';
    if(r.catKey === ARM_CARE) return r === armCare ? 'After ' + session + ', not before' : r.orderNote;
    if(r.catKey === HAMSTRING_CAT) return d.nordicShort ? 'After ' + session + '. One short set' + (d.back && d.back.post ? '' : ', because your next session is close') : 'After ' + session + ', not before';
    return r.orderNote;
  };
  return rows.map(r=>{
    const ex = r.catKey === HAMSTRING_CAT ? doseNordic(r.ex, d) : r.ex, orderNote = noteFor(r);
    return ex === r.ex && orderNote === r.orderNote ? r : Object.assign({}, r, { ex, orderNote });
  });
}
