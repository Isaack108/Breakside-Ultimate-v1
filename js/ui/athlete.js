// The Athlete tab: season, tier gate, tests, limits, load history and activities.
import { EXERCISES, ORDERED_DAYS, SEASON_PHASES } from '../data.js';
import { esc, formatShort, isDate } from '../util.js';
import {
  activities, compliance, overloadLog, saveActivities, saveSettings, setActivities, settings, todayStr
} from '../storage/state.js';
import { activeSeasonPhase, IN_SEASON_WEEK_GAMES, IN_SEASON_WINDOW_GAMES } from '../engine/calendar.js';
import { goBackTo, overrideToBuild, tierGateStatus } from '../engine/fitness-tests.js';
import { isAdvanced, isBuild, limitsActive } from '../engine/limits.js';
import {
  adherenceInWindow, missedInWindow, scoreOn, sessionsDone, TRAINED_WEEK
} from '../engine/scoring.js';
import { FLYING_NEEDS } from '../engine/speed.js';
import { epley1RM } from '../engine/volume.js';
import { snapshotRecentWeeks } from '../engine/week.js';
import { renderBank } from './bank.js';
import { checkInChartHtml, wireCheckInChart } from './check-in-chart.js';
import { $, $$, toast } from './dom.js';
import { barbellsAgreed } from '../engine/lifting.js';
import { liftingStepsHtml, wireBarbells } from './lifting.js';
import { limitsBannerHtml } from './limits.js';
import { MAIN_LIFTS } from './rest-timer.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { renderSyncCard } from './sync-card.js';
import { buildStepsHtml, gateNote, gateRowsHtml, openTests, showTestsWhen, testsTableHtml } from './tests.js';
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
  const sessions = sessionsDone(), percent = n => Math.round(100 * n) + '%';
  const weeksPct = Math.min(100, Math.round(100 * prog.gateWeeks / gate.weeksNeeded));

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
      '<h3>Athletic Base' + (isAdvanced() ? ' <span class="hp-badge pass">advanced</span>' : ' <span class="hp-badge locked">' + (isBuild() ? 'build' : 'foundation') + '</span>') + '</h3>' +
      '<p>Three stages: Foundation, Build, then Advanced. Harder work needs a base first: enough training weeks, and landings that someone has seen are clean. Build adds harder jumps, faster sprints, full-speed cuts and 180° turns, one at a time. Advanced adds all-out sprints, depth jumps, lift-and-jump pairs and live layout D.</p>' +
      buildStepsHtml() +
      '<div class="hp-kv-grid">' + gateRowsHtml(gate) + '</div>' +
      '<div class="hp-bar"><div class="hp-bar-fill" style="width:' + weeksPct + '%; background:' + (prog.gateWeeks >= gate.weeksNeeded ? 'var(--green)' : 'var(--orange)') + '"></div></div>' +
      '<div class="hp-sub">' + (prog.weeksLogged > prog.gateWeeks ? (prog.weeksLogged - prog.gateWeeks) + ' finished week' + (prog.weeksLogged - prog.gateWeeks === 1 ? '' : 's') + ' did not count toward the next stage. ' : '') +
        'A finished week counts as trained when you tick at least ' + percent(TRAINED_WEEK.share) + ' of its lifts, speed and Prevention, and half of each, over two days or more with a lift or speed exercise among them. Toward the next stage it also needs an acceleration session and a landing session with a one-leg landing. Recovery, throwing, arm care and conditioning don\'t affect it. A practice\'s warm-up, landings and Nordics do, so tick them.</div>' +
      '<div class="hp-sub">Acceleration sessions done: <b style="color:var(--ink)">' + sessions.accelerations + '</b>.' +
        (!isAdvanced() && (prog.adherentWeeks < FLYING_NEEDS.weeks || sessions.accelerations < FLYING_NEEDS.sessions)
          ? ' Relaxed flying sprints come after ' + FLYING_NEEDS.sessions + ' of them and ' + FLYING_NEEDS.weeks + ' trained weeks.' : '') + '</div>' +
      (isAdvanced() ? '<div class="hp-sub" style="color:var(--green)">Advanced' +
          (settings.tierUnlockedAt ? ' since ' + formatShort(settings.tierUnlockedAt) : ' unlocked') + '.</div>'
        : '<div class="hp-sub">' + esc(gateNote(gate)) + '</div>') +
      '<div class="hp-btn-row">' +
        (isAdvanced() ? '<button class="hp-btn danger" data-stage-down="build">Return to Build</button>' : '') +
        (isAdvanced() || isBuild() ? '<button class="hp-btn danger" data-stage-down="foundation">Return to Foundation</button>'
          : '<button class="hp-btn danger" id="hp-tier-override">Override: start Build</button>') +
      '</div>' +
    '</div>' +

    liftingStepsHtml() +

    '<div class="hp-ref-card" id="hp-tests-card">' +
      '<h3>Landing Check &amp; Tests</h3>' +
      '<p>The landing check decides when harder jumps are safe. The 10 m sprint and broad jump only show your progress: they unlock nothing. Do them at the start of a speed day, in place of that day\'s sprints, jumps and landing drills.</p>' +
      '<div class="hp-sub" id="hp-tests-when"></div>' +
      testsTableHtml() +
      (bestSquatE1RM && settings.bodyweight ? '<div class="hp-sub">Best squat or trap-bar lift in your log: about <b style="color:var(--ink)">' + (bestSquatE1RM.e1rm / settings.bodyweight).toFixed(1) +
        '× bodyweight</b> for one rep (from ' + esc(bestSquatE1RM.w) + ' x ' + esc(bestSquatE1RM.reps) + ' on ' + formatShort(bestSquatE1RM.date) + '). It unlocks nothing: watch the trend.</div>' : '') +
      '<div class="hp-btn-row"><button class="hp-btn primary" id="hp-open-test">Landing check and tests</button></div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Progressive Overload Log</h3>' +
      '<p>Every Orange exercise has a log button (&#9638;) on its row. Logging the weight, reps and RPE you actually used is what turns the 4-week wave from a displayed target into something verifiable — week 3 should be heavier than week 1 at the same RPE, and if it is not, the wave is not working. On the first lifts, your weights should climb as every set reaches 10 reps.</p>' +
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
      '<p>A prescribed day left entirely unchecked past end-of-day is logged as a missed session. Missed sessions earn half credit toward recovery-week detection and trim the next week down, instead of the generator assuming you absorbed work you did not do. Medium-or-harder games and practices count as played on their own; only the Recovery work on those days is optional. Taper and recovery days around a tournament are never missed. A casual pickup day still has work that counts. Explicitly marking a day off is always cleaner than ghosting it.</p>' +
      '<div style="font-family:\'JetBrains Mono\'; font-size:12px; color:var(--ink-dim); line-height:1.8;">' +
        '14-day adherence (lifts, speed and Prevention): <b style="color:var(--ink)">' + (adherence14 == null ? 'no data yet' : Math.round(adherence14*100) + '%') + '</b><br>' +
        'Missed sessions (14d): <b style="color:' + (missed14>=2?'var(--red)':'var(--ink)') + '">' + missed14 + '</b><br>' +
        'Tracking since: ' + formatShort(settings.foundationStart) +
      '</div>' +
      (Object.keys(compliance).length
        ? '<table class="hp-mini-table"><tr><th>Date</th><th>Done</th><th>Status</th></tr>' +
          Object.keys(compliance).sort().reverse().slice(0,10).map(d=>[d, scoreOn(d)]).map(([d, c])=>
            '<tr><td class="mono">' + esc(d) + '</td><td class="mono">' + (c.status === 'none' ? '—' : esc(c.d) + '/' + esc(c.p)) + '</td><td class="mono">' +
            (c.status === 'none' ? 'not scored' : esc(c.status)) + '</td></tr>').join('') + '</table>'
        : '') +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Check-ins</h3>' +
      '<p>Your last four weeks. Only your two answers, how you feel and how sore you are, change a day.</p>' +
      (checkInChartHtml(todayStr) || '<div class="hp-sub">No check-ins in the last four weeks. Days without one are full sessions.</div>') +
      '<div class="hp-grid2" style="margin-top:14px;">' +
        '<div class="hp-field"><label>Avg point length (s) — feeds advanced RSA</label>' + stepperHtml('avgPointLength', settings.avgPointLength, {step:5, min:15, max:180, def:90, sub:'sec'}) + '</div>' +
      '</div>' +
    '</div>' +

    '<div class="hp-ref-card">' +
      '<h3>Activity Log &amp; Strava</h3>' +
      '<p>Strava carries per-activity duration, heart rate and calories, which is enough to confirm a prescribed session actually happened and how hard it was. An activity logged on a day you never checked off downgrades that day from <i>missed</i> to <i>logged externally</i>. Strava does <b style="color:var(--ink)">not</b> carry your watch\'s readiness score, sleep, HRV or stress.</p>' +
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
        '<div class="hp-sub" style="margin-top:0">Lifted somewhere else? Put “Lift” or “Weights” as the type on a day the plan had lifts, and your strength wave moves on.</div>' +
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
  wireCheckInChart(el);
  wireBarbells(el);
  // settings steppers
  wireSteppers(el, settings, async ()=>{ await saveSettings(); renderDays(); });

  $('#hp-open-test', el).onclick = ()=> openTests();
  showTestsWhen(el);
  const overrideBtn = $('#hp-tier-override', el);
  if(overrideBtn) overrideBtn.onclick = async ()=>{
    if(!confirm('Start Build without the trained weeks?\n\nOnly do this if you have trained like this for years. You still need a clean landing check and four landing sessions before anything new joins the plan.')) return;
    await overrideToBuild();
    renderAthlete(); renderBank(); renderDays();
  };
  $$('[data-stage-down]', el).forEach(b=>{ b.onclick = async ()=>{
    const stage = b.dataset.stageDown;
    if(!confirm((stage === 'build' ? 'Return to Build? Advanced exercises leave the plan. To come back you will need a new clean landing check, with the box drills.'
      : 'Return to Foundation? Harder jumps, sprints and cuts leave the plan. To come back you will need a new clean landing check.') +
      (barbellsAgreed() ? '\n\nYour lifts stay on barbells, with a heavy week in most waves. You can go back to the first lifts under Lifting Steps.' : ''))) return;
    await goBackTo(stage);
    renderAthlete(); renderBank(); renderDays();
  }; });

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
    await snapshotRecentWeeks();   // it can change what that day counts as
    renderAthlete(); renderDays();
  };
  $$('[data-act-del]', el).forEach(btn=>{
    btn.onclick = async ()=>{
      setActivities(activities.filter(a=>a.id !== btn.dataset.actDel));
      await saveActivities();
      await snapshotRecentWeeks();
      renderAthlete(); renderDays();
    };
  });
}
