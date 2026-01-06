/**
 * Example demonstrating feed page assembly with seller caps.
 * This file is for documentation/illustration purposes only.
 */

import { Ad, ScopeWithState, Campaign, ScopeState } from "../model/types";
import { assembleFeedPage, FeedConfig, AdImpressionsTracker } from "./feed";
import { calculateTimeProgress } from "./auction";

/**
 * Example: Assemble a 10-slot page with 3 sellers demonstrating seller cap effect.
 * 
 * Scenario:
 * - 10 slots per page
 * - sponsored_share = 0.2 → 2 sponsored slots, 8 organic slots
 * - 3 sellers (A, B, C) with multiple ads each
 * - seller_cap_per_page = 1 (when competition >= threshold)
 * - seller_cap_paid_excess = 1
 * - competition_threshold = 50 (not met with 3 sellers, so NO CAP)
 * 
 * Then demonstrate WITH CAP (competition_threshold = 3):
 * - Cap limits each seller to 1 ad per page (except paid can have 2)
 */

function createExample(): void {
  const dayStart = new Date("2026-01-01T00:00:00Z");
  const dayEnd = new Date("2026-01-01T23:59:59Z");
  const now = new Date("2026-01-01T12:00:00Z");
  const timeProgress = calculateTimeProgress(now, dayStart, dayEnd);

  // Seller A has 5 ads
  const sellerA_ads: Ad[] = [
    { ad_id: "ad_a1", seller_id: "seller_A", category_id: "electronics", quality_score: 0.9 },
    { ad_id: "ad_a2", seller_id: "seller_A", category_id: "electronics", quality_score: 0.8 },
    { ad_id: "ad_a3", seller_id: "seller_A", category_id: "electronics", quality_score: 0.7 },
    { ad_id: "ad_a4", seller_id: "seller_A", category_id: "electronics", quality_score: 0.6 },
    { ad_id: "ad_a5", seller_id: "seller_A", category_id: "electronics", quality_score: 0.5 },
  ];

  // Seller B has 4 ads
  const sellerB_ads: Ad[] = [
    { ad_id: "ad_b1", seller_id: "seller_B", category_id: "electronics", quality_score: 0.85 },
    { ad_id: "ad_b2", seller_id: "seller_B", category_id: "electronics", quality_score: 0.75 },
    { ad_id: "ad_b3", seller_id: "seller_B", category_id: "electronics", quality_score: 0.65 },
    { ad_id: "ad_b4", seller_id: "seller_B", category_id: "electronics", quality_score: 0.55 },
  ];

  // Seller C has 3 ads
  const sellerC_ads: Ad[] = [
    { ad_id: "ad_c1", seller_id: "seller_C", category_id: "electronics", quality_score: 0.95 },
    { ad_id: "ad_c2", seller_id: "seller_C", category_id: "electronics", quality_score: 0.88 },
    { ad_id: "ad_c3", seller_id: "seller_C", category_id: "electronics", quality_score: 0.82 },
  ];

  const allAds = [...sellerA_ads, ...sellerB_ads, ...sellerC_ads];

  // Create a Reach Profile campaign for Seller A
  const campaignA: Campaign = {
    campaign_id: "campaign_A",
    scope_type: "profile",
    scope_id: "seller_A",
    seller_id: "seller_A",
    category_id: "electronics",
    daily_budget: 100.0,
    start_time: dayStart,
    end_time: dayEnd,
  };

  const stateA: ScopeState = {
    remaining_budget_today: 80.0,
    actual_spend_today: 20.0,
    paused_until: null,
  };

  const scopeA: ScopeWithState = {
    campaign: campaignA,
    state: stateA,
  };

  const eligibleScopes = [scopeA];

  // Map scope_id to eligible ads
  const adsByScopeId = new Map<string, Ad[]>();
  adsByScopeId.set("seller_A", sellerA_ads);

  // Config: NO CAP (competition threshold = 50, but only 3 sellers)
  const configNoCap: FeedConfig = {
    minBid: 0.01,
    bidStep: 0.01,
    sellerCapCompetitionThreshold: 50, // 3 sellers < 50, so NO CAP
    sellerCapPerPage: 1,
    sellerCapPaidExcess: 1,
  };

  const impressionsTrackerNoCap = new Map<string, Map<string, number>>();

  const pageNoCap = assembleFeedPage(
    allAds,
    eligibleScopes,
    adsByScopeId,
    10, // slotsPerRequest
    0.2, // sponsoredShare (2 sponsored, 8 organic)
    timeProgress,
    configNoCap,
    impressionsTrackerNoCap
  );

  console.log("=== WITHOUT CAP (competition_threshold=50, 3 sellers) ===");
  console.log(`Total slots: ${pageNoCap.totalSlots}`);
  console.log(`Sponsored slots: ${pageNoCap.sponsoredSlots}`);
  console.log(`Organic slots: ${pageNoCap.organicSlots}`);
  console.log("\nPage slots (position 0-9):");
  pageNoCap.slots.forEach((slot) => {
    console.log(
      `  Pos ${slot.positionIndex}: ${slot.ad.ad_id} (seller: ${slot.ad.seller_id}, ` +
        `quality: ${slot.ad.quality_score.toFixed(2)}, paid: ${slot.isPaid})`
    );
  });

  // Count ads per seller
  const sellerCountsNoCap = new Map<string, number>();
  pageNoCap.slots.forEach((slot) => {
    const count = sellerCountsNoCap.get(slot.ad.seller_id) || 0;
    sellerCountsNoCap.set(slot.ad.seller_id, count + 1);
  });
  console.log("\nAds per seller (NO CAP):");
  sellerCountsNoCap.forEach((count, sellerId) => {
    console.log(`  ${sellerId}: ${count} ads`);
  });

  // NOW WITH CAP (competition_threshold = 3, so cap applies)
  const configWithCap: FeedConfig = {
    minBid: 0.01,
    bidStep: 0.01,
    sellerCapCompetitionThreshold: 3, // 3 sellers >= 3, so CAP APPLIES
    sellerCapPerPage: 1, // Max 1 ad per seller (organic)
    sellerCapPaidExcess: 1, // Paid can have 2 (1 + 1)
  };

  const impressionsTrackerWithCap = new Map<string, Map<string, number>>();

  const pageWithCap = assembleFeedPage(
    allAds,
    eligibleScopes,
    adsByScopeId,
    10, // slotsPerRequest
    0.2, // sponsoredShare (2 sponsored, 8 organic)
    timeProgress,
    configWithCap,
    impressionsTrackerWithCap
  );

  console.log("\n\n=== WITH CAP (competition_threshold=3, seller_cap_per_page=1) ===");
  console.log(`Total slots: ${pageWithCap.totalSlots}`);
  console.log(`Sponsored slots: ${pageWithCap.sponsoredSlots}`);
  console.log(`Organic slots: ${pageWithCap.organicSlots}`);
  console.log("\nPage slots (position 0-9):");
  pageWithCap.slots.forEach((slot) => {
    console.log(
      `  Pos ${slot.positionIndex}: ${slot.ad.ad_id} (seller: ${slot.ad.seller_id}, ` +
        `quality: ${slot.ad.quality_score.toFixed(2)}, paid: ${slot.isPaid})`
    );
  });

  // Count ads per seller
  const sellerCountsWithCap = new Map<string, number>();
  pageWithCap.slots.forEach((slot) => {
    const count = sellerCountsWithCap.get(slot.ad.seller_id) || 0;
    sellerCountsWithCap.set(slot.ad.seller_id, count + 1);
  });
  console.log("\nAds per seller (WITH CAP):");
  sellerCountsWithCap.forEach((count, sellerId) => {
    console.log(`  ${sellerId}: ${count} ads (cap allows: organic=1, paid can exceed to 2)`);
  });
}

// Uncomment to run: createExample();

