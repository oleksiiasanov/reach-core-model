/**
 * Auction module: scope-level auction system with pressure-based ranking.
 * 
 * Implements FR5 from specs/requirements.md:
 * - Time progress calculation for pacing
 * - Scope eligibility filtering
 * - Pressure-based ranking
 * - Effective bid calculation
 * - Winner selection
 */

import { ScopeState, ScopeWithState } from "../model/types";

/**
 * Calculate time progress as a fraction of the day elapsed.
 * 
 * @param currentTime - Current time in the simulation
 * @param dayStart - Start of the simulation day (00:00:00)
 * @param dayEnd - End of the simulation day (23:59:59)
 * @returns Time progress as a fraction [0.0, 1.0]
 */
export function calculateTimeProgress(
  currentTime: Date,
  dayStart: Date,
  dayEnd: Date
): number {
  const totalDuration = dayEnd.getTime() - dayStart.getTime();
  const elapsed = currentTime.getTime() - dayStart.getTime();
  
  if (totalDuration <= 0) {
    return 1.0; // Day is over or invalid
  }
  
  const progress = elapsed / totalDuration;
  return Math.max(0.0, Math.min(1.0, progress)); // Clamp to [0, 1]
}

/**
 * Check if a scope is eligible to participate in the auction.
 * 
 * Eligibility criteria (from FR5):
 * - Scope is not paused (now >= paused_until or paused_until is null)
 * - Scope has remaining budget (remaining_budget_today > 0)
 * - Scope is within pacing tolerance (actual_spend <= expected_spend * (1 + pacing_tolerance))
 * 
 * @param scopeState - Current state of the scope
 * @param dailyBudget - Daily budget for this scope
 * @param timeProgress - Time progress as fraction [0.0, 1.0]
 * @param pacingTolerance - Pacing tolerance (e.g., 0.1 for 10% overspend allowed)
 * @param now - Current timestamp
 * @returns true if scope is eligible, false otherwise
 */
export function isScopeEligible(
  scopeState: ScopeState,
  dailyBudget: number,
  timeProgress: number,
  pacingTolerance: number,
  now: Date
): boolean {
  // Check if paused
  if (scopeState.paused_until !== null && now < scopeState.paused_until) {
    return false;
  }
  
  // Check if budget exhausted (use epsilon for floating-point comparison)
  const BUDGET_EPSILON = 0.0001;
  if (scopeState.remaining_budget_today <= BUDGET_EPSILON) {
    return false;
  }
  
  // Check pacing: expected_spend_by_now = daily_budget * time_progress
  const expectedSpendByNow = dailyBudget * timeProgress;
  const maxAllowedSpend = expectedSpendByNow * (1 + pacingTolerance);
  
  if (scopeState.actual_spend_today > maxAllowedSpend) {
    return false; // Overspent beyond tolerance
  }
  
  return true;
}

/**
 * Calculate pressure for a scope.
 * 
 * Pressure = remaining_budget_today / remaining_time_today
 * - Higher pressure = more urgent to spend remaining budget
 * - Used for ranking scopes in auction
 * 
 * @param remainingBudget - Remaining budget for the scope
 * @param remainingTime - Remaining time as fraction [0.0, 1.0] (1.0 - timeProgress)
 * @returns Pressure value (0 if no time remaining)
 */
export function calculatePressure(
  remainingBudget: number,
  remainingTime: number
): number {
  if (remainingTime <= 0) {
    return 0; // No time remaining, ineligible
  }
  
  if (remainingBudget <= 0) {
    return 0; // No budget remaining, ineligible
  }
  
  return remainingBudget / remainingTime;
}

/**
 * Rank eligible scopes by pressure (descending order).
 * 
 * Highest pressure scopes are ranked first (rank_index = 0).
 * Ties are broken deterministically by scope_id (campaign_id + scope_id).
 * 
 * @param scopes - Array of scopes with state
 * @param timeProgress - Current time progress [0.0, 1.0]
 * @returns Array of scopes sorted by pressure DESC
 */
