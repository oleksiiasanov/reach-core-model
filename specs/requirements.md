# Requirements: Auction-Based Ads Simulator

## Functional Requirements

### FR1: Time Bucket Simulation
- Simulate a single day in discrete time buckets
- Default time bucket size: 5 minutes
- Time progress calculated as: `time_progress = elapsed_time / total_day_duration`
- Support configurable time bucket size via config

### FR2: Traffic Model
- Read traffic timeseries from `traffic_timeseries.csv`
- Each row represents feed requests for a time bucket
- Generate feed pages with configurable slots per request (default: 40 slots)
- Support optional query bucket filtering (query_bucket column may be empty/null; if provided, can be used for candidate filtering)

### FR3: Candidate Selection
- Load ads from `ads.csv` filtered by category_id
- Optional filtering by query_bucket if mapping provided (MVP: basic support; advanced query matching deferred to future)
- Load campaigns from `campaigns.csv` for paid eligibility determination
- Match campaigns by category_id (and query_bucket if used)
- Campaign time windows (start_time, end_time) determine if campaign is active for a given time bucket

### FR4: Campaign Management
- Support two scope types: `ad` (PPV) and `profile` (Reach Profile)
- Maintain per-scope daily state:
  - `remaining_budget_today`: remaining budget for the day
  - `actual_spend_today`: cumulative spend for the day
  - `paused_until`: timestamp when scope can resume (if paused)
- Campaign eligibility based on active time windows (start_time, end_time)

### FR5: Auction System
- Perform auction at scope level (not individual ad level)
- Compute time progress for pacing calculations
- Pacing gating:
  - Calculate `expected_spend_by_now = daily_budget * time_progress`
  - Scope is ineligible if:
    - `actual_spend_today > expected_spend_by_now * (1 + pacing_tolerance)` OR
    - `now < paused_until` OR
    - `remaining_budget_today <= 0`
- Pressure calculation: `pressure = remaining_budget_today / remaining_time_today`
  - `remaining_time_today = 1.0 - time_progress` (fraction of day remaining)
  - If remaining_time_today <= 0, pressure is 0 (scope ineligible)
- Ranking: sort eligible scopes by pressure DESC (highest pressure first)
- Effective bid: `effective_bid = min_bid + rank_index * bid_step`
  - rank_index is 0-based (highest pressure = rank 0, gets min_bid)
  - rank_index increments for each lower-pressure scope
- Pricing: first-price auction (price_per_impression = effective_bid)
  - Future enhancement: second-price auction (winner pays second-highest bid + 1 cent)

### FR6: Feed Assembly Policy
- Sponsored insertion policy:
  - Reserve `sponsored_share` of slots for paid winners (default: 0.2 → 8/40 slots)
  - Number of sponsored slots = `floor(slots_per_request * sponsored_share)`
  - Remaining slots are organic picks
  - If insufficient paid scopes available, fill remaining slots with organic
- Organic ranking:
  - Relevance score = quality_score (from ads.csv)
  - Sort ads by quality_score DESC (highest quality first)
  - Optional adjustment by category_params (MVP: not implemented, use quality_score directly)
- Paid winner selection:
  - Pick top eligible scope by effective_bid (ties broken deterministically by scope_id or campaign_id)
  - Choose specific ad within scope:
    - **PPV (scope_type="ad")**: the ad itself (scope_id = ad_id)
    - **Reach Profile (scope_type="profile")**: rotation among seller's eligible ads matching category
      - Pick ad with least_impressions_today for this scope
      - Break ties deterministically (e.g., by ad_id)
      - Avoid duplicates within same page (if ad already selected, pick next in rotation)

### FR7: Seller Exposure Fairness
- Apply per-page seller cap (soft cap):
  - Count distinct sellers in candidate ad pool for the page
  - If distinct sellers >= `seller_cap_competition_threshold` (default: 50):
    - Cap max ads per seller per page to `seller_cap_per_page` (default: 1)
    - Cap applies to both organic and paid placement
    - Allow paid ads to exceed cap by at most `seller_cap_paid_excess` (default: 1) if needed to fill sponsored slots
  - If distinct sellers < threshold, no cap applied
  - When cap is active: enforce during feed assembly, prioritize paid slots, then apply cap to organic

### FR8: Billing
- Bill on impression generation (assume all items on page are viewed in MVP; viewability modeling deferred to future)
- For each paid impression:
  - Decrement `remaining_budget_today` by `price_per_impression` (clamp to 0, never negative)
  - Increment `actual_spend_today` by `price_per_impression`
  - Handle floating-point rounding: use epsilon (0.0001) for comparisons
- Overspend handling (checked after each billing event):
  - Calculate `expected_spend_by_now = daily_budget * time_progress`
  - If `actual_spend_today > expected_spend_by_now * (1 + hard_overspend_tolerance)`:
    - Set `paused_until = now + cooldown_minutes` (timestamp when scope can resume)
  - Hard stop: if `remaining_budget_today <= epsilon` (0.0001), mark scope as exhausted (no further billing)
  - Budget accuracy: `remaining_budget_today = daily_budget - actual_spend_today` (within epsilon)

