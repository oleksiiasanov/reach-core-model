/**
 * Billing module: budget tracking, billing on impressions, overspend detection, and pause logic.
 * 
 * Implements FR8 from specs/requirements.md:
 * - Bill impressions in real-time
 * - Update scope state (remaining_budget, actual_spend)
 * - Detect overspend and trigger pauses
 * - Handle budget exhaustion
 */

import { ScopeState } from "../model/types";

/**
 * Budget epsilon for floating-point comparisons (0.0001).
 * Used to handle rounding errors and determine exhaustion.
 */
export const BUDGET_EPSILON = 0.0001;

/**
 * Check if a scope is exhausted (no remaining budget).
 * 
 * @param scopeState - Current state of the scope
 * @returns true if remaining_budget_today <= epsilon
 */
export function isScopeExhausted(scopeState: ScopeState): boolean {
  return scopeState.remaining_budget_today <= BUDGET_EPSILON;
}

/**
 * Bill a single impression and update scope state.
 * 
 * Updates:
 * - Decrement remaining_budget_today by price (clamped to 0, never negative)
 * - Increment actual_spend_today by price
 * 
 * Note: Does NOT check overspend or pause - that's done separately via checkOverspend().
 * 
 * @param scopeState - Scope state to update (modified in-place)
 * @param pricePerImpression - Price to charge for this impression
 */
export function billImpression(
  scopeState: ScopeState,
  pricePerImpression: number
): void {
  // Clamp price to remaining budget (never go negative)
  const actualPrice = Math.min(pricePerImpression, scopeState.remaining_budget_today);
  
  // Update budget and spend
  scopeState.remaining_budget_today = Math.max(0, scopeState.remaining_budget_today - actualPrice);
  scopeState.actual_spend_today += actualPrice;
  
  // Ensure budget doesn't go below 0 (safety check for floating-point errors)
  if (scopeState.remaining_budget_today < 0) {
    scopeState.remaining_budget_today = 0;
  }
}

/**
 * Check for overspend and trigger pause if needed.
 * 
 * Overspend detection (from FR8):
 * - Calculate expected_spend_by_now = daily_budget * time_progress
 * - If actual_spend > expected_spend * (1 + hard_overspend_tolerance):
 *   - Set paused_until = now + cooldown_minutes
 * 
 * Hard stop:
 * - If remaining_budget_today <= epsilon, scope is exhausted (no further billing)
 * 
 * @param scopeState - Scope state to check and potentially update (modified in-place)
 * @param dailyBudget - Daily budget for this scope
 * @param timeProgress - Time progress as fraction [0.0, 1.0]
 * @param hardOverspendTolerance - Hard overspend tolerance (e.g., 0.2 for 20%)
 * @param now - Current timestamp
 * @param cooldownMinutes - Cooldown period in minutes (pause duration)
 */
export function checkOverspend(
  scopeState: ScopeState,
  dailyBudget: number,
  timeProgress: number,
  hardOverspendTolerance: number,
  now: Date,
  cooldownMinutes: number
): void {
  // Hard stop: if budget exhausted, no further action needed
  if (isScopeExhausted(scopeState)) {
    return; // Already exhausted, no need to pause
  }
  
  // Calculate expected spend by now
  const expectedSpendByNow = dailyBudget * timeProgress;
  const maxAllowedSpend = expectedSpendByNow * (1 + hardOverspendTolerance);
  
  // Check if overspent beyond hard tolerance
  if (scopeState.actual_spend_today > maxAllowedSpend) {
    // Set pause: resume after cooldown period
    const cooldownMs = cooldownMinutes * 60 * 1000;
    scopeState.paused_until = new Date(now.getTime() + cooldownMs);
  }
}

/**
 * Update scope state after billing an impression.
 * 
 * This is a convenience function that combines billImpression() and checkOverspend().
 * 
 * Process:
 * 1. Bill the impression (update budget and spend)
 * 2. Check for overspend and pause if needed
 * 3. Scope becomes exhausted if remaining_budget_today <= epsilon
 * 
 * @param scopeState - Scope state to update (modified in-place)
 * @param pricePerImpression - Price to charge for this impression
 * @param now - Current timestamp
 * @param dailyBudget - Daily budget for this scope
 * @param timeProgress - Time progress as fraction [0.0, 1.0]
 * @param hardOverspendTolerance - Hard overspend tolerance (e.g., 0.2 for 20%)
 * @param cooldownMinutes - Cooldown period in minutes
 */
export function updateScopeStateAfterBilling(
  scopeState: ScopeState,
  pricePerImpression: number,
  now: Date,
  dailyBudget: number,
  timeProgress: number,
  hardOverspendTolerance: number,
  cooldownMinutes: number
): void {
  // Step 1: Bill the impression
  billImpression(scopeState, pricePerImpression);
  
  // Step 2: Check for overspend and pause if needed
  checkOverspend(
    scopeState,
    dailyBudget,
    timeProgress,
    hardOverspendTolerance,
    now,
    cooldownMinutes
  );
  
  // Step 3: Exhaustion is implicit (remaining_budget_today <= epsilon)
  // This is checked in isScopeEligible() in auction module
}

/**
 * Initialize scope state for a new day.
 * 
 * @param dailyBudget - Daily budget amount
 * @returns Initialized scope state
 */
export function initializeScopeState(dailyBudget: number): ScopeState {
  return {
    remaining_budget_today: dailyBudget,
    actual_spend_today: 0,
    paused_until: null,
  };
}

