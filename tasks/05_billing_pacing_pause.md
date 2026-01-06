# Task 05 — Billing, Pacing, and Pause Logic

## Goal
Implement billing on impressions, budget tracking, overspend detection, and pause/resume logic.

## Scope
- Bill impressions in real-time
- Update scope state (remaining_budget, actual_spend)
- Detect overspend and trigger pauses
- Handle budget exhaustion
- Respect pause state in eligibility

## Deliverables

### 1. Billing Module (`src/sim/billing.ts`)
Functions:
- `billImpression(scopeState: ScopeState, pricePerImpression: number, epsilon: number): void`
- `checkOverspend(scopeState: ScopeState, dailyBudget: number, timeProgress: number, hardOverspendTolerance: number, now: Date, cooldownMinutes: number): void`
- `updateScopeStateAfterBilling(scopeState: ScopeState, price: number, now: Date, dailyBudget: number, timeProgress: number, config: Config): void`

### 2. Budget Tracking
- Initialize scope states with remaining_budget_today = daily_budget
- Decrement remaining_budget_today by price_per_impression
- Increment actual_spend_today by price_per_impression
- Handle floating-point rounding (use epsilon: 0.0001)

### 3. Overspend Detection
- Calculate expected_spend_by_now = daily_budget * time_progress
- If actual_spend > expected_spend * (1 + hard_overspend_tolerance):
  - Set paused_until = now + cooldown_minutes
- If remaining_budget_today <= 0:
  - Mark scope as exhausted (no further billing)

### 4. Integration with Auction
- Eligibility check in auction module must respect paused_until
- Exhausted scopes (remaining_budget <= 0) are ineligible

## Acceptance Checks
- Budget decrements correctly on billing
- Actual spend increments correctly
- Budget never goes below -epsilon (0.0001)
- Hard overspend triggers pause (paused_until set)
- Paused scopes become ineligible
- Scopes resume after cooldown period
- Exhausted scopes (budget <= 0) stop billing
- Floating-point rounding handled gracefully

