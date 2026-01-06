# Task 01 — Foundation

## Goal
Set up project foundation: TypeScript configuration, project structure, core types, and basic utilities.

## Scope
- Initialize TypeScript configuration
- Set up project directory structure under `src/`
- Define core domain types based on requirements
- Set up seeded RNG utility for deterministic simulation
- Configure package.json scripts and minimal dependencies

## Deliverables

### 1. TypeScript Configuration
- `tsconfig.json` with Node.js 18+ target
- Strict type checking enabled
- Output to `dist/` or similar

### 2. Project Structure
Create directory structure:
```
src/
  model/
    types.ts
  utils/
    rng.ts
  index.ts (CLI entry stub)
```

### 3. Core Types (`src/model/types.ts`)
Define TypeScript interfaces/types for:
- `Ad`: ad_id, seller_id, category_id, quality_score
- `Campaign`: campaign_id, scope_type, scope_id, seller_id, category_id, daily_budget, start_time, end_time
- `ScopeState`: remaining_budget_today, actual_spend_today, paused_until, impressions_today (for rotation)
- `CategoryParams`: category_id, base_contact_rate, position_decay_mode, position_decay_param
- `TrafficRow`: ts, category_id, query_bucket?, feed_requests, slots_per_request?
- Enums: `ScopeType` ("ad" | "profile")

### 4. Seeded RNG Utility (`src/utils/rng.ts`)
- Seeded random number generator class
- Methods: `random()` (0-1), `randomInt(min, max)`, `sample(array)`
- Constructor accepts seed (number)
- Must be deterministic for same seed

### 5. Package Configuration
- Update `package.json` with:
  - Script: `"simulate": "ts-node src/index.ts"` (or compiled approach)
  - TypeScript dependency
  - Minimal CSV parsing library (e.g., `csv-parse`) or danfojs-node
  - YAML parser if using YAML config (e.g., `js-yaml`)
- Document dependencies in README or package.json comments

## Acceptance Checks
- TypeScript compiles without errors
- Types match requirements.md schemas exactly
- RNG produces deterministic sequence for seed=42
- Project structure aligns with planned modules
- No runtime dependencies on external services/DBs

