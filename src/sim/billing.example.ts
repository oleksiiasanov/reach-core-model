/**
 * Example demonstrating billing, pacing, and pause logic.
 * This file is for documentation/illustration purposes only.
 */

import { ScopeState, Campaign } from "../model/types";
import {
  initializeScopeState,
  updateScopeStateAfterBilling,
  isScopeExhausted,
  BUDGET_EPSILON,
} from "./billing";
import { calculateTimeProgress } from "./auction";

/**
 * Example: Single scope with daily_budget=10 over 1 hour of simulated time.
 * 
 * Scenario:
 * - Daily budget: $10.00
 * - Simulation: 1 hour (3600 seconds) out of 24-hour day
 * - Time progress: 1/24 = 0.04167 (4.17% of day)
 * - Price per impression: $0.50
 * - Hard overspend tolerance: 0.2 (20%)
 * - Cooldown: 60 minutes
 * 
 * Timeline:
 * - T=0: Start with $10 budget
 * - T=0-15min: Normal billing, no overspend
 * - T=15min: Overspend detected, pause triggered
 * - T=75min: Resume after cooldown
 * - Continue until exhaustion
 */

function createExample(): void {
  const dayStart = new Date("2026-01-01T00:00:00Z");
  const dayEnd = new Date("2026-01-01T23:59:59Z");
  const oneHourLater = new Date("2026-01-01T01:00:00Z");

  const dailyBudget = 10.0;
  const pricePerImpression = 0.5;
  const hardOverspendTolerance = 0.2; // 20%
  const cooldownMinutes = 60;

  // Initialize scope state
  let state = initializeScopeState(dailyBudget);

  console.log("=== Billing Example: Scope with $10 Daily Budget ===\n");

  // Simulate 1 hour of activity (12 time buckets of 5 minutes each)
  const timeBuckets = 12; // 12 * 5min = 60 minutes
  const impressionsPerBucket = 1; // 1 impression per 5-minute bucket

  for (let bucket = 0; bucket < timeBuckets; bucket++) {
    const currentTime = new Date(dayStart.getTime() + bucket * 5 * 60 * 1000);
    const timeProgress = calculateTimeProgress(currentTime, dayStart, dayEnd);

    const expectedSpend = dailyBudget * timeProgress;
    const maxAllowedSpend = expectedSpend * (1 + hardOverspendTolerance);

    console.log(`\n--- Time Bucket ${bucket + 1} (${currentTime.toISOString().substring(11, 16)}) ---`);
    console.log(`Time Progress: ${(timeProgress * 100).toFixed(2)}%`);
    console.log(`Expected Spend: $${expectedSpend.toFixed(2)}`);
    console.log(`Max Allowed Spend: $${maxAllowedSpend.toFixed(2)}`);
    console.log(`Before: Remaining=$${state.remaining_budget_today.toFixed(2)}, ` +
                `Spent=$${state.actual_spend_today.toFixed(2)}, ` +
                `Paused=${state.paused_until ? state.paused_until.toISOString().substring(11, 16) : "No"}`);

    // Check if scope is exhausted
    if (isScopeExhausted(state)) {
      console.log(">>> SCOPE EXHAUSTED - No more billing");
      break;
    }

    // Check if paused
    if (state.paused_until && currentTime < state.paused_until) {
      console.log(`>>> PAUSED - Resume at ${state.paused_until.toISOString().substring(11, 16)}`);
      continue; // Skip billing while paused
    } else if (state.paused_until && currentTime >= state.paused_until) {
      console.log(">>> RESUMED - Pause period ended");
      state.paused_until = null; // Clear pause
    }

    // Bill the impression
    updateScopeStateAfterBilling(
      state,
      pricePerImpression,
      currentTime,
      dailyBudget,
      timeProgress,
      hardOverspendTolerance,
      cooldownMinutes
    );

    console.log(`After:  Remaining=$${state.remaining_budget_today.toFixed(2)}, ` +
                `Spent=$${state.actual_spend_today.toFixed(2)}, ` +
                `Paused=${state.paused_until ? state.paused_until.toISOString().substring(11, 16) : "No"}`);

    // Check if overspend triggered pause
    if (state.paused_until) {
      console.log(`>>> OVERSPEND DETECTED - Paused until ${state.paused_until.toISOString().substring(11, 16)}`);
      console.log(`    (Spent $${state.actual_spend_today.toFixed(2)} > $${maxAllowedSpend.toFixed(2)})`);
    }

    // Check if exhausted
    if (isScopeExhausted(state)) {
      console.log(">>> SCOPE EXHAUSTED - Budget depleted");
    }
  }

  console.log("\n\n=== Final State ===");
  console.log(`Remaining Budget: $${state.remaining_budget_today.toFixed(4)}`);
  console.log(`Actual Spend: $${state.actual_spend_today.toFixed(4)}`);
  console.log(`Exhausted: ${isScopeExhausted(state)}`);
  console.log(`Paused: ${state.paused_until ? state.paused_until.toISOString() : "No"}`);
}