### FR9: Contact Simulation
- Read category parameters from `category_params.csv`
- Contact probability per impression:
  - `p_contact = base_contact_rate * quality_score * position_decay(position_index)`
  - Clamp final probability to [0, 1] range
- Position decay modes (from category_params.position_decay_mode):
  - **linear**: `decay_multiplier = max(0, 1 - (position_index * position_decay_param))`
  - **exponential**: `decay_multiplier = exp(-position_index * position_decay_param)`
  - **power**: `decay_multiplier = 1 / (1 + position_index)^position_decay_param`
  - If mode unrecognized, default to linear
- Position index is 0-based (first slot = 0, second slot = 1, etc.)
- Simulate contacts using seeded RNG (Bernoulli trial with probability p_contact)

### FR10: Reporting
- Generate three CSV reports in `/out` directory:
  1. `seller_daily_report.csv`: Seller-level aggregations
  2. `scope_daily_report.csv`: Campaign scope-level metrics
  3. `category_timeseries_report.csv`: Category-level time-series data

### FR11: CLI Interface
- Command: `npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --seed 42`
- Support config file: `config/sim.yaml` (or JSON) with defaults
- Required arguments: inputs directory, output directory, date
- Optional arguments: seed (default: 42), config file path

## Input Schemas

### Input File: `traffic_timeseries.csv`
| Column | Type | Required | Description |
|--------|------|----------|-------------|
| ts | ISO8601 timestamp | Yes | Time bucket timestamp |
| category_id | string | Yes | Category identifier |
| query_bucket | string | No | Optional query bucket identifier |
| feed_requests | integer | Yes | Number of feed requests in this time bucket |
| slots_per_request | integer | No | Slots per feed request (default: 40) |

### Input File: `ads.csv`
| Column | Type | Required | Description |
|--------|------|----------|-------------|
| ad_id | string | Yes | Unique ad identifier |
| seller_id | string | Yes | Seller identifier |
| category_id | string | Yes | Category identifier |
| quality_score | float | Yes | Relevance/quality score (0-1 range) |

### Input File: `campaigns.csv`
| Column | Type | Required | Description |
|--------|------|----------|-------------|
| campaign_id | string | Yes | Unique campaign identifier |
| scope_type | enum (ad\|profile) | Yes | Scope type: "ad" for PPV, "profile" for Reach Profile |
| scope_id | string | Yes | Ad ID for PPV, seller_id/profile_id for Reach Profile |
| seller_id | string | Yes | Seller identifier |
| category_id | string | Yes | Category identifier |
| daily_budget | float | Yes | Daily budget amount |
| start_time | ISO8601 timestamp | Yes | Campaign start time |
| end_time | ISO8601 timestamp | Yes | Campaign end time |

### Input File: `category_params.csv`
| Column | Type | Required | Description |
|--------|------|----------|-------------|
| category_id | string | Yes | Category identifier |
| base_contact_rate | float | Yes | Base contact rate (0-1 range) |
| position_decay_mode | enum (linear\|exponential\|power) | Yes | Position decay function mode. Valid values: "linear", "exponential", "power". Default to "linear" if unrecognized. |
| position_decay_param | float | Yes | Position decay parameter. Interpretation depends on mode: linear (multiplier), exponential (decay rate), power (exponent) |

## Output Schemas

### Output File: `seller_daily_report.csv`
| Column | Type | Description |
|--------|------|-------------|
| date | date (YYYY-MM-DD) | Simulation date (ISO format: YYYY-MM-DD) |
| seller_id | string | Seller identifier |
| total_ads | integer | Total number of distinct ads belonging to seller (from ads.csv) |
| planned_daily_budget | float | Sum of daily_budget across all seller's active campaigns |
| actual_spend | float | Sum of actual_spend_today across all seller's scopes |
| time_to_spend_50pct | ISO8601 timestamp or empty string | First time bucket timestamp when actual_spend >= 50% of planned_daily_budget. Empty string if never reached. |
| time_to_exhaust | ISO8601 timestamp or empty string | First time bucket timestamp when all seller's scopes exhausted (remaining_budget <= 0). Empty string if not exhausted. |
| impressions_total | integer | Total impressions for seller's ads (paid + organic) |
| impressions_paid | integer | Paid impressions for seller's ads |
| impressions_organic | integer | Organic impressions for seller's ads |
| contacts_total | integer | Total contacts for seller's ads (paid + organic) |
| contacts_paid | integer | Contacts from paid impressions |
| contacts_organic | integer | Contacts from organic impressions |
| cpc | float or empty string | Cost per contact = actual_spend / contacts_total (if contacts_total > 0). Empty string if contacts_total = 0. |

