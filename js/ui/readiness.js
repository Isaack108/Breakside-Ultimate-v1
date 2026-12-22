// The check-in form, shared by the Today view and the week view's dialog.
import { esc, parseISODate } from '../util.js';
import { clearReadiness, DEFAULT_READINESS, readinessCache, saveReadiness } from '../storage/state.js';
import { bodyBatteryZone, getReadinessScale, RHR_ELEVATED_BPM, stressZone } from '../engine/readiness.js';
import { readinessEffectText } from '../engine/volume.js';
import { $, $$, toast } from './dom.js';
import { rerenderActive } from './panels.js';
import { stepperHtml, wireSteppers } from './steppers.js';
import { openReadinessDate, setOpenReadinessDate } from './view.js';

// ---------- readiness form (shared by the Today tab and the week-view modal) ----------
// Copies every stored field, so editing an older check-in keeps values the
// form no longer asks for.
export function readinessState(stored){
  const s = Object.assign({}, DEFAULT_READINESS, stored || {});
  delete s.logged;
  s.note = s.note || '';
  return s;
}
export function readinessFormHtml(state){
  const field = (label, inner, note) => '<div class="hp-readiness-field"><label class="hp-readiness-label">' + label + '</label>' +
    inner + (note ? '<div class="hp-readiness-note">' + note + '</div>' : '') + '</div>';
  const slider = (key, min, max, step, left, right) =>
    '<input type="range" class="hp-readiness-slider" data-rf="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + state[key] + '">' +
    '<div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">' +
      '<div class="hp-readiness-value">' + left + '</div>' +
      '<div style="font-size:11px; color:var(--ink-dim); font-family:\'JetBrains Mono\';">' + right + '</div></div>';
  const moreOpen = state.recoveryHours != null || state.calories != null;
  return field('How do you feel?', '<div class="hp-readiness-buttons">' +
      ['ready','okay','off'].map(f=>'<button type="button" class="hp-readiness-btn-option' + (state.feel===f?' selected':'') +
        '" data-feel="' + f + '">' + (f==='ready'?'Ready to go':f==='okay'?'Okay':'Off today') + '</button>').join('') + '</div>') +
    field('Body Battery when you woke up (5–100)',
      stepperHtml('bodyBattery', state.bodyBattery, {step:1, min:5, max:100, def:70, sub:'<span data-rf-zone="bodyBattery"></span>', nullable:true}),
      'Forerunner 55: Body Battery widget, or the morning high in Garmin Connect. Use the wake-up number, not the current one — it drops all day. When logged it is the primary readiness signal.') +
    field('Sleep last night (hours on your watch)', slider('sleep', 0, 12, 0.25, '<span data-rf-val="sleep">' + state.sleep + '</span> hours', 'Garmin Connect → Sleep')) +
    '<div class="hp-grid2">' +
      field('Resting heart rate', stepperHtml('restingHr', state.restingHr, {step:1, min:30, max:120, def:55, sub:'bpm', nullable:true}),
        'Heart rate widget (RHR). After a week of logging, a reading ' + RHR_ELEVATED_BPM + '+ bpm above your usual trims the day.') +
      field('Yesterday\'s average stress', stepperHtml('avgStress', state.avgStress, {step:1, min:0, max:100, def:30, sub:'<span data-rf-zone="avgStress"></span>', nullable:true}),
        'Garmin Connect → Stress. For your own trends; Body Battery already accounts for it.') +
    '</div>' +
    field('Soreness (1 = fresh, 10 = severe)', slider('soreness', 1, 10, 1, 'Soreness <span data-rf-val="soreness">' + state.soreness + '</span>/10', 'your call — the watch can\'t tell')) +
    '<details class="hp-details"' + (moreOpen ? ' open' : '') + '><summary>More from your watch (optional)</summary>' +
      '<div class="hp-grid2">' +
        field('Recovery time left', stepperHtml('recoveryHours', state.recoveryHours, {step:1, min:0, max:96, def:12, sub:'hours', nullable:true}),
          'Shown after a run. 24h+ adds a note to keep hard sets easy.') +
        field('Calories burned', stepperHtml('calories', state.calories, {step:50, min:0, max:8000, def:2500, sub:'kcal', nullable:true})) +
      '</div>' +
    '</details>' +
    field('Notes', '<textarea class="hp-textarea" data-rf="note" maxlength="1000" placeholder="Energy, niggles, what went well…">' + esc(state.note) + '</textarea>') +
    '<div class="hp-scale-preview" data-rf="preview"></div>';
}
export function wireReadinessForm(ctx, state, onChange, dateStr){
  const preview = ()=>{
    const band = getReadinessScale(Object.assign({}, state, {logged:true}), dateStr);
    const p = $('[data-rf="preview"]', ctx);
    if(p) p.innerHTML = '<b style="color:' + band.color + '">' + band.label + ' (' + Math.round(band.scale*100) + '%): ' +
      readinessEffectText(band.scale) + '</b><br><span style="color:var(--ink-dim)">' + esc(band.note) + '</span>';
    const has = v => v != null && v !== '';
    const bbZ = $('[data-rf-zone="bodyBattery"]', ctx);
    if(bbZ) bbZ.textContent = has(state.bodyBattery) ? bodyBatteryZone(Number(state.bodyBattery)) : '5-100';
    const stZ = $('[data-rf-zone="avgStress"]', ctx);
    if(stZ) stZ.textContent = has(state.avgStress) ? stressZone(Number(state.avgStress)) : '0-100';
  };
  const changed = ()=>{ preview(); if(onChange) onChange(); };
  wireSteppers(ctx, state, changed);
  ['sleep','soreness'].forEach(k=>{
    const inp = $('input[data-rf="' + k + '"]', ctx);
    inp.oninput = (e)=>{
      state[k] = Number(e.target.value);
      $('[data-rf-val="' + k + '"]', ctx).textContent = e.target.value;
      changed();
    };
  });
  $$('[data-feel]', ctx).forEach(btn=>{
    btn.onclick = (e)=>{
      e.stopPropagation();
      state.feel = btn.dataset.feel;
      $$('[data-feel]', ctx).forEach(b=>b.classList.remove('selected'));
      btn.classList.add('selected');
      changed();
    };
  });
  const note = $('[data-rf="note"]', ctx);
  if(note){
    note.oninput = (e)=>{ state.note = e.target.value.slice(0, 1000); if(onChange) onChange(); };
    // Keep the text box above the on-screen keyboard.
    note.addEventListener('focus', ()=>{ setTimeout(()=>{ try { note.scrollIntoView({block:'center', behavior:'smooth'}); } catch(e){} }, 150); });
  }
  preview();
}

