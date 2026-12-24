# Owner preferences

What the owner wants, so that choices can be made the way they would make them. Written from the owner's own list on 2026-12-24. Change it only when the owner says so. If it disagrees with [vision.md](vision.md), ask the owner.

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

An ambitious overhaul, not a reskin. Details are in the [roadmap](roadmap.md#phase-4-ground-up-ui-redesign).

- **Onboarding:** 18+ check, season dates, watch choice and equipment
- **Check-in labels** that match the player's watch
- **A branded loading screen** that never delays today's workout, and a welcome message
- **A clean day view,** with long blocks such as landing and the practice warm-up shown as one grouped item
- **Streaks and a training score** that reward following the plan. Rest days, Easy days and injury skips keep a streak.
- **Small animations** that respect reduce-motion
- **Haptics only if reliable.** They [aren't on iPhone](roadmap.md#haptics) as of 2026-12-24, so v1.0 has none.

## Release

v1.0 is done when every must-have in [vision.md](vision.md) works and every release check passes, including a clinician's review of the injury and illness wording.

## Process

- One focus per pull request. Record leftovers for the phase they belong to instead of growing it.
- Explain things in plain English.
- Never spend money, change billing or touch the owner's accounts without asking.
