// First-run setup: one question a screen, before there is a Today. A tap on an answer saves it and moves on. What is asked
// comes from engine/setup.js, and panels.js keeps each question in the phone's history.
import { GAME_LEVELS, ORDERED_DAYS, TRAINABLE } from '../data.js';
import { addDays, dayOfWeekName, esc, mondayOf } from '../util.js';
import { deletionRecord, deleteDeviceData } from '../storage/account.js';
import { exportBackup, importBackup } from '../storage/backup.js';
import { hasClaudeStorage, metaGet, metaSet } from '../storage/local.js';
import { settings, todayStr } from '../storage/state.js';
import { Sync, syncFail, syncLinked, syncNow, syncSignIn } from '../storage/sync.js';
import { equipmentEntry } from '../engine/equipment.js';
import { chooseGoal } from '../engine/goals.js';
import { changeEquipment } from '../engine/lifting.js';
import { askSeasonLater, saveSeasons, seasonProblem, seasonsGiven } from '../engine/season.js';
import {
  alreadyTrains, confirmAdult, finishSetup, hasPlays, NAME_LETTERS, notAdult, playerName, previewStart, saveName, setupDue, startUncounted, stepsFor
} from '../engine/setup.js';
import { annotateRows, loadWeekData } from '../engine/week.js';
import { FIRST_LEVEL, LEAST_LEVEL } from './day-state.js';
import { $, $$, ignoreNextTap, toast } from './dom.js';
import { fillWeeks } from './edit-week.js';
import { askEquipment, equipmentChoicesHtml } from './equipment.js';
import { icon, levelMark, remark } from './icons.js';
import { watch } from './motion.js';
import { clearPlace, goBack, openPage, openStep, setupStep, showTab } from './panels.js';
import { confirmSeasons } from './season.js';
import { accountHtml, NOT_LINKED, paintSyncState, renderSyncCard } from './sync-card.js';
import { changeGoal, goalAsked, goalChoicesHtml, LIGHT_THROWS } from './training-goal.js';
import { chooseWatch, watchChoicesHtml } from './watch-names.js';
import { weekDayHtml } from './week.js';

const WEEKS_FILLED = 8;   // after this one
const LONG_NAME = 14;   // letters that fit in the largest title
// What this device knows of a setup under way, or null. `steps` are the screens, which stay the same while it lasts, and `at`
// is where the player is. `said` are the questions answered, `week` the days as they were tapped, `filled` the dates they went on, `season` the one added here,
// and `linked` whether an account was linked. `signing` is a sign-in that may reload the page.
let plan = null;
const keep = more => { plan = Object.assign({}, plan, more); metaSet('setup', plan); };
export const isSettingUp = () => !!plan;
// Not for under 18s. It isn't a step: closing the app there asks again.
const NOT_YET = 'not-yet';
export const isSetupStep = id => !!plan && (id === NOT_YET || plan.steps.indexOf(id) > 0);
// The screens that Back goes through on the way to where the player was.
export const stepsToHere = () => plan.steps.slice(1, plan.steps.indexOf(plan.at) + 1);

async function begin(){
  const trains = await alreadyTrains(), steps = await stepsFor(trains);
  startUncounted(!trains);
  plan = null;
  metaSet('setup', null);
  if(!steps.length){ await finishSetup(false); return; }
  keep({ steps, at: steps[0], trains, said: [], linked: syncLinked() });
}
// Someone who already trains stays that, even if all they had was a game in Plan. A new player can turn out to train.
const turnsOutToTrain = async () => !plan.trains && await alreadyTrains();
// When the app opens, once what is saved has loaded.
export async function startSetup(){
  startUncounted(false);
  if(!setupDue()){ metaSet('setup', null); return; }
  const was = metaGet('setup', null);
  if(!was || !Array.isArray(was.steps) || was.steps.indexOf(was.at) < 0){ await begin(); return; }
  plan = was;
  if(await turnsOutToTrain()){ await begin(); return; }
  startUncounted(!plan.trains);
}
// What another device sent, a restore or a first sign-in can have answered it all, or changed who this is.
export async function setupAgain(){
  if(!plan) return;
  if(!setupDue()){
    plan = null;
    metaSet('setup', null);
    startUncounted(false);
  } else if(setupStep() === NOT_YET){ keep({ linked: syncLinked() }); return; }   // signed in to delete an account
  else if(await turnsOutToTrain() || plan.linked !== syncLinked()) await begin();
  else {
    if(!plan.trains) return;
    // Their questions so far stay, for Back. Those to come may have been answered.
    const here = plan.steps.slice(0, plan.steps.indexOf(plan.at) + 1), left = await stepsFor(true);
    // Their games have just come in, so *When do you play?* would only ask what the plan knows.
    if(plan.at === 'week' && !plan.filled && left.indexOf('week') < 0){ await begin(); clearPlace(); return; }
    keep({ steps: plan.steps.filter(s=>here.indexOf(s) >= 0 || left.indexOf(s) >= 0) });
    return;
  }
  clearPlace();
}

