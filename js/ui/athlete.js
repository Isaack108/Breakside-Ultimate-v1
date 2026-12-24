// The Athlete tab: season, tier gate, limits, load history and activities, plus the
// test battery dialog.
import { EXERCISES, ORDERED_DAYS, SEASON_PHASES } from '../data.js';
import { addDays, esc, formatShort, isDate } from '../util.js';
import {
  activities, compliance, overloadLog, readinessCache, saveActivities, saveSettings, saveTests, setActivities,
  settings, tests, todayStr
} from '../storage/state.js';
import { activeSeasonPhase, IN_SEASON_WEEK_GAMES, IN_SEASON_WINDOW_GAMES } from '../engine/calendar.js';
import { isAdvanced, limitsActive } from '../engine/limits.js';
import { restingHrBaseline, RHR_ELEVATED_BPM, RHR_MIN_SAMPLES } from '../engine/readiness.js';
import {
  adherenceInWindow, evaluateTest, FOUNDATION_WEEKS_REQUIRED, latestTest, maybeAutoUnlockTier, missedInWindow,
  TEST_TARGETS, tierGateStatus
} from '../engine/scoring.js';
import { epley1RM } from '../engine/volume.js';
import { renderBank } from './bank.js';
import { $, $$, toast } from './dom.js';
import { limitsBannerHtml } from './limits.js';
import { MAIN_LIFTS } from './rest-timer.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { renderSyncCard } from './sync-card.js';
import { renderDays } from './week.js';
import { stravaAuthUrl, stravaCanRefresh, stravaConnected, stravaSync } from '../strava.js';

