// "npm run lint" fails when a file uses a name it doesn't declare, import or get from the
// browser, such as a missing import. It checks nothing else, style included.
//
// The browser's names are listed by hand. The full list has hundreds, such as "event",
// "name" and "open", and a missing import with one of those names would pass. If the app
// starts using another one, add it here, but never a name that a module in js/ exports.

const names = list => Object.fromEntries(list.split(' ').map(name => [name, 'readonly']));
const rules = { 'no-undef': ['error', { typeof: true }] };

export default [
  {
    files: ['js/**/*.js'],
    languageOptions: {
      globals: names('Audio Blob URL clearInterval clearTimeout confirm console document fetch indexedDB localStorage ' +
        'location navigator performance requestAnimationFrame sessionStorage setInterval setTimeout window')
    },
    rules
  },
  {
    // The service worker: a plain script, with no page to reach.
    files: ['sw.js'],
    languageOptions: { sourceType: 'script', globals: names('URL caches fetch self') },
    rules
  }
];
