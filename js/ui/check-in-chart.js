// Four weeks of check-ins in Progress: a chart for each thing logged, each on its own scale, and the same as a table. For
// looking at only: the plan reads the two answers of the day and nothing from the watch (see engine/readiness.js).
import { addDays, esc, formatShort } from '../util.js';
import { readinessCache } from '../storage/state.js';
import { CHECK_IN_HISTORY_DAYS, FEEL_WORDS, rating, SORE_WORDS } from '../engine/readiness.js';
import { lineChartHtml } from './chart.js';
import { icon } from './icons.js';
import { brandName } from './watch-names.js';

const number = v => v != null && v !== '' && isFinite(Number(v)) ? Number(v) : null;
// `range` fixes the scale, and `words` are what the player tapped for 1 to 5. A watch's own name replaces `label`.
const MEASURES = [
  { key:'feel', label:'How you feel', head:'Feel', range:[1, 5], read:rating, words:FEEL_WORDS },
  { key:'freshness', label:'How sore you are', head:'Sore', range:[1, 5], read:rating, words:SORE_WORDS },
  { key:'watchScore', label:'Watch score', head:'Score', range:[0, 100], read:number },
  { key:'sleep', label:'Sleep', head:'Sleep', unit:'h', read:number },
  { key:'hrv', label:'Overnight HRV', head:'HRV', unit:'ms', read:number },
  { key:'restingHr', label:'Resting heart rate', head:'RHR', unit:'bpm', read:number },
  { key:'avgStress', label:'Stress', head:'Stress', range:[0, 100], read:number }
];
const fromWatch = m => !m.words;

// What was logged in the four weeks up to a day: a chart's points for each measure that has any.
export function checkInLines(lastDay){
  const from = addDays(lastDay, 1 - CHECK_IN_HISTORY_DAYS), days = [];
  for(let i = 0; i < CHECK_IN_HISTORY_DAYS; i++){
    const date = addDays(from, i), r = readinessCache[date];
    if(r && r.logged) days.push({ date, r });
  }
  return MEASURES.map(m=>({ m, from, to: lastDay, range: m.range, points: days.map(d=>({ date: d.date, v: m.read(d.r[m.key]) })).filter(p=>p.v !== null)
    .map(p=>({ ...p, say: m.words ? m.words[Math.round(p.v) - 1] : String(p.v), unit: m.unit })) })).filter(line=>line.points.length);
}
// The charts, or '' with nothing to show. Only days in a row are joined: a gap in the line is a day that was not logged.
export function checkInChartHtml(lastDay){
  const lines = checkInLines(lastDay);
  if(!lines.length) return '';
  const endsOf = ({ m, points }) => m.words ? [m.words[0], m.words[4]] : (m.range || [Math.min(...points.map(p=>p.v)), Math.max(...points.map(p=>p.v))]).map(String);
  const dates = [...new Set(lines.flatMap(l=>l.points.map(p=>p.date)))].sort().reverse();
  const cell = (line, date) => { const p = line.points.find(x=>x.date === date); return '<td>' + (p ? esc(p.say) : '—') + '</td>'; };
  const chart = line => lineChartHtml({ key: line.m.key, label: brandName(line.m.key, line.points[0].date) || line.m.label, points: line.points, from: line.from, to: line.to, range: line.m.range, joins: 1, ends: endsOf(line) });
  const watch = lines.filter(l=>fromWatch(l.m));
  return lines.filter(l=>!fromWatch(l.m)).map(chart).join('') +
    (watch.length ? '<section class="list"><h3 class="heading">From your watch</h3><p class="quiet">These numbers never change the plan.</p>' + watch.map(chart).join('') + '</section>' : '') +
    '<details class="details"><summary>' + icon('chevron-right', 's') + 'Show as a table</summary><div class="table-box" tabindex="0" role="region" aria-label="Check-ins as a table"><table class="table"><tr><th>Date</th>' +
      lines.map(({ m })=>'<th>' + m.head + '</th>').join('') + '</tr>' +
      dates.map(date=>'<tr><td>' + formatShort(date) + '</td>' + lines.map(line=>cell(line, date)).join('') + '</tr>').join('') + '</table></div></details>';
}
