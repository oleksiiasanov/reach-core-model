# Task 00 — Spec Sync (Open Spec)

## Goal
Align the repository with a complete Open Spec for the auction-based ads simulator before implementation.

## Steps
1) Read existing documents:
   - specs/vision.md
   - specs/requirements.md
   - any existing notes under specs/ or openspec/

2) Replace/upgrade the docs:
   - Rewrite `specs/vision.md` to describe:
     - The purpose of the simulator
     - What is being modeled (traffic → feed pages → auction/pacing → billing → contacts)
     - The reason for seller exposure fairness (prevent domination by listing volume)
     - What MVP includes vs. future steps
   - Rewrite `specs/requirements.md` to include:
     - Input file formats (CSV mandatory): schemas with column names + types
     - Output report formats (CSV): schemas + definitions
     - Config parameters and defaults (min_bid, bid_step, pacing tolerances, cooldown, seller caps, sponsored_share, seed, time bucket)
     - Determinism requirements
     - Acceptance criteria / test checklist

3) implementation plan:
   - Add tasks/01_foundation.md
   - Add tasks/02_data_io.md
   - Add tasks/03_engine_auction.md
   - Add tasks/04_engine_feed_rotation_caps.md
   - Add tasks/05_billing_pacing_pause.md
   - Add tasks/06_contacts_model.md
   - Add tasks/07_reporting.md
   - Add tasks/08_synthetic_data_demo.md
   - Add tasks/09_readme_cli.md
   Each task must define: scope, deliverables, and acceptance checks.

## Deliverables
- Updated `specs/vision.md`
- Updated `specs/requirements.md`
- New tasks files as described above

## Acceptance Checks
- Specs are complete enough that an engineer can implement without guessing.
- All column names are explicit and consistent across docs.
- MVP boundaries are clearly stated (CSV only, offline, one-day simulation).

