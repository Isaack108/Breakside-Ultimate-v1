// What an info button opens: a sheet with the reasons for one line on the screen. The line itself says what to do.
import { esc } from '../util.js';
import { $, $$ } from './dom.js';
import { icon, lineWithInfo } from './icons.js';
import { openSheet } from './sheet.js';

const reasons = {};   // by the line's key: { title, paras }, as it was last drawn
// `paras` are the sheet's paragraphs, as plain text. A line with `safety` is something to do so as not to get hurt or
// worse, and has the triangle. What changed the day is a row in the card instead (status-card.js), which opens the same sheet.
export function keepReasons(key, title, paras){ reasons[key] = { title, paras: paras.filter(Boolean) }; }
const infoButton = (key, label) => '<button type="button" class="round" data-why="' + key + '" aria-haspopup="dialog" aria-label="' + esc(label) + '">' + icon('info-circle') + '</button>';
export function whyLine(key, words, paras, { safety, mark, title = words } = {}){
  keepReasons(key, title, paras);
  return lineWithInfo(esc(words), key, esc(title), safety, mark);
}
// What a page is about, in one or two sentences, with the rest behind its info button. `words` are HTML.
export function leadHtml(key, words, title, paras){
  keepReasons(key, title, paras);
  return '<div class="page-lead"><p>' + words + '</p>' + infoButton(key, title) + '</div>';
}
export const whySheetHtml = key => '<div class="sheet-head"><div><h2 class="title-s" id="why-title" tabindex="-1">' + esc(reasons[key].title) + '</h2></div>' +
  '<button type="button" class="round" data-way-out aria-label="Close">' + icon('x') + '</button></div>' +
  '<div class="sheet-body" tabindex="0"><div>' + reasons[key].paras.map(p=>'<p>' + esc(p) + '</p>').join('') + '</div></div>';
export function wireWhys(el){
  $$('[data-why]', el).forEach(b=>{ b.onclick = ()=>{
    const { why } = b.dataset, sheet = $('#why-sheet');
    sheet.firstElementChild.innerHTML = whySheetHtml(why);
    openSheet(sheet, ()=>$('[data-why="' + why + '"]', el), ()=>{});   // another screen can have the same one
  }; });
}
