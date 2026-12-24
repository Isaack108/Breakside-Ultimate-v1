# Roadmap

The phases that lead to v1.0. [vision.md](vision.md) says what v1.0 must do; this page says in what order it gets built. Update the status when a phase starts or finishes.

| Phase | What it covers | Status |
|---|---|---|
| 0 | Foundation and hosting | Done |
| 1 | Logic research and the change-plan build order | In progress |
| 2 | Removing Strava support, privacy page and account deletion | Not started |
| 3 | Day controls | Not started |
| 4 | Ground-up UI redesign, first-run setup and progress view | Not started |
| 5 | Timer alerts and release | Not started |

## Phase 0: foundation and hosting

Done. The decisions behind it are in [decisions.md](decisions.md).

## Phase 1: logic research and the build order

The [research report](research/field-sports-training.md) and [engine audit](research/engine-audit.md) are done. What remains is the [build order](research/change-plan.md#build-order) in the change plan, one small pull request at a time; that table shows which are built. It also fixes the [Phase 1 known issues](decisions.md#phase-1-logic-audit).

## Phase 2: Strava removal, privacy and account deletion

- **Remove Strava sync and its proxy** ([decision](decisions.md#the-strava-proxy-and-strava-support-will-be-removed)). Logging an activity by hand stays.
- **Privacy page** in plain language, matching what the app stores and sends.
- **Account deletion** that also deletes the player's cloud data.

The privacy page and account deletion are here so they are done well before Phase 5's audit.

Automatic watch connections are not part of this phase. They come after v1.0.

## Phase 3: day controls

- **Day states** replace the lock and the X (day off) buttons.
- **Swaps** for location, equipment and injury.

This phase also fixes the [Phase 3 known issues](decisions.md#phase-3-day-controls).

## Phase 4: ground-up UI redesign

1. Screen map
2. Design system
3. Rebuild, one screen at a time

Two new screens are part of this phase:

- **First-run setup**, including the check that the player is 18 or older.
- **Progress view:** simple trends for lifts, test results and consistency.

The landing block should show as one grouped item ([why](decisions.md#foundation-gets-landing-drills-instead-of-reactive-jumps)).

## Phase 5: timer alerts and release

1. Timer alerts
2. Clinician review of the injury and illness advice, of the check-in's sore-spot rule, of what the groin limit covers, and of when low check-ins suggest seeing a clinician ([why](research/change-plan.md#still-open))
3. Audit the app against [vision.md](vision.md)
4. Use it for a real week
5. Tag v1.0