// ---------- moving on ----------
// One answer at a time: a second tap while the first is being saved does nothing.
let saving = false;
const stepNow = () => setupStep() || plan.steps[0];
async function giveAnswer(e, save){
  if(saving) return;
  saving = true;
  if(e) ignoreNextTap(e);
  const at = stepNow();
  // Data from an account can have ended it meanwhile, or started it again.
  try { if(await save() !== false && plan && at === stepNow()) await next(at); } finally { saving = false; }
}
async function next(at){
  const to = plan.steps[plan.steps.indexOf(at) + 1];
  if(plan.said.indexOf(at) < 0) keep({ said: plan.said.concat(at) });
  if(to) await openStep(to); else await finish();
}
async function finish(date = null){
  // Data from an account that never confirmed it may have come in since.
  if(!settings.adult){ await begin(); clearPlace(); await renderSetup(); return; }
  await finishSetup(!plan.trains);
  plan = null;
  metaSet('setup', null);
  paintSyncState();
  await showTab('day');
  if(date) openPage('date', date);
}

// ---------- the screens ----------
const answerButton = (attr, on, label) => '<button type="button" class="choice" ' + attr + ' aria-pressed="' + on + '">' + label + '</button>';
const setupTitle = (words, size = 'm') => '<h2 class="title-' + size + '" id="setup-title" tabindex="-1">' + words + '</h2>';
const leadLine = words => '<p class="setup-lead">' + words + '</p>';
const setupButton = (id, words, kind = '') => '<button type="button" class="button' + (kind && ' ' + kind) + '" id="' + id + '">' + words + '</button>';
const quietLink = (id, words, more = '') => '<div class="player-ways"><button type="button" class="link" id="' + id + '"' + more + '>' + words + '</button></div>';
const dockHtml = html => '<div class="dock">' + html + '</div>';
const isAnswered = step => plan.said.indexOf(step) >= 0;
const onTap = (id, fn) => { const b = $('#' + id); if(b) b.onclick = fn; };

// A sign-in that is under way, or has only just brought the page back.
let opening = false;   // the sign-in asked for here waits for Firebase to load
const isChecking = () => Sync.linking || (syncLinked() ? !!Sync.user && !Sync.loaded : !!plan.signing && Sync.starting);
// The end of Welcome: where the training is saved, or that there is an account. Either way the next tap goes on, signal or not.
function startWaysHtml(){
  const restore = '<button type="button" class="link" id="setup-restore">Restore from file</button>', go = setupButton('setup-start-now', 'Get started', 'main');
  const says = words => '<p role="status">' + words + '</p>', after = '<div class="player-ways">' + restore + '</div>';
  if(hasClaudeStorage) return go + after;
  if(opening) return says('Connecting to Google…') + setupButton('setup-start-now', 'Save on this device only') + after;
  if(isChecking()) return says('Checking your account…') + go + after;
  if(syncLinked()) return says(Sync.user ? 'You are signed in. This account has no training yet.' : 'Your account syncs when you have signal.') + go + after;
  // The signal went while the account was being looked at, so nothing goes to it yet.
  if(Sync.user) return says(NOT_LINKED + ' You can also start now.') + go + setupButton('setup-again', 'Try again') + after;
  return '<p>An account, made with Google, saves your training in the cloud. You can also make one later, in You.</p>' +
    setupButton('setup-sign-in', 'Create an account', 'main') + setupButton('setup-start-now', 'Save on this device only') +
    '<div class="player-ways"><button type="button" class="link" id="setup-have">I already have an account</button>' + restore + '</div>' +
    '<div class="player-ways"><a class="link" href="privacy.html">What is saved and who can see it</a></div>';
}
// The account can change by itself, while Welcome is open.
export function paintSetupAccount(){
  if(!plan) return;
  // An account with nothing in it has just been linked. Its first change from another device must not start the questions again.
  if(Sync.user && syncLinked() && !Sync.linking && !plan.linked) keep({ linked: true });
  const el = $('#setup-account');
  if(!el) return;
  const html = startWaysHtml(), at = document.activeElement;
  // A button that is being tapped stays the same one.
  if(el.dataset.says === html) return;
  const refocus = at && el.contains(at) && at.id;
  el.innerHTML = el.dataset.says = html;
  if(refocus) ($('#' + refocus) || $('#setup-start-now')).focus({ preventScroll: true });
  onTap('setup-start-now', e=>giveAnswer(e, ()=>{}));
  onTap('setup-restore', ()=>$('#setup-file').click());
  onTap('setup-again', e=>{ ignoreNextTap(e); syncNow(); });
  // Google's sign-in opens an account or makes one, so both ask for the same.
  ['setup-sign-in', 'setup-have'].forEach(id=>onTap(id, async e=>{
    // *Get started* can come under the finger right away.
    ignoreNextTap(e);
    opening = true;
    paintSetupAccount();
    await syncSignIn(()=>{
      const wanted = !!plan && stepNow() === 'welcome' && !Sync.user;
      opening = false;
      if(wanted) keep({ signing: true });
      paintSetupAccount();
      return wanted;
    });
    if(plan && !Sync.user) keep({ signing: false });
    paintSetupAccount();
  }));
}

