// Four weeks of check-ins on the Athlete tab: one small chart for each thing logged, each
// on its own scale, and the same numbers as a table. For looking at only: the plan reads
// the two answers of the day and nothing from the watch (see engine/readiness.js).
import { addDays, esc, formatShort } from '../util.js';
import { readinessCache } from '../storage/state.js';
import { CHECK_IN_HISTORY_DAYS, rating } from '../engine/readiness.js';
import { $, $$ } from './dom.js';
import { icon } from './icons.js';
import { brandName } from './watch-names.js';

const number = v => v != null && v !== '' && isFinite(Number(v)) ? Number(v) : null;
// `range` fixes the scale; without it, the scale fits what was logged. A watch's own name replaces `label`.
const MEASURES = [
  { key:'feel', label:'How you feel', head:'Feel', unit:'/5', range:[1, 5], read:rating },
  { key:'freshness', label:'Soreness (5 = not sore)', head:'Sore', unit:'/5', range:[1, 5], read:rating },
  { key:'watchScore', label:'Watch score', head:'Score', unit:'', range:[0, 100], read:number },
  { key:'sleep', label:'Sleep', head:'Sleep', unit:' h', read:number },
  { key:'hrv', label:'Overnight HRV', head:'HRV', unit:' ms', read:number },
  { key:'restingHr', label:'Resting heart rate', head:'RHR', unit:' bpm', read:number },
  { key:'avgStress', label:'Stress', head:'Stress', unit:'', range:[0, 100], read:number }
];
const W = 280, H = 64, PAD = 7;

function chartHtml(m, points, firstDay){
  const values = points.map(p=>p.v), [lo, hi] = m.range || [Math.min(...values), Math.max(...values)];
  const x = i => (PAD + i * (W - 2 * PAD) / (CHECK_IN_HISTORY_DAYS - 1)).toFixed(1);
  const y = v => (hi === lo ? H / 2 : H - PAD - (v - lo) * (H - 2 * PAD) / (hi - lo)).toFixed(1);
  // Only days in a row are joined, so a gap in the line is a day that was not logged.
  const runs = [];
  points.forEach(p=>{ const run = runs[runs.length - 1]; if(run && run[run.length - 1].i === p.i - 1) run.push(p); else runs.push([p]); });
  const last = points[points.length - 1], label = brandName(m.key, points[0].date) || m.label, say = p => p.v + m.unit + ' · ' + formatShort(p.date);
  return '<figure class="hp-trend" data-measure="' + m.key + '">' +
    '<figcaption><span>' + esc(label) + '</span><b data-trend-value>' + esc(say(last)) + '</b></figcaption>' +
    '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label + ', ' + points.length + ' days logged, latest ' + say(last)) + '">' +
      '<line class="base" x1="0" x2="' + W + '" y1="' + (H - 0.5) + '" y2="' + (H - 0.5) + '"/>' +
      '<line class="hair" data-trend-hair x1="0" x2="0" y1="0" y2="' + H + '" visibility="hidden"/>' +
      runs.filter(r=>r.length > 1).map(r=>'<polyline pathLength="1" points="' + r.map(p=>x(p.i) + ',' + y(p.v)).join(' ') + '"/>').join('') +
      points.map(p=>'<circle cx="' + x(p.i) + '" cy="' + y(p.v) + '" r="' + (p === last ? 4 : 3) + '" data-say="' + esc(say(p)) + '"/>').join('') +
    '</svg>' +
    '<div class="hp-trend-foot"><span>' + formatShort(firstDay) + '</span><span>' + (m.range ? 'scale ' : 'range ') + lo + '–' + hi + '</span><span>Today</span></div>' +
  '</figure>';
}
// The charts for the four weeks up to a day, or '' with nothing to show.
export function checkInChartHtml(lastDay){
  const firstDay = addDays(lastDay, 1 - CHECK_IN_HISTORY_DAYS), days = [];
  for(let i = 0; i < CHECK_IN_HISTORY_DAYS; i++){
    const date = addDays(firstDay, i), r = readinessCache[date];
    if(r && r.logged) days.push({ i, date, r });
  }
  const shown = MEASURES.map(m=>({ m, points: days.map(d=>({ i:d.i, date:d.date, v:m.read(d.r[m.key]) })).filter(p=>p.v !== null) })).filter(x=>x.points.length);
  if(!shown.length) return '';
  const rows = days.filter(d=>shown.some(({ m })=>m.read(d.r[m.key]) !== null)).reverse();
  return '<div class="hp-trends">' + shown.map(({ m, points })=>chartHtml(m, points, firstDay)).join('') + '</div>' +
    '<div class="hp-sub">Touch a chart to read a day. Numbers from a watch or ring are here for you to follow and never change the plan.</div>' +
    '<details class="hp-details"><summary>' + icon('chevron-right', 's') + 'Show as a table</summary><div style="overflow-x:auto"><table class="hp-mini-table"><tr><th>Date</th>' +
      shown.map(({ m })=>'<th>' + m.head + '</th>').join('') + '</tr>' +
      rows.map(d=>'<tr><td class="mono">' + formatShort(d.date) + '</td>' + shown.map(({ m })=>{
        const v = m.read(d.r[m.key]);
        return '<td class="mono">' + (v === null ? '—' : v) + '</td>';
      }).join('') + '</tr>').join('') + '</table></div></details>';
}
// Touching or pointing at a chart shows the nearest logged day.
export function wireCheckInChart(ctx){
  $$('.hp-trend', ctx).forEach(fig=>{
    const svg = $('svg', fig), hair = $('[data-trend-hair]', fig), value = $('[data-trend-value]', fig), latest = value.textContent;
    const dots = $$('circle', fig);
    const show = e => {
      const box = svg.getBoundingClientRect(), at = (e.clientX - box.left) * W / box.width;
      const near = dots.reduce((a, b)=> Math.abs(b.getAttribute('cx') - at) < Math.abs(a.getAttribute('cx') - at) ? b : a);
      ['x1', 'x2'].forEach(k=>hair.setAttribute(k, near.getAttribute('cx')));
      hair.setAttribute('visibility', 'visible');
      value.textContent = near.dataset.say;
    };
    svg.onpointerdown = show;
    svg.onpointermove = show;
    svg.onpointerleave = ()=>{ hair.setAttribute('visibility', 'hidden'); value.textContent = latest; };
  });
}
