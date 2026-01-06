# Task 03 — Engine: Auction

## Goal
Implement scope-level auction system with pressure-based ranking and effective bid calculation.

## Scope
- Calculate time progress for pacing
- Filter eligible scopes based on budget and pause state
- Compute pressure for each scope
- Rank scopes by pressure
- Calculate effective bids
- Select winning scope for a sponsored slot

## Deliverables

### 1. Auction Module (`src/sim/auction.ts`)
Functions:
- `calculateTimeProgress(currentTime: Date, dayStart: Date, dayEnd: Date): number`
- `isScopeEligible(scopeState: ScopeState, dailyBudget: number, timeProgress: number, pacingTolerance: number, now: Date): boolean`
- `calculatePressure(remainingBudget: number, remainingTime: number): number`
- `rankScopesByPressure(scopes: ScopeWithState[]): ScopeWithState[]` (sorts DESC)
- `calculateEffectiveBid(rankIndex: number, minBid: number, bidStep: number): number`
- `selectWinningScope(eligibleScopes: ScopeWithState[], minBid: number, bidStep: number): { scope: ScopeWithState, effectiveBid: number }`

### 2. Scope State Management
- Initialize scope states from campaigns
- Track remaining_budget_today, actual_spend_today, paused_until per scope
- Scope state updates happen in billing module (Task 05)

### 3. Configuration Integration
- Read auction parameters from config: min_bid, bid_step, pacing_tolerance
- Use config values in auction functions

## Acceptance Checks
- Time progress calculated correctly (0.0 to 1.0 range)
- Ineligible scopes excluded (budget <= 0, paused, overspend)
- Pressure calculation: pressure = remaining_budget / remaining_time
- Ranking sorts by pressure descending
- Effective bid: min_bid + rank_index * bid_step
- Winner selection picks highest effective bid (or first if ties)
- Deterministic for same input state

