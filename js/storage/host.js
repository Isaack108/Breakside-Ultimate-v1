// What storage and sync need from the screen. js/app.js fills these in when it
// starts, so nothing in storage/ has to import the UI.

export const host = {
  toast: null,      // (message, kind, ms, onTap)
  choose: null,     // (title, bodyHtml, options) -> the chosen option's value
  paintSync: null,  // shows what syncState() says
  reloadAll: null,  // re-reads all saved data and redraws, after it was replaced
  historyLoaded: null   // scores past days again, now that historyMode() has moved on
};
