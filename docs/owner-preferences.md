# Owner preferences

What the owner wants, so that choices can be made the way they would make them. Written from the owner's own list on 2026-12-24, with Phase 4 updated from an interview on 2026-12-27. Change it only when the owner says so. If it disagrees with [vision.md](vision.md), ask the owner.

## Goal

- A polished, genuinely effective, research-based training app for adult (18+) club and college ultimate players, from beginners to serious competitors.
- No deadline: quality over speed.
- Not selling yet, but build to a standard that could be sold.

## Safety first

- **When the evidence is thin or the options are close, choose the one that is safer for the player.**
- **A limit protects the whole injury, not one exercise,** and works the same in both tiers. Players don't read descriptions.
- **Nothing a low check-in removes may return elsewhere,** including through days off or swaps. The owner keeps one exception: if an Easy day takes out the week's only lift, it may move to a later safe day ([rule](training-principles.md#readiness)).
- **Beginners get conservative progressions.**
- **Prevention work should never look optional:** warm-ups, landings, Nordics and Copenhagens.

## Evidence

- Ground training rules in the [research report](research/field-sports-training.md) and cite the section.
- Mark our own numbers as judgment calls (tier C).
- How the player feels outranks any watch score.

## Product

- Offline-first. Today's workout must open instantly.
- Firebase Hosting on the free Spark plan, Firestore as the source of truth with an offline cache, Google sign-in, and no pasted config.
- Watch numbers are charted only and never change the plan. Automatic watch connections and Strava are out of v1.0.
- Every planned session needs an option that uses no equipment.

## Phase 4

An ambitious overhaul, not a reskin. Details are in the [roadmap](roadmap.md#phase-4-ground-up-ui-redesign) and the [screen map](specs/screen-map.md).

**What was wrong:** it "looks like an early AI-generated prototype, not a product". Everything has the same visual weight, there are boxes inside boxes, text sizes and spacing are inconsistent, it shows codes instead of plain words, and it has no identity.

**What it should feel like:** a polished training app, the way Strava and Garmin Connect do.

- **One obvious next action per screen,** and details on tap
- **Strong type:** big numbers and only a few text sizes, on one spacing scale
- **A restrained palette,** with pillar colors as accents, and one icon set
- **Mood:** focused and calm while training, with bold type and color when a day is finished or a streak grows. A light touch of ultimate culture in the wording, but **never jokes or slang mid-workout, or around pain, illness or injury.**
- **Dark by default,** with a light theme to choose for sunny fields

**Identity**

- **Teal #2EE6C8 on near-black, disc flight lines, and jersey-style condensed numerals.** No field motif.
- **No mascot.** Outside reviewers voted against one: Breakside's mark must sit comfortably beside any team's own logo.
- **Logo:** a heavy, slanted B cut by a flight path (concept B3), with the BREAKSIDE wordmark cut the same way. See the [brand brief](brand-brief.md).
- **The owner may hire a designer** for the final logo, so logos live in one folder and can be swapped without code changes.

**Choices**

- **Today:** direction A, with direction B's big moments
- **Tabs:** Today, Plan and Progress, with everything else behind the avatar
- **Workouts:** one exercise at a time. Set by set for lifts and full-rest sprints, one tap for the rest
- **Check-in:** a row in the card on Today, above the workout. A tap opens its sheet, and it saves by itself once both answers and any follow-up are in, with *Undo* and no *Save* button. The day may change in view. Always skippable, with labels that match the player's watch
- **Streak:** weeks on plan. Rest days, Easy days, days off and injury skips keep it
- **Training score:** how much of your plan you did over the last 4 weeks
- **Onboarding:** 18+ check, season dates, watch choice, equipment and training goal
- **A branded loading screen** that never delays today's workout, and a welcome message
- **Long blocks** such as landing and the practice warm-up shown as one grouped item

**Motion matters a lot.** The app should feel alive: screens slide or fade, ticks are satisfying, lists reflow smoothly, numbers count up, the rest timer drains, and finishing a day or growing a streak gets a small celebration. Quick, springy, never slowing a workout, and **off when reduce-motion is on.** View Transitions and CSS first, then Motion or AutoAnimate, copied into the app.

**Haptics** on ticks and completions wherever the phone supports them. [iPhones can do very little](roadmap.md#haptics).

**The owner signs off on how screens look** before they merge: the [build order](roadmap.md#phase-4-build-order) says which.

## Release

v1.0 is done when every must-have in [vision.md](vision.md) works and every release check passes, including a clinician's review of the injury and illness wording.

## Process

- One focus per pull request. Record leftovers for the phase they belong to instead of growing it.
- Explain things in plain English.
- Never spend money, change billing or touch the owner's accounts without asking.