/**
 * Detailed walkthrough for one specific scenario.
 */
function detailedWalkthrough(): void {
  const dayStart = new Date("2026-01-01T00:00:00Z");
  const dayEnd = new Date("2026-01-01T23:59:59Z");
  const dailyBudget = 10.0;
  const pricePerImpression = 0.5;
  const hardOverspendTolerance = 0.2;
  const cooldownMinutes = 60;

  console.log("\n\n=== DETAILED WALKTHROUGH ===\n");

  let state = initializeScopeState(dailyBudget);

  // Time 0: Start
  let currentTime = new Date(dayStart);
  let timeProgress = calculateTimeProgress(currentTime, dayStart, dayEnd);
  console.log(`T=0: Start`);
  console.log(`  Budget: $${state.remaining_budget_today.toFixed(2)}`);
  console.log(`  Spent: $${state.actual_spend_today.toFixed(2)}`);
  console.log(`  Time Progress: ${(timeProgress * 100).toFixed(4)}%`);
  console.log(`  Expected Spend: $${(dailyBudget * timeProgress).toFixed(4)}`);
  console.log(`  Max Allowed: $${(dailyBudget * timeProgress * (1 + hardOverspendTolerance)).toFixed(4)}`);

  // Time 15 minutes: Bill 3 impressions (should be OK)
  console.log(`\nT=15min: Bill 3 impressions at $${pricePerImpression} each`);
  currentTime = new Date(dayStart.getTime() + 15 * 60 * 1000);
  timeProgress = calculateTimeProgress(currentTime, dayStart, dayEnd);
  const expectedAt15min = dailyBudget * timeProgress;
  const maxAllowedAt15min = expectedAt15min * (1 + hardOverspendTolerance);

  for (let i = 0; i < 3; i++) {
    updateScopeStateAfterBilling(
      state,
      pricePerImpression,
      currentTime,
      dailyBudget,
      timeProgress,
      hardOverspendTolerance,
      cooldownMinutes
    );
  }

  console.log(`  Budget: $${state.remaining_budget_today.toFixed(2)}`);
  console.log(`  Spent: $${state.actual_spend_today.toFixed(2)}`);
  console.log(`  Expected: $${expectedAt15min.toFixed(4)}`);
  console.log(`  Max Allowed: $${maxAllowedAt15min.toFixed(4)}`);
  console.log(`  Overspend?: ${state.actual_spend_today > maxAllowedAt15min ? "YES - PAUSED" : "No"}`);
  if (state.paused_until) {
    console.log(`  Paused Until: ${state.paused_until.toISOString().substring(11, 16)}`);
  }

  // Continue to show exhaustion
  console.log(`\nT=Continue: Bill until exhaustion`);
  currentTime = new Date(dayStart.getTime() + 30 * 60 * 1000);
  timeProgress = calculateTimeProgress(currentTime, dayStart, dayEnd);

  while (!isScopeExhausted(state) && state.remaining_budget_today > BUDGET_EPSILON) {
    // Skip if paused
    if (state.paused_until && currentTime < state.paused_until) {
      currentTime = new Date(state.paused_until.getTime() + 1000); // Resume
      state.paused_until = null;
      console.log(`  Resumed at ${currentTime.toISOString().substring(11, 16)}`);
    }

    const beforeSpend = state.actual_spend_today;
    updateScopeStateAfterBilling(
      state,
      pricePerImpression,
      currentTime,
      dailyBudget,
      timeProgress,
      hardOverspendTolerance,
      cooldownMinutes
    );

    if (state.actual_spend_today !== beforeSpend + pricePerImpression) {
      console.log(`  Billed: $${pricePerImpression} (clamped), ` +
                  `Spent: $${state.actual_spend_today.toFixed(4)}, ` +
                  `Remaining: $${state.remaining_budget_today.toFixed(4)}`);
      break; // Exhausted
    }
  }

  console.log(`\nFinal: Exhausted=${isScopeExhausted(state)}, ` +
              `Remaining=$${state.remaining_budget_today.toFixed(4)}, ` +
              `Spent=$${state.actual_spend_today.toFixed(4)}`);
}

// Uncomment to run: createExample(); detailedWalkthrough();

