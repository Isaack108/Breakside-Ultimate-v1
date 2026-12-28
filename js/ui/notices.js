// The one line under the check-in on Today for what can wait: a question or some news. Only the first in the
// list shows, closed until it is tapped. Safety notes never go here, because they always have to show.
import { esc } from '../util.js';
import { $ } from './dom.js';
import { icon } from './icons.js';
import { fold } from './motion.js';
import { openNotice, setOpenNotice } from './view.js';

export const noticeHtml = (key, title, body) => '<div class="notice" data-notice="' + key + '"><button type="button" class="row tap" data-role="notice" aria-expanded="' + (openNotice === key) + '">' +
  '<b class="main">' + esc(title) + '</b>' + icon('chevron-down', 's') + '</button>' +
  '<div class="notice-body" style="display:' + (openNotice === key ? 'block' : 'none') + '">' + body + '</div></div>';
// `choices` are [attribute, words] for each answer.
export const answersHtml = choices => '<div class="choices stack">' + choices.map(([attr, words])=>'<button type="button" class="choice" ' + attr + '>' + words + '</button>').join('') + '</div>';

// ---------- a new version ----------
// How to load it, once one is saved next to the running one.
let loadNew = null;
export const newVersionHtml = () => !loadNew ? '' : noticeHtml('new-version', 'A new version is ready', '<p>Loading it takes a second and keeps everything you logged. Otherwise it starts the next time you close the app.</p>' +
  answersHtml([['data-new-version', 'Load it now']]));

// ---------- the line ----------
let slot = null;   // where it is on the screen, what may go in it, and what wires its answers
// An open one stays, whatever else has come up.
const first = list => { const all = list().filter(Boolean); return all.find(html=>openNotice && html.includes('data-notice="' + openNotice + '"')) || all[0] || ''; };
export const noticeSlotHtml = list => '<div class="part" data-part="notice" id="day-notice">' + first(list) + '</div>';
// `mayLoad` says whether loading a new version now would lose anything the player wants kept.
export function wireNotice(box, list, wire, mayLoad){
  slot = box ? { box, list, wire, mayLoad } : null;
  if(!slot) return;
  const line = $('[data-role="notice"]', box), load = $('[data-new-version]', box);
  if(line) line.onclick = ()=>{
    const key = line.closest('[data-notice]').dataset.notice, open = openNotice !== key, body = $('.notice-body', box);
    setOpenNotice(open ? key : null);
    line.setAttribute('aria-expanded', String(open));
    fold(body, ()=>{ body.style.display = open ? 'block' : 'none'; });
  };
  if(load) load.onclick = async ()=>{ if(await mayLoad()) loadNew(); };
  wire(box);
}
// Fills only the line, not the day, so a weight being typed stays. One being read isn't replaced.
export function newVersionReady(load){
  loadNew = load;
  if(!slot || !slot.box.isConnected || $('[aria-expanded="true"]', slot.box)) return;
  const { box, list, wire, mayLoad } = slot;
  fold(box, ()=>{ box.innerHTML = first(list); });
  wireNotice(box, list, wire, mayLoad);
}
