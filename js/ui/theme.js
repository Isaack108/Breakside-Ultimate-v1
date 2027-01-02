// Dark, light, or the same as the phone. The page's own script decides which one shows, because it has to know before
// this file is there: window.showTheme in breakside.html. This is the page in You that changes the choice.
import { metaGet, metaSet } from '../storage/local.js';
import { $$, toast } from './dom.js';
import { recolor } from './motion.js';

const THEMES = [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Same as phone']];
// Kept on this phone only: one at the field and one at home may differ. Dark for anything else that is saved.
const themeChoice = () => THEMES.find(([key])=>key === metaGet('theme', 'dark')) || THEMES[0];
export const themeWords = () => themeChoice()[1];
export const themeHtml = () => '<div class="fields"><p>Light is easier to read in bright sun.</p>' +
  '<div class="choices" role="group" aria-label="Theme">' + THEMES.map(([key, words])=>'<button type="button" class="choice" id="theme-' + key + '" data-theme-choice="' + key + '" aria-pressed="' + (themeChoice()[0] === key) + '">' + words + '</button>').join('') + '</div>' +
  '<p class="quiet"><i>Same as phone</i> changes along with your phone. Your choice is for this phone only.</p></div>';
export function wireTheme(el, redraw){
  $$('[data-theme-choice]', el).forEach(b=>{ b.onclick = ()=>{
    metaSet('theme', b.dataset.themeChoice);
    if(metaGet('theme') !== b.dataset.themeChoice) toast('Could not save your theme. This browser\'s storage is full or blocked.', 'error');
    recolor(window.showTheme);
    redraw();
  }; });
}
