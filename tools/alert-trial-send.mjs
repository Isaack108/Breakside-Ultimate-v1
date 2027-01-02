// Sends one round of the timer alert trial, which is never merged. See docs/plans/phase-5-alert-trial.md.
//
//   npm install --no-save web-push
//   node tools/alert-trial-send.mjs <file with the phone's code> <test, such as 1> [how many] [seconds before the first] [fewest seconds between two]
//
// Keep the phone's code outside the repository: it is public.
import fs from 'node:fs';
import * as webpush from 'web-push';

const [file, round, count = '10', first = '20', gap = '15'] = process.argv.slice(2);
const { phone, subscription, keys } = JSON.parse(fs.readFileSync(file, 'utf8'));
const of = Number(count), run = Date.now(), wait = s => new Promise(done => setTimeout(done, s * 1000));
// Only Apple's and Google's push services: the code comes from a chat.
if(!/^https:\/\/(web\.push\.apple\.com|fcm\.googleapis\.com)\//.test(subscription.endpoint)) throw new Error('Not an address of Apple or Google');

// This computer's clock against the same server that the phone uses, and in the same way, so that both are corrected alike.
let least = -Infinity, most = Infinity;
await Promise.all(Array.from({ length: 8 }, async (_, i) => {
  await wait(i * 0.13);
  const before = Date.now(), res = await fetch('https://breakside-ultimate-v1.web.app/manifest.json?' + before + i, { method: 'HEAD', cache: 'no-store' }), after = Date.now(), server = Date.parse(res.headers.get('date'));
  least = Math.max(least, before - server - 1000); most = Math.min(most, after - server);
}));
if(!(least <= most)) throw new Error('The clock could not be checked: ' + least + ' to ' + most);
const ahead = (least + most) / 2;
console.log('Clock ahead by ' + Math.round(ahead) + ' ms, give or take ' + Math.round((most - least) / 2) + '. Test ' + round + ' on ' + phone + ', ' + of + ' alerts, run ' + run + '.');

const options = {
  vapidDetails: { subject: 'https://breakside-ultimate-v1.web.app', publicKey: keys.public, privateKey: keys.private },
  TTL: 60, urgency: 'high', timeout: 10000, proxy: process.env.HTTPS_PROXY
};
await wait(Number(first));
for(let n = 1; n <= of; n++){
  const start = Date.now(), sentAt = Math.round(start - ahead);
  try {
    const res = await webpush.sendNotification(subscription, JSON.stringify({ round, run, n, of, sentAt }), options);
    console.log('#' + n + ' at ' + new Date(sentAt).toISOString().slice(11, 19) + ' UTC taken by the service after ' + (Date.now() - start) + ' ms (' + res.statusCode + ')');
  } catch(e){
    console.log('#' + n + ' REFUSED ' + (e.statusCode || '') + ' ' + (e.body || e.message));
    if([400, 401, 403, 404, 410].includes(e.statusCode)) process.exit(1);   // sending more wouldn't help
  }
  if(n < of) await wait(Number(gap) * (1 + Math.random()));
}
