# Link the privacy page from Google's sign-in screen

For the owner: about 10 minutes, in a browser on a computer. It puts a link to Breakside's privacy page where Google asks players to sign in.

Written 2027-01-02 from [Google's help](https://support.google.com/cloud/answer/15549049). We couldn't open the console itself, so a button may have a slightly different name.

**It is free, and doesn't turn on billing.** If a page asks for a card, stop: you are in the wrong place.

## Part 1: add the links

1. **Open** <https://console.cloud.google.com/auth/branding?project=breakside-ultimate-v1> and sign in with the Google account that owns the Firebase project.
   - If the link doesn't work: go to <https://console.cloud.google.com>, pick **breakside-ultimate-v1** in the project list at the top, open the menu (☰), then **Google Auth Platform** and **Branding**. Older versions call it **APIs & Services**, then **OAuth consent screen**.
2. **Check that the project at the top is breakside-ultimate-v1.**
3. **Fill in the page.** Change only these fields:

   | Field | What to enter |
   |---|---|
   | App name | `Breakside` |
   | User support email | The address that players may write to. Google shows it to them. It is usually a list of the addresses you own there: pick the one on the privacy page if it is in it |
   | App logo | **Leave it as it is.** A new logo makes Google review the app |
   | Application home page | `https://breakside-ultimate-v1.firebaseapp.com/` |
   | Application privacy policy link | `https://breakside-ultimate-v1.firebaseapp.com/privacy.html` |
   | Application terms of service link | Leave empty. Breakside has none |
   | Authorized domains | `breakside-ultimate-v1.firebaseapp.com` and `breakside-ultimate-v1.web.app`. Keep any that are there |
   | Developer contact information | Your own email. Only Google uses it |

   If it refuses the links, add the authorized domains first, save, and try again.
4. **Press Save.**
5. **Open Audience** in the menu on the left. It should say:
   - **User type: External**
   - **Publishing status: In production.** If it says *Testing*, only people on a list can sign in. Press **Publish app** and confirm.
6. **Open Data Access.** The only scopes should be `openid`, `email` and `profile`, or none listed. Add nothing. These need no review by Google.

**Check it:** open the app in a private window, choose *Create an account*, and look at Google's page before you pick an account. Then do Part 2, because the link may not show yet.

## Part 2: ask Google to show them

Google shows an app's own name and links only after it has checked who owns the website. Until then players see `breakside-ultimate-v1.firebaseapp.com` instead of *Breakside*. **Sign-in works either way.**

1. **Prove that the website is yours.** Open <https://search.google.com/search-console> with the same Google account.
   1. Press **Add property** and choose **URL prefix**, not *Domain*: the domain belongs to Google, so that one can't work.
   2. Enter `https://breakside-ultimate-v1.firebaseapp.com/`.
   3. Choose **HTML tag**. Copy the whole line it shows, which starts with `<meta name="google-site-verification"`.
   4. **Paste that line to Claude** and say "add this for Search Console". It isn't a password, and everyone can see it once it is published. Claude opens a small pull request.
   5. Once it is live, go back and press **Verify**.
2. **Go back to Branding.** Press **Verify branding**. Google's checks usually take two to three business days, and it may write to your developer contact address.
3. **Press Publish branding** once it says the branding is verified. Without this last step nothing changes for players.

## If Google says no

| It says | What to do |
|---|---|
| **The home page isn't registered to you** | Others report this for `firebaseapp.com` addresses even after Search Console says yes ([one](https://discuss.google.dev/t/oauth-branding-verification-fails-despite-verified-firebase-hosting-domain-ownership/418634), [two](https://discuss.google.dev/t/oauth-verification-stuck-on-homepage-requirements-firebase-web-app-domain-not-recognized/333105)). Answer Google's email once and say that the site is on Firebase Hosting. If that fails, leave it: see below |
| **The home page doesn't link to the privacy policy** | It does: Welcome has *What is saved and who can see it*. A new visitor sees it, but only once the app has loaded. Tell Claude, who can add a link that is there from the start |
| **The home page doesn't explain the app** | The same: tell Claude what it says |

**If it can't be verified,** nothing is lost. The links are saved, sign-in works, and the privacy page is linked where players decide: on Welcome, in *You* and in the guide. The sure fix is a web address of your own, such as a `.com`, for about $10 to $20 a year. That is your choice, and v1.0 doesn't need it.

## Done when

- [ ] Both links are saved under **Branding**
- [ ] **Audience** says *External* and *In production*
- [ ] Signing in still works from both addresses, on your phone
- [ ] Google's screen shows *Breakside* and the privacy link, or Google said no and you have decided to leave it

Tell Claude when it is done, and [the release audit](release-audit.md) gets its tick.