// ---------- render: athlete panel ----------
export function renderAthlete(){
  const el = $('#panel-athlete');
  const phase = activeSeasonPhase();
  const gate = tierGateStatus();
  const prog = gate.prog;
  const adherence14 = adherenceInWindow(14);
  const missed14 = missedInWindow(14);
  const weeksPct = Math.min(100, Math.round(100 * prog.adherentWeeks / FOUNDATION_WEEKS_REQUIRED));

  const testRow = (k)=>{
    const t = gate.ev[k];
    const badge = t.value == null ? '<span class="hp-badge none">not tested</span>'
      : (t.pass ? '<span class="hp-badge pass">pass</span>' : '<span class="hp-badge fail">gap</span>');
    return '<div class="hp-test-row"><div class="hp-test-name">' + t.name + '</div>' +
      '<div class="hp-test-val">' + (t.value == null ? '—' : t.value) + ' &nbsp;/&nbsp; ' + t.target + '</div>' + badge + '</div>';
  };

  const mainLifts = MAIN_LIFTS;   // the contrast complexes' heavy part is a squat or trap-bar pull
  const liftRows = [];
  Object.keys(overloadLog).sort().reverse().forEach(d=>{
    Object.keys(overloadLog[d]).forEach(k=>{
      const r = overloadLog[d][k];
      liftRows.push(Object.assign({date:d}, r));
    });
  });
  const bestByEx = {};
  liftRows.forEach(r=>{
    const e = epley1RM(r.w, r.reps, r.rpe);
    if(e == null) return;
    if(!bestByEx[r.exId] || e > bestByEx[r.exId].e1rm) bestByEx[r.exId] = {e1rm:e, date:r.date, w:r.w, reps:r.reps, rpe:r.rpe};
  });
  const exName = id => {
    for(const c of Object.keys(EXERCISES)){
      for(const cat of EXERCISES[c]){
        const f = cat.list.find(x=>x.id===id);
        if(f) return f.name;
      }
    }
    return id;
  };
  const bestSquatE1RM = mainLifts.map(id=>bestByEx[id]).filter(Boolean).reduce((m,x)=> (!m || x.e1rm > m.e1rm) ? x : m, null);

  const recentReadiness = [];
  for(let i=0;i<7;i++){
    const d = addDays(todayStr, -i);
    const r = readinessCache[d];
    if(r && r.logged) recentReadiness.push({date:d, r});
  }
  const recentActivities = activities.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8);

  el.innerHTML =
    '<div class="hp-ref-card">' +
      '<h3>Season Phase</h3>' +
      '<p>Off-season carries the highest strength and skill volume; in-season drops strength <i>volume</i> while holding intensity, because the games are the load. Auto-detect switches to in-season when a tournament or tryout is within four weeks, or when a week has ' + IN_SEASON_WEEK_GAMES + '+ Medium-or-harder games (or ' + IN_SEASON_WINDOW_GAMES + '+ across the surrounding three weeks); an event 4–10 weeks out means pre-season.</p>' +
      '<div class="hp-seg" id="hp-season-seg">' +
        ['auto','offseason','preseason','inseason'].map(k=>
          '<button class="hp-seg-btn' + (settings.seasonPhase===k?' on':'') + '" data-phase="' + k + '">' +
          (k==='auto'?'Auto':SEASON_PHASES[k].label) + '</button>').join('') +
      '</div>' +
      '<div class="hp-sub">Currently applying <b style="color:var(--ink)">' + SEASON_PHASES[phase].label + '</b>' +
        (settings.seasonPhase==='auto' ? ' this week (auto-detected from your events and games)' : '') + ' — ' + SEASON_PHASES[phase].desc +
        '<br>Multipliers: Orange &times;' + SEASON_PHASES[phase].mult.orange + ' · Red &times;' + SEASON_PHASES[phase].mult.red +
        ' · Blue &times;' + SEASON_PHASES[phase].mult.blue + ' · Skill &times;' + SEASON_PHASES[phase].mult.skill + '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Weekly Rest Day</h3>' +
      '<p>Every week keeps one day free of training. Auto picks the day that fits around your games best, usually one wedged between hard sessions. A game or practice always takes priority over a chosen rest day, so you can still play any day: the rest day moves for that week.</p>' +
      '<div class="hp-field" style="margin-bottom:0"><label for="hp-rest-day">Preferred rest day</label>' +
        '<select id="hp-rest-day">' + ['auto'].concat(ORDERED_DAYS).map(k=>
          '<option value="' + k + '"' + ((settings.restDay || 'auto') === k ? ' selected' : '') + '>' + (k === 'auto' ? 'Auto' : k) + '</option>').join('') +
        '</select></div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Injuries &amp; Limits</h3>' +
      '<p>Hurt something? Mark what hurts rather than the diagnosis. Each area (top-speed sprinting, jumping, running, the main lifts, pulling and grip, throwing, catching) can be Full, Easier or Skip, and single exercises can be skipped by name. The plan works around it from today on.</p>' +
      (limitsActive() ? limitsBannerHtml()
        : '<div class="hp-sub" style="margin-top:0">No limits set: you get the full plan.</div><div class="hp-btn-row"><button class="hp-btn" data-open-limits>Set limits</button></div>') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Athletic Base' + (isAdvanced() ? ' <span class="hp-badge pass">advanced unlocked</span>' : ' <span class="hp-badge locked">foundation tier</span>') + '</h3>' +
      '<p>Advanced work — top-speed sprints, 180° turns, depth-jump contrast complexes, overspeed sprints, live layout D — assumes a strength and landing-mechanics base already exists. Skipping that base is one of the most common avoidable injury paths, so it is gated on both time served and a test battery.</p>' +
      '<div style="font-family:\'JetBrains Mono\'; font-size:12px; color:var(--ink-dim);">Adherent foundation weeks: <b style="color:var(--ink)">' +
        prog.adherentWeeks + ' / ' + FOUNDATION_WEEKS_REQUIRED + '</b>' +
        (prog.weeksLogged > prog.adherentWeeks ? ' (' + (prog.weeksLogged - prog.adherentWeeks) + ' logged week(s) below the 80% floor did not count)' : '') + '</div>' +
      '<div class="hp-bar"><div class="hp-bar-fill" style="width:' + weeksPct + '%; background:' + (prog.timeMet ? 'var(--green)' : 'var(--orange)') + '"></div></div>' +
      '<div style="margin-top:14px;">' + ['relStrength','jump','landing','conditioning'].map(testRow).join('') + '</div>' +
      '<div class="hp-sub">' +
        (gate.test ? 'Last tested ' + formatShort(gate.test.date) + ' · next retest ' + formatShort(gate.retestDue) +
          (gate.retestOverdue ? ' <b style="color:var(--orange)">(overdue)</b>' : '') : 'No test battery logged yet.') +
      '</div>' +
      (isAdvanced() ? '<div class="hp-sub" style="color:var(--green)">Advanced tier unlocked' +
          (settings.tierUnlockedAt ? ' on ' + formatShort(settings.tierUnlockedAt) : '') +
          (settings.tierManualOverride ? ' by manual override' : '') +
          '. The generator now builds dedicated single-quality days and can prescribe advanced exercises.</div>'
        : (gate.failing.length && gate.test
            ? '<div class="hp-sub">Not yet unlocked. The specific gap' + (gate.failing.length>1?'s are':' is') + ': <b style="color:var(--orange)">' +
              gate.failing.map(k=>gate.ev[k].name).join('; ') + '</b>' + (prog.timeMet ? '' : ' — and the ' + FOUNDATION_WEEKS_REQUIRED + '-week time minimum is not met yet') + '.</div>'
            : '<div class="hp-sub">Not yet unlocked — ' + (
                !gate.test ? 'log a test battery to check the physical standards.'
                : 'all four physical standards are met. The time minimum is what is left: <b style="color:var(--orange)">' +
                  prog.adherentWeeks + ' of ' + FOUNDATION_WEEKS_REQUIRED + '</b> adherent weeks banked.'
              ) + '</div>')) +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn primary" id="hp-open-test">Log test battery</button>' +
        (isAdvanced()
          ? '<button class="hp-btn danger" id="hp-tier-down">Return to Foundation</button>'
          : '<button class="hp-btn danger" id="hp-tier-override">Override: unlock advanced</button>') +
      '</div>' +
      (bestSquatE1RM ? '<div class="hp-sub">Best logged e1RM from your training log: <b style="color:var(--ink)">' + esc(bestSquatE1RM.e1rm) +
        '</b> (' + esc(bestSquatE1RM.w) + ' x ' + esc(bestSquatE1RM.reps) + ' on ' + formatShort(bestSquatE1RM.date) + ') — use it in the test form.</div>' : '') +
      (tests.length > 1 ? '<table class="hp-mini-table"><tr><th>Date</th><th>Rel. str.</th><th>Jump ratio</th><th>300yd</th></tr>' +
        tests.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6).map(t=>{
          const e = evaluateTest(t);
          return '<tr><td class="mono">' + esc(t.date) + '</td><td class="mono">' + esc(e.relStrength.value||'—') + '</td><td class="mono">' +
            esc(e.jump.value||'—') + '</td><td class="mono">' + esc(e.conditioning.value||'—') + '</td></tr>';
        }).join('') + '</table>' : '') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Progressive Overload Log</h3>' +
      '<p>Every Orange exercise has a log button (&#9638;) on its row. Logging the weight, reps and RPE you actually used is what turns the 4-week wave from a displayed target into something verifiable — week 3 should be heavier than week 1 at the same RPE, and if it is not, the wave is not working. In Foundation, your weights should climb as every set reaches 10 reps.</p>' +
      (Object.keys(bestByEx).length
        ? '<table class="hp-mini-table"><tr><th>Lift</th><th>Best e1RM</th><th>From</th><th>When</th></tr>' +
          Object.keys(bestByEx).sort((a,b)=>bestByEx[b].e1rm-bestByEx[a].e1rm).slice(0,10).map(id=>
            '<tr><td>' + esc(exName(id)) + '</td><td class="mono">' + esc(bestByEx[id].e1rm) + '</td><td class="mono">' +
            esc(bestByEx[id].w) + ' x ' + esc(bestByEx[id].reps) + ' @ ' + esc(bestByEx[id].rpe) + '</td><td class="mono">' + esc(bestByEx[id].date) + '</td></tr>').join('') +
          '</table>'
        : '<div class="hp-sub">Nothing logged yet. Open a strength day, tap &#9638; on a lift, and log the set.</div>') +
      '<div class="hp-grid2" style="margin-top:14px;">' +
        '<div class="hp-field"><label>Bodyweight (lb)</label>' + stepperHtml('bodyweight', settings.bodyweight, {step:1, min:60, max:400, def:165, sub:'lb'}) + '</div>' +
        '<div class="hp-field"><label>Height (in)</label>' + stepperHtml('height', settings.height, {step:1, min:48, max:90, def:70, sub:'in'}) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Adherence &amp; Missed Sessions</h3>' +
      '<p>A prescribed day left entirely unchecked past end-of-day is logged as a missed session. Missed sessions earn half credit toward recovery-week detection and trim the next week down, instead of the generator assuming you absorbed work you did not do. Medium-or-harder games and practices count as played on their own; the recovery work on those days is optional. A casual pickup day still has work that counts. Explicitly marking a day off is always cleaner than ghosting it.</p>' +
      '<div style="font-family:\'JetBrains Mono\'; font-size:12px; color:var(--ink-dim); line-height:1.8;">' +
        '14-day adherence: <b style="color:var(--ink)">' + (adherence14 == null ? 'no data yet' : Math.round(adherence14*100) + '%') + '</b><br>' +
        'Missed sessions (14d): <b style="color:' + (missed14>=2?'var(--red)':'var(--ink)') + '">' + missed14 + '</b><br>' +
        'Tracking since: ' + formatShort(settings.foundationStart) +
      '</div>' +
      (Object.keys(compliance).length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Done</th><th>Status</th></tr>' +
          Object.keys(compliance).sort().reverse().slice(0,10).map(d=>
            '<tr><td class="mono">' + esc(d) + '</td><td class="mono">' + esc(compliance[d].d) + '/' + esc(compliance[d].p) + '</td><td class="mono">' +
            esc(compliance[d].status) + '</td></tr>').join('') + '</table>'
        : '') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Readiness Inputs (Garmin Forerunner 55)</h3>' +
      '<p>Log these each morning on the <b style="color:var(--ink)">Today</b> tab: Body Battery at wake-up, sleep hours, resting heart rate and yesterday\'s average stress, plus soreness (which no watch can measure). The Forerunner 55 has no Sleep Score, HRV Status or Training Readiness, so the app does not ask for them. Garmin has no accessible personal API — the Connect Developer Program is partner-gated — so these are quick manual entries rather than a sync.</p>' +
      (restingHrBaseline(addDays(todayStr, 1)) != null
        ? '<div class="hp-sub" style="margin-top:0">Your resting-HR baseline (median of the last four weeks): <b style="color:var(--ink)">' + restingHrBaseline(addDays(todayStr, 1)) + ' bpm</b>. A morning ' + RHR_ELEVATED_BPM + '+ bpm above it trims that day to 85%.</div>'
        : '<div class="hp-sub" style="margin-top:0">Log resting HR on ' + RHR_MIN_SAMPLES + '+ mornings and the app learns your baseline, then trims days when it runs ' + RHR_ELEVATED_BPM + '+ bpm high.</div>') +
      (recentReadiness.length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Body Batt.</th><th>Sleep h</th><th>RHR</th><th>Stress</th><th>Sore</th></tr>' +
          recentReadiness.map(x=>'<tr><td class="mono">' + esc(x.date) + '</td><td class="mono">' + esc(x.r.bodyBattery ?? '—') + '</td><td class="mono">' +
            esc(x.r.sleep) + '</td><td class="mono">' + esc(x.r.restingHr ?? '—') + '</td><td class="mono">' + esc(x.r.avgStress ?? '—') + '</td><td class="mono">' +
            esc(x.r.soreness) + '</td></tr>').join('') + '</table>'
        : '<div class="hp-sub">No check-ins logged in the last 7 days. Unlogged days train at full prescription — no data is not treated as bad data.</div>') +
      '<div class="hp-grid2" style="margin-top:14px;">' +
        '<div class="hp-field"><label>Avg point length (s) — feeds advanced RSA</label>' + stepperHtml('avgPointLength', settings.avgPointLength, {step:5, min:15, max:180, def:90, sub:'sec'}) + '</div>' +
        '<div class="hp-field"><label>300-yd shuttle target (s)</label>' + stepperHtml('shuttleTarget', Math.min(TEST_TARGETS.shuttleMax, settings.shuttleTarget), {step:1, min:45, max:TEST_TARGETS.shuttleMax, def:68, sub:'sec'}) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Activity Log &amp; Strava</h3>' +
      '<p>Strava carries per-activity duration, heart rate and calories, which is enough to confirm a prescribed session actually happened and how hard it was. An activity logged on a day you never checked off downgrades that day from <i>missed</i> to <i>logged externally</i>. Strava does <b style="color:var(--ink)">not</b> carry Body Battery, sleep or stress — that data is Garmin-proprietary and never enters Strava\'s data model, which is why the manual entries above are not redundant with this.</p>' +
      '<p><b style="color:var(--ink)">The OAuth constraint:</b> the code-to-token exchange needs a client secret, which cannot live in a client-side file. Paste a short-lived access token for a one-off sync, or deploy the included <code>strava-proxy-worker.js</code> and point the proxy field at it for a durable connection. Sandboxed artifact frames also block outbound requests — sync works when this file is opened directly in a browser.</p>' +
      '<div class="hp-field"><label>Strava access token (expires in ~6h)</label><input type="password" id="hp-strava-token" placeholder="paste token for a one-off sync" value="' + esc(settings.stravaToken) + '"></div>' +
      '<div class="hp-grid2">' +
        '<div class="hp-field"><label>Strava client ID (for proxy flow)</label><input type="text" id="hp-strava-client" value="' + esc(settings.stravaClientId) + '" placeholder="12345"></div>' +
        '<div class="hp-field"><label>Token-exchange proxy base URL</label><input type="text" id="hp-strava-proxy" value="' + esc(settings.stravaProxy) + '" placeholder="https://your-worker.workers.dev"></div>' +
      '</div>' +
      '<div class="hp-btn-row">' +
        '<button class="hp-btn" id="hp-strava-save">Save credentials</button>' +
        '<button class="hp-btn" id="hp-strava-connect">Connect via proxy</button>' +
        '<button class="hp-btn primary" id="hp-strava-sync">Sync activities</button>' +
      '</div>' +
      '<div class="hp-sub" id="hp-strava-status">' + (stravaConnected()
        ? (stravaCanRefresh() ? 'Connected via proxy — the token refreshes automatically' : 'Token present') +
          (settings.stravaLastSync ? ' · last sync ' + formatShort(settings.stravaLastSync) : '') + '.'
        : 'Not connected.') + '</div>' +
      '<div style="border-top:1px solid var(--line); margin-top:16px; padding-top:14px;">' +
        '<label style="font-family:\'JetBrains Mono\'; font-size:11px; color:var(--ink-dim); text-transform:uppercase; letter-spacing:0.05em;">Log an activity by hand</label>' +
        '<div class="hp-grid2" style="margin-top:10px;">' +
          '<div class="hp-field"><label>Date</label><input type="date" id="hp-act-date" value="' + todayStr + '"></div>' +
          '<div class="hp-field"><label>Type</label><input type="text" id="hp-act-type" placeholder="e.g. Ultimate, Lift, Run"></div>' +
        '</div>' +
        '<div class="hp-grid2">' +
          '<div class="hp-field"><label>Duration (min)</label>' + stepperHtml('min', 60, {step:5, min:5, max:300, def:60, sub:'min'}) + '</div>' +
          '<div class="hp-field"><label>Avg HR (optional)</label>' + stepperHtml('hr', null, {step:5, min:60, max:220, def:150, sub:'bpm', nullable:true}) + '</div>' +
        '</div>' +
        '<div class="hp-btn-row"><button class="hp-btn" id="hp-act-add">Add activity</button></div>' +
      '</div>' +
      (recentActivities.length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Type</th><th>Min</th><th>HR</th><th>Src</th><th></th></tr>' +
          recentActivities.map(a=>'<tr><td class="mono">' + esc(a.date) + '</td><td>' + esc(a.type) + '</td><td class="mono">' + esc(a.min ?? '—') +
            '</td><td class="mono">' + esc(a.hr ?? '—') + '</td><td class="mono">' + esc(a.source) + '</td>' +
            '<td><button class="hp-event-delete" data-act-del="' + esc(a.id) + '" title="Delete" aria-label="Delete ' + esc(a.type) + ' on ' + esc(a.date) + '">✕</button></td></tr>').join('') + '</table>'
        : '') +
    '</div>' +

    '<div class="hp-ref-card" id="hp-sync-card">' +
      '<h3>Data, Backup &amp; Sync</h3>' +
      '<div id="hp-sync-card-body"></div>' +
    '</div>';
  renderSyncCard();

  // season phase
  $$('#hp-season-seg .hp-seg-btn', el).forEach(btn=>{
    btn.onclick = async ()=>{
      settings.seasonPhase = btn.dataset.phase;
      await saveSettings();
      renderAthlete();
      renderDays();
    };
  });
  $('#hp-rest-day', el).onchange = async (e)=>{
    settings.restDay = e.target.value;
    await saveSettings();
    toast(settings.restDay === 'auto' ? 'Rest day: picked automatically each week.' : 'Rest day: ' + settings.restDay + ', unless a game is on it.', 'success');
    renderDays();
  };
  // settings steppers
  wireSteppers(el, settings, async ()=>{ await saveSettings(); renderDays(); });

  $('#hp-open-test', el).onclick = ()=> renderTestModal();
  const overrideBtn = $('#hp-tier-override', el);
  if(overrideBtn) overrideBtn.onclick = async ()=>{
    if(!confirm('Unlock advanced tier without passing the gate?\n\nThe gate exists because depth-jump contrast work and live layout D assume a strength and landing base. Only do this if you genuinely have years of that base already.')) return;
    settings.tier = 'advanced';
    settings.tierUnlockedAt = todayStr;
    settings.tierManualOverride = true;
    await saveSettings();
    renderAthlete(); renderBank(); renderDays();
  };
  const downBtn = $('#hp-tier-down', el);
  if(downBtn) downBtn.onclick = async ()=>{
    if(!confirm('Return to Foundation tier? Advanced exercises will be removed from generated sessions.')) return;
    settings.tier = 'foundation';
    settings.tierManualOverride = false;
    await saveSettings();
    renderAthlete(); renderBank(); renderDays();
  };

  $('#hp-strava-save', el).onclick = async ()=>{
    const token = $('#hp-strava-token', el).value.trim();
    // A newly pasted token gets a fresh ~6h window; before, a new token pasted
    // over an expired one inherited the old expiry and read as expired at once.
    if(token !== settings.stravaToken){
      settings.stravaToken = token;
      settings.stravaTokenExp = token ? Math.floor(Date.now()/1000) + 6*3600 : 0;
    }
    settings.stravaClientId = $('#hp-strava-client', el).value.trim();
    settings.stravaProxy = $('#hp-strava-proxy', el).value.trim();
    if(settings.stravaProxy && !/^https:\/\//i.test(settings.stravaProxy)){
      toast('The proxy URL should start with https://', 'warn');
    }
    await saveSettings();
    $('#hp-strava-status', el).textContent = 'Saved.';
  };
  $('#hp-strava-connect', el).onclick = ()=>{
    const url = stravaAuthUrl();
    if(!url){ $('#hp-strava-status', el).textContent = 'Set both a client ID and a proxy base URL first (then Save credentials).'; return; }
    if(!confirm('Open Strava authorization in this tab? Your proxy must be deployed and reachable first.')) return;
    location.href = url;
  };
  $('#hp-strava-sync', el).onclick = ()=> stravaSync($('#hp-strava-status', el));

  const actState = { min: 60, hr: null };
  wireSteppers($('#hp-act-add', el).closest('.hp-ref-card'), actState);
  $('#hp-act-add', el).onclick = async ()=>{
    const date = $('#hp-act-date', el).value;
    const type = $('#hp-act-type', el).value.trim().slice(0, 60) || 'Activity';
    if(!isDate(date)){ toast('Pick a date for the activity.', 'warn'); return; }
    activities.push({ id:'mn_'+Date.now(), date, type, min: actState.min, hr: actState.hr, kcal:null, source:'manual', name:'' });
    activities.sort((a,b)=>a.date.localeCompare(b.date));
    await saveActivities();
    renderAthlete(); renderDays();
  };
  $$('[data-act-del]', el).forEach(btn=>{
    btn.onclick = async ()=>{
      setActivities(activities.filter(a=>a.id !== btn.dataset.actDel));
      await saveActivities();
      renderAthlete(); renderDays();
    };
  });
}