### Output File: `scope_daily_report.csv`
| Column | Type | Description |
|--------|------|-------------|
| date | date (YYYY-MM-DD) | Simulation date (ISO format: YYYY-MM-DD) |
| campaign_id | string | Campaign identifier (from campaigns.csv) |
| scope_type | enum (ad\|profile) | Scope type: "ad" for PPV, "profile" for Reach Profile |
| scope_id | string | Scope identifier (ad_id for PPV, seller_id/profile_id for Reach Profile) |
| seller_id | string | Seller identifier |
| category_id | string | Category identifier |
| daily_budget | float | Planned daily budget (from campaigns.csv) |
| actual_spend | float | Actual spend for this scope (actual_spend_today) |
| exhausted | boolean | Whether budget exhausted (remaining_budget_today <= epsilon). Output as "true" or "false" string, or 1/0 integer. |
| pause_minutes_total | integer | Total minutes scope was paused (sum of all pause durations) |
| impressions_paid | integer | Paid impressions for this scope |
| contacts_paid | integer | Contacts from paid impressions for this scope |
| avg_price | float | Average price per impression = actual_spend / impressions_paid (if impressions_paid > 0). 0.0 if impressions_paid = 0. |

### Output File: `category_timeseries_report.csv`
| Column | Type | Description |
|--------|------|-------------|
| ts | ISO8601 timestamp | Time bucket timestamp (from traffic_timeseries.csv) |
| category_id | string | Category identifier |
| feed_requests | integer | Number of feed requests in this time bucket (from traffic_timeseries.csv) |
| impressions_total | integer | Total impressions generated in this time bucket for this category |
| impressions_paid | integer | Paid impressions in this time bucket for this category |
| avg_active_scopes | float | Average number of eligible (non-exhausted, non-paused) scopes across all auction rounds in this time bucket |
| avg_price | float | Average price per paid impression in this time bucket = sum(prices) / impressions_paid (if impressions_paid > 0). 0.0 if impressions_paid = 0. |
| contacts_total | integer | Total contacts in this time bucket for this category |

## Configuration Parameters

All config parameters must be documented in `config/sim.yaml` (or JSON equivalent) with defaults:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| time_bucket_minutes | integer | 5 | Time bucket size in minutes |
| slots_per_request | integer | 40 | Default slots per feed request |
| sponsored_share | float | 0.2 | Fraction of slots reserved for paid (0-1) |
| min_bid | float | 0.01 | Minimum bid amount |
| bid_step | float | 0.01 | Bid increment per rank position |
| pacing_tolerance | float | 0.1 | Pacing tolerance (10% overspend allowed) |
| hard_overspend_tolerance | float | 0.2 | Hard overspend tolerance (20% triggers pause) |
| cooldown_minutes | integer | 60 | Pause duration when hard overspend detected |
| seller_cap_competition_threshold | integer | 50 | Minimum distinct sellers to trigger seller cap |
| seller_cap_per_page | integer | 1 | Maximum ads per seller per page when capped |
| seller_cap_paid_excess | integer | 1 | Maximum paid excess over cap |
| seed | integer | 42 | RNG seed for deterministic runs |

## Non-Functional Requirements

### NFR1: Determinism
- Simulation must be deterministic for the same seed value
- All RNG operations must use seeded random number generator
- Same inputs + same seed must produce identical outputs

### NFR2: Budget Accuracy
- Budget never goes below 0 by more than a small epsilon (e.g., 0.0001)
- Handle floating-point rounding errors gracefully
- Hard stop when remaining_budget_today <= 0

### NFR3: Performance
- Must complete single-day simulation in reasonable time (< 5 minutes for typical dataset)
- Memory-efficient processing (stream CSV if needed for large files)

### NFR4: Data Validation
- Validate required columns exist in input CSV files
- Validate data types match schema
- Report clear errors for invalid inputs

### NFR5: Error Handling
- Graceful handling of missing input files
- Clear error messages for configuration errors
- Continue simulation even if individual scopes fail (log and continue)

## Acceptance Criteria

### AC1: Synthetic Data Execution
- Running with synthetic data produces non-empty reports
- All three report files are generated with correct schemas
- Reports contain valid data (non-negative counts, valid timestamps)

### AC2: Deterministic Outputs
- Running with same inputs and seed produces identical outputs
- Running with different seeds produces different but valid outputs

### AC3: Budget Constraints
- No scope spends more than daily_budget (within epsilon)
- Budget balances are never negative (within epsilon)
- Exhausted scopes stop participating in auctions

### AC4: Pacing Controls
- Scopes pause when hard overspend tolerance exceeded
- Scopes resume after cooldown period
- Actual spend tracks expected spend within pacing tolerance

### AC5: Seller Exposure Fairness
- When competition threshold met, seller caps are applied
- Caps respect paid excess allowance
- Organic and paid placements both subject to caps

### AC6: Feed Assembly
- Sponsored slots contain paid winners (when budgets available)
- Organic slots filled when paid unavailable
- Total slots per page equals slots_per_request

### AC7: Reporting Completeness
- All required columns present in output files
- Column names match schema exactly
- Data types match schema (dates, floats, integers, booleans)
- Aggregations are correct (sums, averages, counts)

### AC8: CLI Functionality
- CLI accepts required arguments
- Config file overrides defaults
- Date parameter correctly filters/processes data
- Seed parameter enables deterministic runs
