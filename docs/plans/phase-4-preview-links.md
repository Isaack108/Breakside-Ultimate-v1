# Phase 4, PR 1: preview links

[Build order](../roadmap.md#phase-4-build-order), PR 1. Each sign-off pull request gets its own web address, so the owner can try motion and touch on a real phone before it merges.

## What changes for the player

Nothing. Sync works at the same two addresses as today.

## What changes for the owner

- A pull request with the label **`sign-off`** gets a comment with a link. The link stays the same as the pull request changes.
- The preview starts empty and has its own storage. A backup from the real app can be restored into it.
- It is deleted when the pull request closes, and expires after 30 days anyway.

## How a preview is kept away from real data

A preview is served by the same Firebase project, so `/__/firebase/init.json` most likely answers there too. Today the app would then connect to the real database. Two separate locks:

1. **The app syncs only at the two live addresses.** `loadConfig` in `js/storage/sync.js` returns nothing at any other address, before it asks for the settings or reads a saved copy. Today it refuses only localhost. The emulators still work on localhost.
2. **Google sign-in is never switched on for previews.** Firebase's tool normally adds each preview to the project's list of sign-in addresses. `--no-authorized-domains` stops that. Without signing in, `firestore.rules` refuses everything.

## The workflow

`.github/workflows/preview.yml`, on pull requests:

- **Publish** when the label is there, and again on each push. It first runs `tests/sync.test.js`, which covers lock 1, then `firebase hosting:channel:deploy pr-<number>`, and writes or updates one comment.
- **Delete** when a labelled pull request closes.
- **Firebase's tool is run directly,** at the version `deploy.yml` uses. The ready-made GitHub action has no setting for lock 2.

**The deploy key:** it is the one `deploy.yml` uses. It can publish the website, the live one included, and nothing else. The difference is that it is now used before a pull request has merged, which is why the owner merges this one.

- Only branches in this repository qualify, never forks, and only once someone who can edit the repository adds the label.
- The app is built in a step that doesn't have the key. The upload step leaves out the build script, so the pull request's build script isn't handed it.
- This guards against accidents, not against someone who can push to this repository. They could change the workflow itself, which is already true today.

**Order:** both jobs share one queue per pull request, so a preview can't come back after it was deleted. If the label is removed first, the preview stays until it expires.

**Free plan:** previews share the 10 GB of storage and 10 GB of downloads a month. The app is about 3 MB.

## Not in this pull request

- Screenshots or recordings in the comment
- A preview for every pull request: it would use the key more often for no benefit

## Tests

In `tests/sync.test.js`:

- a preview address, and addresses that only look like the live ones, get no settings, even when the server offers them and a copy is saved
- the workflow keeps lock 2, skips forks, and can't publish to the live site

**Expected to change:** one existing test. Its checks for a missing or wrong project used `example.com`, which is now refused by its address, so they move to a live address. No plan, score or saved data changes, so no research section applies.

## What can only be checked on GitHub

Publishing needs the key, so it can't be tried here. The pull request opens without the label. The owner can add it to that pull request to see a preview before merging.