export function rankScopesByPressure(
  scopes: ScopeWithState[],
  timeProgress: number
): ScopeWithState[] {
  const remainingTime = 1.0 - timeProgress;
  
  // Calculate pressure for each scope
  const scopesWithPressure = scopes.map(scope => ({
    scope,
    pressure: calculatePressure(scope.state.remaining_budget_today, remainingTime),
  }));
  
  // Sort by pressure DESC, then by scope_id for deterministic tie-breaking
  return scopesWithPressure
    .sort((a, b) => {
      // Primary sort: pressure descending
      if (b.pressure !== a.pressure) {
        return b.pressure - a.pressure;
      }
      // Tie-break: deterministic by scope identifier (campaign_id + scope_id)
      const idA = `${a.scope.campaign.campaign_id}:${a.scope.campaign.scope_id}`;
      const idB = `${b.scope.campaign.campaign_id}:${b.scope.campaign.scope_id}`;
      return idA.localeCompare(idB);
    })
    .map(item => item.scope);
}

/**
 * Calculate effective bid for a scope based on its rank position.
 * 
 * Effective bid = min_bid + rank_index * bid_step
 * - rank_index is 0-based (highest pressure = rank 0, gets min_bid)
 * - Each lower rank gets bid_step increment
 * 
 * @param rankIndex - Zero-based rank index (0 = highest pressure)
 * @param minBid - Minimum bid amount
 * @param bidStep - Bid increment per rank position
 * @returns Effective bid amount
 */
export function calculateEffectiveBid(
  rankIndex: number,
  minBid: number,
  bidStep: number
): number {
  return minBid + rankIndex * bidStep;
}

/**
 * Select winning scope from eligible scopes and calculate its effective bid.
 * 
 * Process:
 * 1. Rank scopes by pressure (DESC)
 * 2. Calculate effective bids for each ranked scope
 * 3. Select the scope with highest effective bid (rank 0, which is highest pressure)
 * 
 * Note: In first-price auction (MVP), the winner pays their effective_bid.
 * 
 * @param eligibleScopes - Array of eligible scopes with state
 * @param timeProgress - Current time progress [0.0, 1.0]
 * @param minBid - Minimum bid amount
 * @param bidStep - Bid increment per rank position
 * @returns Winning scope and its effective bid, or null if no eligible scopes
 */
export function selectWinningScope(
  eligibleScopes: ScopeWithState[],
  timeProgress: number,
  minBid: number,
  bidStep: number
): { scope: ScopeWithState; effectiveBid: number } | null {
  if (eligibleScopes.length === 0) {
    return null;
  }
  
  // Rank scopes by pressure
  const rankedScopes = rankScopesByPressure(eligibleScopes, timeProgress);
  
  // Winner is the first (highest pressure) scope
  const winner = rankedScopes[0];
  
  // Calculate effective bid (rank 0 gets min_bid)
  const effectiveBid = calculateEffectiveBid(0, minBid, bidStep);
  
  return {
    scope: winner,
    effectiveBid,
  };
}

/**
 * Rank eligible scopes for a batch and return ranked list with effective bids.
 * 
 * This is a pure function that ranks all eligible scopes and calculates
 * their effective bids. Used by feed assembly to select multiple winners
 * or to understand the auction ranking.
 * 
 * @param eligibleScopes - Array of eligible scopes with state
 * @param timeProgress - Current time progress [0.0, 1.0]
 * @param minBid - Minimum bid amount
 * @param bidStep - Bid increment per rank position
 * @returns Array of ranked scopes with their effective bids (sorted by pressure DESC)
 */
export function rankScopesForBatch(
  eligibleScopes: ScopeWithState[],
  timeProgress: number,
  minBid: number,
  bidStep: number
): Array<{ scope: ScopeWithState; effectiveBid: number; rankIndex: number }> {
  if (eligibleScopes.length === 0) {
    return [];
  }
  
  // Rank scopes by pressure
  const rankedScopes = rankScopesByPressure(eligibleScopes, timeProgress);
  
  // Calculate effective bid for each ranked scope
  return rankedScopes.map((scope, index) => ({
    scope,
    effectiveBid: calculateEffectiveBid(index, minBid, bidStep),
    rankIndex: index,
  }));
}