const weekNow = () => plan.week || {};
function dayHtml(day){
  const { kind, level } = weekNow()[day];
  return '<section class="setup-day" data-part="' + day + '"><h3 class="heading">' + day + '</h3>' +
    '<div class="choices two" role="group" aria-label="' + day + ': practice or game">' + [['practice', 'Practice'], ['game', 'Game']].map(([k, name])=>answerButton('id="' + day + '-' + k + '" data-kind="' + k + '"', k === kind, name)).join('') + '</div>' +
    '<div class="choices how-hard' + (kind === 'practice' ? ' five' : '') + '" role="group" aria-label="' + day + ': how hard">' +
      GAME_LEVELS.filter(g=>g.level >= LEAST_LEVEL[kind]).map(g=>answerButton('id="' + day + '-level-' + g.level + '" data-level="' + g.level + '"', g.level === level, levelMark(g.level) + g.abbr)).join('') + '</div>' +
    '<p class="quiet">' + esc(GAME_LEVELS[level].label) + (kind === 'practice' && !GAME_LEVELS[level].blocksHeavy ? '. Your plan calls it a pickup day.' : '') + '</p></section>';
}
const daysChosen = () => ORDERED_DAYS.filter(day=>weekNow()[day]);
function setDay(day, to){
  const week = Object.assign({}, weekNow());
  if(to) week[day] = to; else delete week[day];
  keep({ week });
  return renderSetup();
}

// Someone who already trains loses only what was filled in here: a game from another device stays.
async function keepWeek(){
  if(plan.trains && !plan.filled && await hasPlays()) return;
  const ours = plan.filled || [], dates = [];
  for(let d = todayStr; d <= addDays(mondayOf(todayStr), 7 * WEEKS_FILLED + 6); d = addDays(d, 1)) if(weekNow()[dayOfWeekName(d)]) dates.push(d);
  keep({ filled: ours.concat(dates) });
  await fillWeeks(weekNow(), WEEKS_FILLED, plan.trains ? date=>ours.indexOf(date) >= 0 : true, ()=>!!plan && stepNow() === 'week');
}

const addedSeason = () => plan.season || { start: '', end: '' };
// The seasons without the one added here, which another answer replaces.
const otherSeasons = () => seasonsGiven().filter(s=>!plan.season || s.start !== plan.season.start || s.end !== plan.season.end);
async function keepSeason(){
  const season = { start: $('#setup-start').value, end: $('#setup-end').value }, problem = seasonProblem(season.start, season.end);
  if(problem){ toast(problem, 'warn'); return false; }
  if(plan.season && season.start === plan.season.start && season.end === plan.season.end) return true;
  const list = otherSeasons().concat(season);
  if(plan.trains){ if(!await confirmSeasons(false, season, list)) return false; } else await saveSeasons(list, true);
  keep({ season });
  return true;
}
async function noSeason(){
  if(plan.season){ await saveSeasons(otherSeasons(), false); keep({ season: null }); }
  await askSeasonLater();
}