// ---------- render: readiness modal (week view) ----------
export function renderReadinessModal(){
  const modal = $('#hp-readiness-modal');
  const dateStr = openReadinessDate;
  if(!dateStr) return;
  const state = readinessState(readinessCache[dateStr]);
  const body = $('#hp-readiness-body');
  $('#hp-readiness-date').textContent = parseISODate(dateStr).toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric'});
  body.innerHTML = readinessFormHtml(state) +
    '<div class="hp-readiness-note" style="margin:8px 0 12px;">Leaving this un-logged trains at 100% — no data is not treated as bad data.</div>';
  wireReadinessForm(body, state, null, dateStr);

  const close = ()=>{ modal.classList.remove('open'); setOpenReadinessDate(null); };
  $('#hp-readiness-save').onclick = async (e)=>{
    e.stopPropagation();
    await saveReadiness(dateStr, state);
    close();
    toast('Check-in saved.', 'success');
    await rerenderActive();
  };
  $('#hp-readiness-clear').onclick = async (e)=>{
    e.stopPropagation();
    await clearReadiness(dateStr);
    close();
    await rerenderActive();
  };
  $('#hp-readiness-cancel').onclick = (e)=>{ e.stopPropagation(); close(); };
  modal.onclick = (e)=>{ if(e.target === modal) close(); };
  modal.classList.add('open');
}
