/**
 * Simulation engine: orchestrates auction, feed assembly, billing, and contacts.
 * 
 * This module integrates all simulation components into a complete simulation loop.
 */

import {
  Ad,
  Campaign,
  CategoryParams,
  ScopeWithState,
  TrafficRow,
} from "../model/types";
import {
  calculateTimeProgress,
  isScopeEligible,
  rankScopesForBatch,
} from "./auction";
import {
  assembleFeedPage,
  FeedConfig,
  FeedPage,
  AdImpressionsTracker,
} from "./feed";
import {
  initializeScopeState,
  updateScopeStateAfterBilling,
  BUDGET_EPSILON,
} from "./billing";
import {
  simulateContactForImpression,
  ContactResult,
} from "./contacts";
import { SeededRNG } from "../utils/rng";
import {
  SimulationResults,
  SellerMetrics,
  ScopeMetrics,
  CategoryTimeseriesMetrics,
} from "../reporting/reports";

/**
 * Configuration for the simulation engine.
 */
export interface SimulationConfig {
  timeBucketMinutes: number;
  slotsPerRequest: number;
  sponsoredShare: number;
  minBid: number;
  bidStep: number;
  pacingTolerance: number;
  hardOverspendTolerance: number;
  cooldownMinutes: number;
  sellerCapCompetitionThreshold: number;
  sellerCapPerPage: number;
  sellerCapPaidExcess: number;
  seed: number;
}

/**
 * Input data for simulation.
 */
export interface SimulationInputs {
  traffic: TrafficRow[];
  ads: Ad[];
  campaigns: Campaign[];
  categoryParams: CategoryParams[];
  simulationDate: Date;
}

/**
 * Run the complete simulation.
 * 
 * Process:
 * 1. Initialize scope states and metrics
 * 2. Group traffic by time bucket and category
 * 3. For each time bucket:
 *    - Calculate time progress
 *    - Filter eligible scopes
 *    - For each feed request:
 *      - Run auction and rank scopes
 *      - Assemble feed page (paid + organic)
 *      - Bill impressions
 *      - Simulate contacts
 *      - Track metrics
 * 4. Aggregate metrics and return results
 */