// The seven days from today on, and the first with something to do. On a Friday most of this week is over.
async function firstWeek(){
  await previewStart();
  const days = [];
  for(const monday of [mondayOf(todayStr), addDays(mondayOf(todayStr), 7)]){
    const { week, rowsByDate } = await loadWeekData(monday);
    week.days.forEach(d=>{ const rows = rowsByDate[d.dateStr] || []; annotateRows(d, rows); days.push({ d, rows }); });
  }
  const shown = days.filter(x=>x.d.dateStr >= todayStr && x.d.dateStr <= addDays(todayStr, 6));
  return { shown, first: shown.find(({ d, rows })=>!d.status.isOff && (d.session || rows.some(r=>TRAINABLE.indexOf(r.color) >= 0))) };
}

// Each has its `html`, from what `load` found, and `wire`.
const SETUP_PAGES = {
  welcome: {
    html: ()=> '<div class="setup-open"><img class="on-dark" src="brand/logo.svg" alt="Breakside"><img class="on-light" src="brand/logo-on-light.svg" alt="Breakside">' + setupTitle('Train for ultimate, planned around your games.') +
      leadLine('For players 18 and older. A few short questions first, and you can change every answer later.') + '</div>' +
      dockHtml('<div id="setup-account"></div><input type="file" id="setup-file" aria-label="Backup file" accept="application/json,.json" hidden>'),
    wire(){
      paintSetupAccount();
      const file = $('#setup-file');
      file.onchange = ()=>{ const f = file.files && file.files[0]; if(f) importBackup(f); file.value = ''; };
    }
  },
  age: {
    html: ()=> setupTitle('Are you 18 or older?') + leadLine('The training is made for adults.') +
      '<div class="choices stack" role="group" aria-labelledby="setup-title">' + answerButton('id="setup-adult"', settings.adult === true, 'Yes, I am 18 or older') + answerButton('id="setup-under"', false, 'No') + '</div>',
    wire(){
      onTap('setup-adult', e=>giveAnswer(e, confirmAdult));
      onTap('setup-under', async e=>{ ignoreNextTap(e); await notAdult(!plan.trains); openStep(NOT_YET); });
    }
  },
  // Nobody is locked out of what they have saved, or of an account they have just made.
  [NOT_YET]: {
    html(){
      const account = Sync.user || syncLinked() || deletionRecord();
      return setupTitle('Breakside is for adults') + leadLine('The training was made for players who are 18 or older, and hasn\'t been checked for anyone younger. So Breakside stops here' + (plan.trains || account || isAnswered('age') ? '.' : ', and nothing was saved.')) +
        '<p>For training that suits your age, ask your coach or a physio. We would love to see you back at 18.</p>' +
        '<button type="button" class="link" id="setup-mistake">I tapped that by mistake</button>' +
        (plan.trains ? '<section class="list"><h3 class="heading">Your training so far</h3><p>It is yours. Download a copy, or delete it.</p><div class="acts">' + setupButton('setup-backup', 'Download backup') +
          (account ? '' : setupButton('setup-delete', 'Delete this device\'s data', 'plain')) + '</div></section>' : '') +
        (account ? '<section class="list"><h3 class="heading">Account and sync</h3>' + (Sync.user ? '' : '<p>To delete your account, sign in first.</p>') + accountHtml() + '</section>' : '');
    },
    wire(){
      onTap('setup-mistake', goBack);
      onTap('setup-backup', exportBackup);
      onTap('setup-delete', ()=>deleteDeviceData().catch(syncFail));
      renderSyncCard();
    }
  },
  name: {
    html: ()=> setupTitle('What should we call you?') + leadLine('A first name or a nickname.') +
      '<input class="input" id="setup-name" type="text" aria-labelledby="setup-title" maxlength="' + NAME_LETTERS + '" autocomplete="given-name" autocapitalize="words" enterkeyhint="next">' + dockHtml(setupButton('setup-next', 'Skip')),
    wire(){
      const box = $('#setup-name'), go = $('#setup-next');
      box.value = typed.name === undefined ? playerName() : typed.name;
      const paint = ()=>{ const some = !!box.value.trim(); go.textContent = some ? 'Continue' : 'Skip'; go.classList.toggle('main', some); };
      box.oninput = ()=>{ typed.name = box.value; paint(); };
      go.onclick = e=>giveAnswer(e, ()=>saveName(box.value));
      box.onkeydown = e=>{ if(e.key === 'Enter'){ e.preventDefault(); box.blur(); giveAnswer(null, ()=>saveName(box.value)); } };
      paint();
    }
  },
  goal: {
    html: ()=> setupTitle('How much do you want to train?') + leadLine('Every choice keeps your warm-ups and injury prevention.') + goalChoicesHtml(plan.trains || isAnswered('goal') ? goalAsked() : '') +
      '<div class="page-notes">' + remark(LIGHT_THROWS) + '</div>' + (plan.trains ? '' : dockHtml(quietLink('setup-goal-skip', 'Not sure? Start with Regular'))),
    wire(el){
      $$('[data-goal]', el).forEach(b=>{ b.onclick = e=>giveAnswer(e, ()=>plan.trains ? changeGoal(b.dataset.goal) : chooseGoal(b.dataset.goal)); });
      onTap('setup-goal-skip', e=>giveAnswer(e, ()=>chooseGoal('regular')));
    }
  },
  equipment: {
    html: ()=> setupTitle('What can you train with?') + leadLine('Go by most weeks. For a trip, you can change a single day.') + equipmentChoicesHtml(plan.trains || isAnswered('equipment') ? equipmentEntry().has : ''),
    wire(el){ $$('[data-equipment]', el).forEach(b=>{ b.onclick = e=>giveAnswer(e, ()=>plan.trains ? askEquipment(b.dataset.equipment) : changeEquipment(b.dataset.equipment)); }); }
  },
  week: {
    html(){
      const days = daysChosen();
      return setupTitle('When do you play?') + leadLine('Tap the days you have practice or a game most weeks.') +
        '<div class="choices days" role="group" aria-labelledby="setup-title">' + ORDERED_DAYS.map(day=>answerButton('id="day-' + day + '" data-weekday="' + day + '"', days.indexOf(day) >= 0, day.slice(0, 3) + '<span class="sr-only">' + day.slice(3) + '</span>')).join('') + '</div>' +
        days.map(dayHtml).join('') +
        (days.length ? '<div class="page-notes" data-part="how-long">' + remark('This fills the rest of this week and the next ' + WEEKS_FILLED + ' weeks. You can change any day in <b>Plan</b>.') + '</div>' : '') +
        dockHtml(setupButton('setup-next', days.length ? 'Continue' : 'No fixed days', days.length ? 'main' : ''));
    },
    wire(el){
      $$('[data-weekday]', el).forEach(b=>{ b.onclick = ()=>{ const day = b.dataset.weekday; setDay(day, weekNow()[day] ? null : { kind: 'practice', level: FIRST_LEVEL.practice }); }; });
      $$('.setup-day', el).forEach(box=>{
        const day = box.dataset.part;
        $$('[data-kind]', box).forEach(b=>{ b.onclick = ()=>{ if(b.dataset.kind !== weekNow()[day].kind) setDay(day, { kind: b.dataset.kind, level: FIRST_LEVEL[b.dataset.kind] }); }; });
        $$('[data-level]', box).forEach(b=>{ b.onclick = ()=>setDay(day, { kind: weekNow()[day].kind, level: Number(b.dataset.level) }); });
      });
      onTap('setup-next', e=>giveAnswer(e, keepWeek));
    }
  },
  season: {
    html: ()=> setupTitle('When is your season?') + leadLine('The one you are in, or the next one. Your plan builds up to it.') +
      '<div class="pair"><label class="field"><span>First day</span><input class="input" type="date" id="setup-start"></label><label class="field"><span>Last day</span><input class="input" type="date" id="setup-end"></label></div>' +
      '<p class="quiet">Play two, such as college and club? Add the other one later, in You.</p>' +
      dockHtml(setupButton('setup-next', 'Continue', 'main') + quietLink('setup-no-season', 'Not sure yet')),
    wire(){
      [['start', '#setup-start'], ['end', '#setup-end']].forEach(([key, id])=>{
        const box = $(id);
        box.value = typed[key] === undefined ? addedSeason()[key] : typed[key];
        box.oninput = ()=>{ typed[key] = box.value; };
      });
      onTap('setup-next', e=>giveAnswer(e, keepSeason));
      onTap('setup-no-season', e=>giveAnswer(e, noSeason));
    }
  },
  watch: {
    html: ()=> setupTitle('Do you wear a watch?') + leadLine('Your check-in then uses the same names as its app. Its numbers never change your plan.') + watchChoicesHtml(),
    wire(el){ $$('[data-watch]', el).forEach(b=>{ b.onclick = e=>giveAnswer(e, ()=>chooseWatch(b.dataset.watch)); }); }
  },
  ready: {
    load: firstWeek,
    html({ shown, first }){
      const name = playerName(), today = !first || first.d.dateStr === todayStr;
      return setupTitle('Your week is set' + (name ? ', ' + esc(name) : ''), name.length > LONG_NAME ? 'm' : 'l') +
        '<ol class="stops week">' + shown.map(({ d, rows })=>weekDayHtml(d, rows, false, false)).join('') + '</ol>' +
        dockHtml(setupButton('setup-done', today ? 'See today' : 'See your first session', 'main') + quietLink('setup-hurts', 'Something hurts right now?', ' data-open-limits aria-haspopup="dialog"'));
    },
    wire(el, { first }){
      onTap('setup-done', async e=>{
        if(saving) return;
        saving = true;
        ignoreNextTap(e);
        try { await finish(first && first.d.dateStr !== todayStr ? first.d.dateStr : null); } finally { saving = false; }
      });
    }
  }
};

