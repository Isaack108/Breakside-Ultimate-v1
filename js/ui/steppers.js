// The plus and minus number boxes used in every form.
import { esc } from '../util.js';
import { $, $$ } from './dom.js';

// ---------- thumb-friendly numeric steppers ----------
// The value in the middle can also be typed: tapping +/- to a 185 lb squat
// from the 95 lb default took 18 taps.
// Whole-number fields still show a typed half (97.5 lb) instead of rounding it away.
function stepFmt(v, digits){ const n = Number(v); return digits ? n.toFixed(digits) : String(Math.round(n * 10) / 10); }
export function stepperHtml(field, value, opts){
  const o = Object.assign({step:1, min:0, max:100, digits:0, def:null, sub:'', nullable:false, aria:null}, opts||{});
  const has = !(value == null || value === '');
  const aria = o.aria || (o.sub && o.sub.indexOf('<') < 0 ? o.sub : field.replace(/([A-Z])/g, ' $1').toLowerCase());
  return '<div class="hp-stepper grow" data-stepper="' + field + '" data-step="' + o.step + '" data-min="' + o.min +
    '" data-max="' + o.max + '" data-digits="' + o.digits + '" data-default="' + (o.def == null ? o.min : o.def) + '">' +
    '<button class="hp-step-btn" data-delta="-1" type="button" aria-label="Decrease ' + esc(aria) + '">&minus;</button>' +
    '<div class="hp-step-val"><input class="hp-step-input" data-step-val type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done"' +
      ' placeholder="—" aria-label="' + esc(aria) + '" value="' + (has ? stepFmt(value, o.digits) : '') + '">' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</div>' +
    '<button class="hp-step-btn" data-delta="1" type="button" aria-label="Increase ' + esc(aria) + '">+</button>' +
    (o.nullable ? '<button class="hp-step-clear' + (has ? '' : ' on') + '" data-step-clear type="button">n/a</button>' : '') +
    '</div>';
}
export function wireSteppers(ctx, state, onChange){
  $$('[data-stepper]', ctx).forEach(st=>{
    const field = st.dataset.stepper;
    const step = Number(st.dataset.step), min = Number(st.dataset.min), max = Number(st.dataset.max);
    const digits = Number(st.dataset.digits || 0), def = Number(st.dataset.default);
    const valEl = $('[data-step-val]', st);
    const clearEl = $('[data-step-clear]', st);
    const paint = ()=>{
      const v = state[field];
      const has = !(v == null || v === '');
      valEl.value = has ? stepFmt(v, digits) : '';
      if(clearEl) clearEl.classList.toggle('on', !has);
    };
    // Typing keeps the value current as you go (so Save works without leaving
    // the box); leaving it clamps to the allowed range, and an empty box means
    // not logged.
    const typed = ()=>{ const t = valEl.value.trim().replace(',', '.'); return t === '' ? null : Number(t); };
    valEl.oninput = ()=>{
      const n = typed();
      if(n != null && isFinite(n) && n >= min && n <= max) state[field] = n;
    };
    valEl.onchange = ()=>{
      const n = typed();
      if(n == null) state[field] = null;
      else if(isFinite(n)) state[field] = Math.max(min, Math.min(max, n));
      paint();
      if(onChange) onChange();
    };
    valEl.onkeydown = (e)=>{ if(e.key === 'Enter') valEl.blur(); };
    valEl.onclick = (e)=> e.stopPropagation();
    valEl.onfocus = ()=>{ try { valEl.select(); } catch(e){} };
    $$('.hp-step-btn', st).forEach(b=>{
      b.onclick = (e)=>{
        e.stopPropagation();
        const raw = state[field];
        const has = !(raw == null || raw === '');
        let nv = has ? Number(raw) + Number(b.dataset.delta) * step : def;
        nv = Math.max(min, Math.min(max, nv));
        state[field] = nv;
        paint();
        if(onChange) onChange();
      };
    });
    if(clearEl) clearEl.onclick = (e)=>{ e.stopPropagation(); state[field] = null; paint(); if(onChange) onChange(); };
    paint();
  });
}
