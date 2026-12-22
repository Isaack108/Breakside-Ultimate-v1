// What storage and sync need from the screen. js/app.js fills these in when it
// starts, so nothing in storage/ has to import the UI.

export const host = {
  toast: null,      // (message, kind, ms, onTap)
  choose: null,     // (title, bodyHtml, options) -> the chosen option's value
  paintSync: null,  // shows Sync.state and Sync.detail
  reloadAll: null   // re-reads all saved data and redraws, after it was replaced
};