// The path, as far as the disc has come. Only the questions count.
function setupHeadHtml(at){
  const asked = plan.steps.filter(s=>s !== 'welcome' && s !== 'ready'), n = asked.indexOf(at), done = at === 'ready' ? asked.length : n;
  if(done < 0) return at === NOT_YET ? backHtml : '';
  return (at === plan.steps[0] ? '' : backHtml) + '<div class="player-path"><div class="path still" role="img" aria-label="' + (at === 'ready' ? 'All questions answered' : 'Question ' + (n + 1) + ' of ' + asked.length) + '"><span class="path-line"><span class="path-stops">' +
    asked.map((s, i)=>'<i' + (i < done ? ' class="done"' : '') + '></i>').join('') + '<i class="end"></i></span>' +
    '<span class="path-flown" data-bar="path" style="width:' + Math.round(done / asked.length * 100) + '%"><i></i></span></span>' +
    (at === 'ready' ? '' : '<span class="path-count">' + (n + 1) + ' of ' + asked.length + '</span>') + '</div></div>';
}
const backHtml = '<button type="button" class="round" id="setup-back" aria-label="Back">' + icon('chevron-left') + '</button>';

// Someone who already trains meets this without having asked for it.
const NEW_QUESTIONS = '<p class="setup-note">Breakside now asks a few things once. Your training and your history stay as they are.</p>';
let drawn = { step: null, html: '' }, typed = {};   // what is in a box and not saved yet
export async function renderSetup(){
  const at = stepNow(), step = SETUP_PAGES[at], found = step.load ? await step.load() : null;
  if(!plan || at !== stepNow()) return;   // gone back meanwhile
  const el = $('#setup-step'), head = $('#setup-head'), html = (plan.trains && at === plan.steps[0] ? NEW_QUESTIONS : '') + step.html(found), moved = drawn.step !== at;
  // Nothing new: what is being typed stays.
  if(!moved && drawn.html === html) return;
  const order = plan.steps.concat(NOT_YET), way = !moved || drawn.step === null ? 0 : at === NOT_YET ? 1 : drawn.step === NOT_YET ? -1 : Math.sign(order.indexOf(at) - order.indexOf(drawn.step));
  if(moved) typed = {};
  drawn = { step: at, html };
  if(at !== NOT_YET && plan.at !== at) keep({ at });
  const playHead = watch(head), play = watch(el, way), top = setupHeadHtml(at);
  head.innerHTML = top;
  head.hidden = !top;
  el.innerHTML = '<div class="setup-page" data-turn="setup">' + html + '</div>';
  onTap('setup-back', goBack);
  step.wire(el, found);
  if(moved) try { window.scrollTo(0, 0); } catch(e){}
  playHead();
  play();
}

// ---------- the name in You ----------
export const namePageHtml = () => '<div class="fields"><label class="field"><span>First name or nickname</span><input class="input" id="you-name" type="text" maxlength="' + NAME_LETTERS + '" autocomplete="given-name" autocapitalize="words" enterkeyhint="done"></label></div>' +
  '<div class="acts">' + setupButton('name-save', 'Save name', 'main') + '</div>';
export function wireNamePage(el){
  const box = $('#you-name', el), save = async ()=>{
    const was = playerName();
    await saveName(box.value);
    box.value = playerName();
    paintSyncState();
    toast(playerName() ? 'Name saved.' : was ? 'Name removed.' : 'There is no name to save.', playerName() || was ? 'success' : 'warn');
  };
  box.value = playerName();
  $('#name-save', el).onclick = save;
  box.onkeydown = e=>{ if(e.key === 'Enter'){ e.preventDefault(); box.blur(); save(); } };
}