// ---------- render: test battery modal ----------
function renderTestModal(){
  const modal = $('#hp-test-modal');
  const prev = latestTest();
  const state = {
    bw: prev ? prev.bw : settings.bodyweight,
    oneRm: prev ? prev.oneRm : null,
    jump: prev ? prev.jump : null,
    height: prev ? prev.height : settings.height,
    shuttle: prev ? prev.shuttle : null,
    shuttleTarget: settings.shuttleTarget
  };
  const landing = { a:false, b:false, c:false };

  $('#hp-test-body').innerHTML =
    '<div class="hp-field"><label>Squat or trap-bar deadlift — estimated 1RM (lb)</label>' +
      stepperHtml('oneRm', state.oneRm, {step:5, min:0, max:800, def:225, sub:'lb'}) +
      '<div class="hp-readiness-note">Target is at least ' + TEST_TARGETS.relStrength + 'x bodyweight. Epley from a heavy set of 3-5 is fine — no need for a true 1RM attempt.</div></div>' +
    '<div class="hp-field"><label>Bodyweight (lb)</label>' + stepperHtml('bw', state.bw, {step:1, min:60, max:400, def:165, sub:'lb'}) + '</div>' +
    '<div class="hp-field"><label>Standing broad jump (in)</label>' + stepperHtml('jump', state.jump, {step:1, min:20, max:150, def:84, sub:'in'}) +
      '<div class="hp-readiness-note">Target is at least ' + TEST_TARGETS.jumpRatio + 'x your height. Standing start, both feet, stick the landing.</div></div>' +
    '<div class="hp-field"><label>Height (in)</label>' + stepperHtml('height', state.height, {step:1, min:48, max:90, def:70, sub:'in'}) + '</div>' +
    '<div class="hp-field"><label>Landing mechanics self-check — all three required</label>' +
      '<div class="hp-readiness-buttons" style="flex-direction:column; gap:8px;">' +
        '<button class="hp-readiness-btn-option" data-land="a">Quiet landing (no audible thud)</button>' +
        '<button class="hp-readiness-btn-option" data-land="b">No knee valgus (knees track over toes)</button>' +
        '<button class="hp-readiness-btn-option" data-land="c">3-second stable stick, no wobble</button>' +
      '</div>' +
      '<div class="hp-readiness-note">Film it from the front on your phone. Be honest — this is the test that protects your knees.</div></div>' +
    '<div class="hp-field"><label>300-yard shuttle (seconds)</label>' + stepperHtml('shuttle', state.shuttle, {step:0.5, min:40, max:150, digits:1, def:70, sub:'sec'}) + '</div>' +
    '<div class="hp-field"><label>Your shuttle target (seconds)</label>' + stepperHtml('shuttleTarget', state.shuttleTarget, {step:1, min:45, max:TEST_TARGETS.shuttleMax, def:68, sub:'sec'}) + '</div>';

  wireSteppers($('#hp-test-body'), state);
  $$('[data-land]', $('#hp-test-body')).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      const k = btn.dataset.land;
      landing[k] = !landing[k];
      btn.classList.toggle('selected', landing[k]);
    };
  });

  $('#hp-test-save').onclick = async ()=>{
    if(state.oneRm == null || state.jump == null){ toast('Log at least the strength and jump numbers.', 'warn'); return; }
    tests.push({
      id: 't_' + Date.now(), date: todayStr,
      bw: state.bw, oneRm: state.oneRm, jump: state.jump, height: state.height,
      landA: landing.a, landB: landing.b, landC: landing.c,
      shuttle: state.shuttle, shuttleTarget: state.shuttleTarget
    });
    await saveTests();
    settings.bodyweight = state.bw;
    settings.height = state.height;
    settings.shuttleTarget = state.shuttleTarget;
    await saveSettings();
    const unlockedNow = await maybeAutoUnlockTier();
    modal.classList.remove('open');
    renderAthlete(); renderBank(); renderDays();
    if(unlockedNow) toast('Advanced tier unlocked — you met the ' + FOUNDATION_WEEKS_REQUIRED + '-week adherence minimum and passed every test. Top-speed sprints, contrast complexes and game-simulated RSA are now in the rotation.', 'success', 9000);
    else toast('Test battery saved.', 'success');
  };
  $('#hp-test-cancel').onclick = ()=> modal.classList.remove('open');
  modal.onclick = (e)=>{ if(e.target === modal) modal.classList.remove('open'); };
  modal.classList.add('open');
}