export function runSimulation(
  inputs: SimulationInputs,
  config: SimulationConfig
): SimulationResults {
  const { traffic, ads, campaigns, categoryParams, simulationDate } = inputs;

  // Initialize RNG
  const rng = new SeededRNG(config.seed);

  // Initialize scope states
  const scopeStates = new Map<string, ScopeWithState>();
  for (const campaign of campaigns) {
    const state = initializeScopeState(campaign.daily_budget);
    const key = `${campaign.campaign_id}:${campaign.scope_id}`;
    scopeStates.set(key, {
      campaign,
      state,
    });
  }

  // Initialize metrics
  const sellerMetrics = new Map<string, SellerMetrics>();
  const scopeMetrics = new Map<string, ScopeMetrics>();
  const categoryTimeseriesMap = new Map<string, CategoryTimeseriesMetrics>();

  // Initialize seller metrics
  const sellerIds = new Set(campaigns.map((c) => c.seller_id));
  for (const sellerId of sellerIds) {
    const sellerCampaigns = campaigns.filter((c) => c.seller_id === sellerId);
    sellerMetrics.set(sellerId, {
      seller_id: sellerId,
      total_ads: 0, // Will be set from ads
      planned_daily_budget: sellerCampaigns.reduce((sum, c) => sum + c.daily_budget, 0),
      actual_spend: 0,
      time_to_spend_50pct: null,
      time_to_exhaust: null,
      impressions_total: 0,
      impressions_paid: 0,
      impressions_organic: 0,
      contacts_total: 0,
      contacts_paid: 0,
      contacts_organic: 0,
    });
  }

  // Initialize scope metrics
  for (const campaign of campaigns) {
    const key = `${campaign.campaign_id}:${campaign.scope_id}`;
    scopeMetrics.set(key, {
      campaign_id: campaign.campaign_id,
      scope_type: campaign.scope_type,
      scope_id: campaign.scope_id,
      seller_id: campaign.seller_id,
      category_id: campaign.category_id,
      daily_budget: campaign.daily_budget,
      actual_spend: 0,
      exhausted: false,
      pause_minutes_total: 0,
      impressions_paid: 0,
      contacts_paid: 0,
      avg_price: 0,
    });
  }

  // Count total ads per seller
  for (const ad of ads) {
    const metrics = sellerMetrics.get(ad.seller_id);
    if (metrics) {
      metrics.total_ads++;
    }
  }

  // Build maps for efficient lookup
  const adsByCategory = new Map<string, Ad[]>();
  for (const ad of ads) {
    if (!adsByCategory.has(ad.category_id)) {
      adsByCategory.set(ad.category_id, []);
    }
    adsByCategory.get(ad.category_id)!.push(ad);
  }

  const categoryParamsMap = new Map<string, CategoryParams>();
  for (const params of categoryParams) {
    categoryParamsMap.set(params.category_id, params);
  }

  // Group ads by scope_id for Reach Profile rotation
  const adsByScopeId = new Map<string, Ad[]>();
  for (const campaign of campaigns) {
    if (!adsByScopeId.has(campaign.scope_id)) {
      adsByScopeId.set(campaign.scope_id, []);
    }
  }
  for (const ad of ads) {
    // For PPV, scope_id = ad_id (direct match)
    if (adsByScopeId.has(ad.ad_id)) {
      adsByScopeId.get(ad.ad_id)!.push(ad);
    }
    // For Reach Profile, scope_id = seller_id, match by seller_id and category_id
    for (const campaign of campaigns) {
      if (
        campaign.scope_type === "profile" &&
        campaign.scope_id === ad.seller_id &&
        campaign.category_id === ad.category_id
      ) {
        adsByScopeId.get(campaign.scope_id)!.push(ad);
      }
    }
  }

  // Calculate day boundaries
  const dayStart = new Date(simulationDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(simulationDate);
  dayEnd.setHours(23, 59, 59, 999);

  // Group traffic by time bucket and category
  const trafficByBucket = new Map<string, TrafficRow[]>();
  for (const row of traffic) {
    // Filter traffic for the simulation date
    if (row.ts < dayStart || row.ts > dayEnd) {
      continue;
    }
    const key = `${row.ts.toISOString()}:${row.category_id}`;
    if (!trafficByBucket.has(key)) {
      trafficByBucket.set(key, []);
    }
    trafficByBucket.get(key)!.push(row);
  }

  // Feed config
  const feedConfig: FeedConfig = {
    minBid: config.minBid,
    bidStep: config.bidStep,
    sellerCapCompetitionThreshold: config.sellerCapCompetitionThreshold,
    sellerCapPerPage: config.sellerCapPerPage,
    sellerCapPaidExcess: config.sellerCapPaidExcess,
  };

  // Impressions tracker for Reach Profile rotation
  const impressionsTracker: AdImpressionsTracker = new Map();

  // Process each time bucket
  const sortedBuckets = Array.from(trafficByBucket.entries()).sort((a, b) => {
    const timeA = a[1][0]!.ts.getTime();
    const timeB = b[1][0]!.ts.getTime();
    return timeA - timeB;
  });

  for (const [bucketKey, trafficRows] of sortedBuckets) {
    const firstRow = trafficRows[0]!;
    const categoryId = firstRow.category_id;
    const bucketTime = firstRow.ts;
    const timeProgress = calculateTimeProgress(bucketTime, dayStart, dayEnd);

    // Get category params
    const categoryParamsForCat = categoryParamsMap.get(categoryId);
    if (!categoryParamsForCat) {
      continue; // Skip if no params for category
    }

    // Initialize category timeseries for this bucket if not exists
    const timeseriesKey = `${bucketTime.toISOString()}:${categoryId}`;
    if (!categoryTimeseriesMap.has(timeseriesKey)) {
      const feedRequests = trafficRows.reduce((sum, r) => sum + r.feed_requests, 0);
      categoryTimeseriesMap.set(timeseriesKey, {
        ts: bucketTime,
        category_id: categoryId,
        feed_requests: feedRequests,
        impressions_total: 0,
        impressions_paid: 0,
        avg_active_scopes: 0,
        avg_price: 0,
        contacts_total: 0,
      });
    }
    const categoryMetrics = categoryTimeseriesMap.get(timeseriesKey)!;

    // Get eligible ads for this category
    const eligibleAds = adsByCategory.get(categoryId) || [];

    // Filter eligible scopes for this category
    const eligibleScopes: ScopeWithState[] = [];
    let totalActiveScopes = 0;
    for (const [key, scopeWithState] of scopeStates.entries()) {
      const { campaign, state } = scopeWithState;
      if (campaign.category_id !== categoryId) {
        continue;
      }

      // Check if campaign is active (within start/end time)
      if (bucketTime < campaign.start_time || bucketTime > campaign.end_time) {
        continue;
      }

      totalActiveScopes++;

      if (
        isScopeEligible(
          state,
          campaign.daily_budget,
          timeProgress,
          config.pacingTolerance,
          bucketTime
        )
      ) {
        eligibleScopes.push(scopeWithState);
      }
    }

    // Process each feed request in this bucket
    for (const trafficRow of trafficRows) {
      const slotsPerRequest = trafficRow.slots_per_request || config.slotsPerRequest;

      // Rank scopes for this batch
      const rankedScopes = rankScopesForBatch(
        eligibleScopes,
        timeProgress,
        config.minBid,
        config.bidStep
      );

      // Assemble feed page
      const page = assembleFeedPage(
        eligibleAds,
        rankedScopes,
        adsByScopeId,
        slotsPerRequest,
        config.sponsoredShare,
        timeProgress,
        feedConfig,
        impressionsTracker
      );

      // Track active scopes for this request
      categoryMetrics.avg_active_scopes =
        (categoryMetrics.avg_active_scopes * (categoryMetrics.feed_requests - 1) +
          eligibleScopes.length) /
        categoryMetrics.feed_requests;

      // Process each slot in the page
      let totalPrice = 0;
      let paidImpressionsCount = 0;

      for (let i = 0; i < page.slots.length; i++) {
        const slot = page.slots[i]!;
        const positionIndex = i;

        // Update impression counts
        if (slot.isPaid) {
          categoryMetrics.impressions_paid++;
          paidImpressionsCount++;

          // Bill the impression
          if (slot.scope && slot.effectiveBid !== undefined) {
            const scopeKey = `${slot.scope.campaign.campaign_id}:${slot.scope.campaign.scope_id}`;
            const scopeState = slot.scope.state;
            const campaign = slot.scope.campaign;

            updateScopeStateAfterBilling(
              scopeState,
              slot.effectiveBid,
              bucketTime,
              campaign.daily_budget,
              timeProgress,
              config.hardOverspendTolerance,
              config.cooldownMinutes
            );

            // Update scope metrics
            const scopeMetric = scopeMetrics.get(scopeKey);
            if (scopeMetric) {
              scopeMetric.impressions_paid++;
              scopeMetric.actual_spend += slot.effectiveBid;
              scopeMetric.avg_price =
                scopeMetric.impressions_paid > 0
                  ? scopeMetric.actual_spend / scopeMetric.impressions_paid
                  : 0;

              // Track pause time
              if (scopeState.paused_until) {
                const pauseStart = bucketTime.getTime();
                const pauseEnd = scopeState.paused_until.getTime();
                const pauseMinutes = Math.max(0, (pauseEnd - pauseStart) / (1000 * 60));
                scopeMetric.pause_minutes_total += pauseMinutes;
              }

              // Check exhaustion
              if (scopeState.remaining_budget_today <= BUDGET_EPSILON) {
                scopeMetric.exhausted = true;
              }
            }

            totalPrice += slot.effectiveBid;
          }
        } else {
          categoryMetrics.impressions_total++;
        }

        // Simulate contact
        const contactResult = simulateContactForImpression(
          categoryParamsForCat.base_contact_rate,
          slot.ad.quality_score,
          positionIndex,
          categoryParamsForCat,
          rng
        );

        if (contactResult.contacted) {
          categoryMetrics.contacts_total++;

          // Update scope metrics (if paid)
          if (slot.isPaid && slot.scope) {
            const scopeKey = `${slot.scope.campaign.campaign_id}:${slot.scope.campaign.scope_id}`;
            const scopeMetric = scopeMetrics.get(scopeKey);
            if (scopeMetric) {
              scopeMetric.contacts_paid++;
            }
          }

          // Update seller metrics
          const sellerMetric = sellerMetrics.get(slot.ad.seller_id);
          if (sellerMetric) {
            if (slot.isPaid) {
              sellerMetric.contacts_paid++;
            } else {
              sellerMetric.contacts_organic++;
            }
            sellerMetric.contacts_total++;
          }
        }

        // Update seller impression counts
        const sellerMetric = sellerMetrics.get(slot.ad.seller_id);
        if (sellerMetric) {
          sellerMetric.impressions_total++;
          if (slot.isPaid) {
            sellerMetric.impressions_paid++;
          } else {
            sellerMetric.impressions_organic++;
          }
        }
      }

      // Update category average price
      if (paidImpressionsCount > 0) {
        categoryMetrics.avg_price =
          (categoryMetrics.avg_price * (categoryMetrics.feed_requests - 1) +
            totalPrice / paidImpressionsCount) /
          categoryMetrics.feed_requests;
      }

      categoryMetrics.impressions_total += page.slots.length;
    }
  }

  // Aggregate seller metrics from scope metrics
  for (const [sellerId, sellerMetric] of sellerMetrics.entries()) {
    const sellerScopes = Array.from(scopeMetrics.values()).filter(
      (s) => s.seller_id === sellerId
    );
    sellerMetric.actual_spend = sellerScopes.reduce((sum, s) => sum + s.actual_spend, 0);

    // Check time_to_spend_50pct and time_to_exhaust (simplified: would need per-bucket tracking)
    // For MVP, we'll leave these as null since they require more complex tracking
  }

  // Convert category timeseries map to array
  const categoryTimeseries = Array.from(categoryTimeseriesMap.values()).sort(
    (a, b) => a.ts.getTime() - b.ts.getTime()
  );

  return {
    date: simulationDate,
    sellers: sellerMetrics,
    scopes: scopeMetrics,
    categoryTimeseries,
    ads,
  };
}

