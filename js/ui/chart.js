// The one chart: a line over time, drawn as the disc's flight, with the disc at its latest point. Touching it, or the
// arrow keys, moves the disc to another point, and the words above it say that one.
//
//   points   [{ date, v, say, unit }], oldest first: what is drawn, and how it is said
//   from, to the days at the two edges
//   range    fixes the scale. Without it, the scale fits the points
//   flip     a lower number is better, so it is drawn higher
//   joins    how many days apart two points can be and still be joined
//
// One point is no line yet, so it is only said.
import { daysBetween, esc, formatShort } from '../util.js';
import { $, $$ } from './dom.js';

const CHART = { w: 350, h: 104, side: 14, top: 14 }, WIDE = { ...CHART, h: 72 }, SPARK = { w: 72, h: 30, side: 9, top: 7 };
function placed(box, { points, from, to, range, flip }){
  const values = points.map(p=>p.v), [lo, hi] = range || [Math.min(...values), Math.max(...values)], days = Math.max(1, daysBetween(from, to));
  const part = v => hi === lo ? 0.5 : (v - lo) / (hi - lo);
  return points.map(p=>({ ...p, x: (box.side + daysBetween(from, p.date) * (box.w - 2 * box.side) / days).toFixed(1),
    y: (box.top + (flip ? part(p.v) : 1 - part(p.v)) * (box.h - 2 * box.top)).toFixed(1) }));
}
// Only points that are close enough in time are joined, so a gap in the line is a gap in the log.
function linesOf(points, joins){
  const runs = [];
  points.forEach(p=>{ const run = runs[runs.length - 1]; if(run && daysBetween(run[run.length - 1].date, p.date) <= joins) run.push(p); else runs.push([p]); });
  return runs.filter(r=>r.length > 1).map(r=>'<polyline pathLength="1" points="' + r.map(p=>p.x + ',' + p.y).join(' ') + '"/>').join('');
}
const discAt = (p, size) => '<g class="chart-disc" transform="translate(' + p.x + ' ' + p.y + ')"><ellipse rx="' + size + '" ry="' + size * 0.46 + '" transform="rotate(-20)"/></g>';
const unitHtml = unit => unit ? '<small>' + esc(unit) + '</small>' : '';

export function lineChartHtml({ key, label, points, from, to, range, flip = false, joins = Infinity, ends = ['', ''] }){
  const shown = placed(CHART, { points, from, to, range, flip }), last = shown[shown.length - 1], sayAll = p => p.say + (p.unit ? ' ' + p.unit : '') + ', ' + formatShort(p.date);
  const { w, h } = CHART;
  const head = '<figure class="chart" data-measure="' + key + '">' +
    '<figcaption><span><span class="chart-label">' + esc(label) + '</span><span class="quiet" data-chart-day>' + formatShort(last.date) + '</span></span>' +
      '<b class="number" data-chart-value>' + esc(last.say) + unitHtml(last.unit) + '</b></figcaption>';
  if(points.length < 2) return head + '</figure>';
  return head + '<svg viewBox="0 0 ' + w + ' ' + h + '" tabindex="0" role="slider" aria-valuemin="1" aria-valuemax="' + points.length + '" aria-valuenow="' + points.length + '" aria-valuetext="' + esc(sayAll(last)) + '" aria-label="' + esc(label) + '">' +
      '<line class="base" x1="0" x2="' + w + '" y1="' + (h - 0.5) + '" y2="' + (h - 0.5) + '"/>' +
      '<line class="hair" x1="' + last.x + '" x2="' + last.x + '" y1="' + last.y + '" y2="' + h + '"/>' +
      linesOf(shown, joins) +
      shown.map(p=>'<circle cx="' + p.x + '" cy="' + p.y + '" r="2.5" data-say="' + esc(p.say) + '" data-unit="' + esc(p.unit || '') + '" data-on="' + formatShort(p.date) + '"/>').join('') +
      discAt(last, 11) +
    '</svg>' +
    '<div class="chart-foot"><span>' + formatShort(from) + '</span>' + (ends[0] ? '<span>' + esc(ends[0] === ends[1] ? ends[0] : ends[0] + ' to ' + ends[1]) + '</span>' : '') + '<span>' + formatShort(to) + '</span></div>' +
  '</figure>';
}
// The same line, only to look at, beside or under a number that says it: small in a row, or as `wide` as the screen.
export function sparkHtml(line, joins = Infinity, wide = false){
  const box = wide ? WIDE : SPARK, shown = line.points.length ? placed(box, line) : [];
  return '<svg class="spark' + (wide ? ' wide' : '') + '" viewBox="0 0 ' + box.w + ' ' + box.h + '" aria-hidden="true">' + (shown.length ? linesOf(shown, joins) + discAt(shown[shown.length - 1], wide ? 13 : 7) : '') + '</svg>';
}
export function wireCharts(el){
  $$('.chart svg[role="slider"]', el).forEach(svg=>{
    const fig = svg.closest('.chart'), dots = $$('circle', svg), value = $('[data-chart-value]', fig), day = $('[data-chart-day]', fig), hair = $('.hair', svg), disc = $('.chart-disc', svg);
    let at = dots.length - 1;
    const show = i => {
      const dot = dots[at = Math.max(0, Math.min(dots.length - 1, i))], x = dot.getAttribute('cx'), y = dot.getAttribute('cy'), { say, unit, on } = dot.dataset;
      value.innerHTML = esc(say) + unitHtml(unit);
      day.textContent = on;
      hair.setAttribute('x1', x); hair.setAttribute('x2', x); hair.setAttribute('y1', y);
      disc.setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      svg.setAttribute('aria-valuenow', at + 1);
      svg.setAttribute('aria-valuetext', say + (unit ? ' ' + unit : '') + ', ' + on);
    };
    const nearest = e => {
      const box = svg.getBoundingClientRect(), x = (e.clientX - box.left) * CHART.w / box.width, away = dot => Math.abs(dot.getAttribute('cx') - x);
      show(dots.reduce((best, dot, i)=> away(dot) < away(dots[best]) ? i : best, 0));
    };
    svg.onpointerdown = nearest;
    svg.onpointermove = nearest;
    svg.onpointerleave = ()=>show(dots.length - 1);
    svg.onkeydown = e=>{
      const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: dots.length - 1 }[e.key];
      if(to === undefined) return;
      e.preventDefault();
      show(to);
    };
  });
}
