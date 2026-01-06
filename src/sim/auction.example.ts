/**
 * Example demonstrating auction ranking with 3 scopes.
 * This file is for documentation/illustration purposes only.
 */

import { ScopeWithState, Campaign, ScopeState } from "../model/types";
import {
  calculateTimeProgress,
  isScopeEligible,
  rankScopesForBatch,
  selectWinningScope,
} from "./auction";

/**
 * Example: Auction ranking with 3 scopes
 * 
 * Scenario:
 * - Time progress: 0.5 (50% of day elapsed = 12:00 PM)
 * - Config: minBid = 0.01, bidStep = 0.01, pacingTolerance = 0.1
 */

function createExample(): void {
  // Setup: Day runs from 00:00:00 to 23:59:59
  const dayStart = new Date("2026-01-01T00:00:00Z");
  const dayEnd = new Date("2026-01-01T23:59:59Z");
  const now = new Date("2026-01-01T12:00:00Z"); // 12:00 PM (50% through day)
  
  const timeProgress = calculateTimeProgress(now, dayStart, dayEnd);
  console.log(`Time Progress: ${timeProgress.toFixed(2)} (50% of day)`);
  
  // Config
  const minBid = 0.01;
  const bidStep = 0.01;
  const pacingTolerance = 0.1;
  
  // Scope 1: High budget, low spend (good pacing, high pressure)
  const campaign1: Campaign = {
    campaign_id: "campaign_1",
    scope_type: "ad",
    scope_id: "ad_123",
    seller_id: "seller_A",
    category_id: "electronics",
    daily_budget: 100.0,
    start_time: dayStart,
    end_time: dayEnd,
  };
  
  const state1: ScopeState = {
    remaining_budget_today: 80.0, // 80 left out of 100
    actual_spend_today: 20.0, // Spent 20 so far
    paused_until: null,
  };
  
  // Scope 2: Medium budget, medium spend (good pacing, medium pressure)
  const campaign2: Campaign = {
    campaign_id: "campaign_2",
    scope_type: "profile",
    scope_id: "seller_B",
    seller_id: "seller_B",
    category_id: "electronics",
    daily_budget: 50.0,
    start_time: dayStart,
    end_time: dayEnd,
  };
  
  const state2: ScopeState = {
    remaining_budget_today: 30.0, // 30 left out of 50
    actual_spend_today: 20.0, // Spent 20 so far
    paused_until: null,
  };
  
  // Scope 3: Low budget, high spend (overspent, will be filtered out)
  const campaign3: Campaign = {
    campaign_id: "campaign_3",
    scope_type: "ad",
    scope_id: "ad_456",
    seller_id: "seller_C",
    category_id: "electronics",
    daily_budget: 20.0,
    start_time: dayStart,
    end_time: dayEnd,
  };
  
  const state3: ScopeState = {
    remaining_budget_today: 5.0, // Only 5 left
    actual_spend_today: 15.0, // Spent 15 so far
    paused_until: null,
  };
  
  const scopes: ScopeWithState[] = [
    { campaign: campaign1, state: state1 },
    { campaign: campaign2, state: state2 },
    { campaign: campaign3, state: state3 },
  ];
  
  // Filter eligible scopes
  const eligibleScopes = scopes.filter((scope) =>
    isScopeEligible(
      scope.state,
      scope.campaign.daily_budget,
      timeProgress,
      pacingTolerance,
      now
    )
  );
  
  console.log(`\nEligible scopes: ${eligibleScopes.length}`);
  
  // Rank scopes and calculate bids
  const ranked = rankScopesForBatch(
    eligibleScopes,
    timeProgress,
    minBid,
    bidStep
  );
  
  console.log("\nRanked Scopes (by pressure):");
  ranked.forEach((item, index) => {
    const pressure =
      item.scope.state.remaining_budget_today / (1.0 - timeProgress);
    console.log(
      `  Rank ${item.rankIndex}: Campaign ${item.scope.campaign.campaign_id} ` +
        `(Pressure: ${pressure.toFixed(2)}, Bid: $${item.effectiveBid.toFixed(2)})`
    );
  });
  
  // Select winner
  const winner = selectWinningScope(
    eligibleScopes,
    timeProgress,
    minBid,
    bidStep
  );
  
  if (winner) {
    console.log(
      `\nWinner: Campaign ${winner.scope.campaign.campaign_id} with bid $${winner.effectiveBid.toFixed(2)}`
    );
  }
}

// Uncomment to run: createExample();

