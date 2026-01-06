#!/usr/bin/env node
/**
 * Demo script: Run simulation with synthetic data.
 * 
 * This is a minimal demonstration that:
 * 1. Generates synthetic data
 * 2. Runs a simplified simulation
 * 3. Produces all three report CSVs
 */

import * as path from "path";
import { generateAllSyntheticData, SyntheticDataConfig } from "./data/synthetic";
import { writeReports } from "./reporting/reports";
import {
  initializeScopeState,
  isScopeExhausted,
  BUDGET_EPSILON,
} from "./sim/billing";
import { calculateTimeProgress } from "./sim/auction";
import { ScopeMetrics, SellerMetrics, CategoryTimeseriesMetrics, SimulationResults } from "./reporting/reports";
import { ScopeWithState } from "./model/types";

/**
 * Minimal demo simulation using synthetic data.
 * 
 * This is a simplified simulation that demonstrates the reporting system.
 * For a full implementation, this would be part of the main simulator.
 */
function runDemoSimulation(config: SyntheticDataConfig): SimulationResults {
  console.log("Generating synthetic data...");
  const data = generateAllSyntheticData(config);

  console.log(`  Generated ${data.ads.length} ads, ${data.campaigns.length} campaigns, ${data.traffic.length} traffic rows`);

  // Initialize scope states
  const scopeStates = new Map<string, ScopeWithState>();
  for (const campaign of data.campaigns) {
    const state = initializeScopeState(campaign.daily_budget);
    scopeStates.set(`${campaign.campaign_id}:${campaign.scope_id}`, {
      campaign,
      state,
    });
  }

  // Track metrics
  const sellerMetrics = new Map<string, SellerMetrics>();
  const scopeMetrics = new Map<string, ScopeMetrics>();
  const categoryTimeseries: CategoryTimeseriesMetrics[] = [];

  // Initialize seller metrics
  for (const sellerId of config.sellers) {
    const sellerCampaigns = data.campaigns.filter((c) => c.seller_id === sellerId);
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
  for (const campaign of data.campaigns) {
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
  for (const ad of data.ads) {
    const metrics = sellerMetrics.get(ad.seller_id);
    if (metrics) {
      metrics.total_ads++;
    }
  }

  console.log("Running simulation...");

  // Simplified simulation: process traffic buckets
  const dayStart = new Date(config.date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(config.date);
  dayEnd.setHours(23, 59, 59, 999);

  // Group traffic by time bucket and category
  const trafficByBucket = new Map<string, typeof data.traffic>();
  for (const row of data.traffic) {
    const key = `${row.ts.toISOString()}:${row.category_id}`;
    if (!trafficByBucket.has(key)) {
      trafficByBucket.set(key, []);
    }
    trafficByBucket.get(key)!.push(row);
  }

  // Process each time bucket (simplified - just track some metrics)
  let bucketCount = 0;
  for (const [key, trafficRows] of trafficByBucket.entries()) {
    if (bucketCount >= (config.simulationHours || 24) * 12) break; // Limit for demo

    const firstRow = trafficRows[0]!;
    const timeProgress = calculateTimeProgress(firstRow.ts, dayStart, dayEnd);

    // Simplified: just generate some sample metrics
    // In full implementation, this would run feed assembly, auction, billing, contacts
    const categoryId = firstRow.category_id;
    const feedRequests = trafficRows.reduce((sum, r) => sum + r.feed_requests, 0);
    const slotsPerRequest = 40;
    const impressionsTotal = feedRequests * slotsPerRequest;
    const impressionsPaid = Math.floor(impressionsTotal * 0.2); // 20% sponsored
    const impressionsOrganic = impressionsTotal - impressionsPaid;

    // Update category timeseries
    categoryTimeseries.push({
      ts: firstRow.ts,
      category_id: categoryId,
      feed_requests: feedRequests,
      impressions_total: impressionsTotal,
      impressions_paid: impressionsPaid,
      avg_active_scopes: 5.0, // Simplified
      avg_price: 0.05, // Simplified
      contacts_total: Math.floor(impressionsTotal * 0.05), // Simplified: 5% contact rate
    });

    // Update seller metrics (simplified - distribute impressions)
    for (const sellerId of config.sellers) {
      const metrics = sellerMetrics.get(sellerId);
      if (metrics) {
        metrics.impressions_total += Math.floor(impressionsTotal / config.sellers.length);
        metrics.impressions_paid += Math.floor(impressionsPaid / config.sellers.length);
        metrics.impressions_organic += Math.floor(impressionsOrganic / config.sellers.length);
        metrics.contacts_total += Math.floor(impressionsTotal * 0.05 / config.sellers.length);
        metrics.contacts_paid += Math.floor(impressionsPaid * 0.05 / config.sellers.length);
        metrics.contacts_organic += Math.floor(impressionsOrganic * 0.05 / config.sellers.length);
      }
    }

    // Update scope metrics (simplified)
    for (const campaign of data.campaigns) {
      if (campaign.category_id === categoryId) {
        const scopeKey = `${campaign.campaign_id}:${campaign.scope_id}`;
        const metrics = scopeMetrics.get(scopeKey);
        const scopeState = scopeStates.get(scopeKey);

        if (metrics && scopeState) {
          // Simplified billing simulation
          const pricePerImpression = 0.05;
          const impressions = Math.floor(impressionsPaid / data.campaigns.length);
          const spend = impressions * pricePerImpression;

          if (!isScopeExhausted(scopeState.state)) {
            scopeState.state.actual_spend_today += spend;
            scopeState.state.remaining_budget_today = Math.max(
              0,
              scopeState.state.remaining_budget_today - spend
            );

            metrics.actual_spend += spend;
            metrics.impressions_paid += impressions;
            metrics.contacts_paid += Math.floor(impressions * 0.05);
            metrics.avg_price =
              metrics.impressions_paid > 0
                ? metrics.actual_spend / metrics.impressions_paid
                : 0;

            if (scopeState.state.remaining_budget_today <= BUDGET_EPSILON) {
              metrics.exhausted = true;
            }
          }
        }
      }
    }

    bucketCount++;
    if (bucketCount % 10 === 0) {
      process.stdout.write(".");
    }
  }

  // Update seller aggregated metrics
  for (const [sellerId, metrics] of sellerMetrics.entries()) {
    const sellerScopes = Array.from(scopeMetrics.values()).filter(
      (s) => s.seller_id === sellerId
    );
    metrics.actual_spend = sellerScopes.reduce((sum, s) => sum + s.actual_spend, 0);

    // Check if all scopes exhausted
    const allExhausted = sellerScopes.every((s) => s.exhausted);
    if (allExhausted) {
      metrics.time_to_exhaust = dayEnd; // Simplified
    }
  }

  console.log("\nSimulation complete!");

  return {
    date: config.date,
    sellers: sellerMetrics,
    scopes: scopeMetrics,
    categoryTimeseries,
    ads: data.ads,
  };
}

/**
 * Main demo function.
 */
function main() {
  const args = process.argv.slice(2);
  const outputDir = args[0] || "./out";
  const seed = parseInt(args[1]) || 42;

  console.log("=== Synthetic Data Demo ===\n");
  console.log(`Output directory: ${outputDir}`);
  console.log(`Seed: ${seed}\n`);

  const date = new Date("2026-01-01");
  const config: SyntheticDataConfig = {
    date,
    categories: ["electronics", "fashion"],
    sellers: ["seller_A", "seller_B", "seller_C"],
    adsPerSeller: 5,
    timeBucketMinutes: 5,
    simulationHours: 2, // Quick demo: 2 hours
    seed,
  };

  const startTime = Date.now();
  const results = runDemoSimulation(config);
  const duration = Date.now() - startTime;

  console.log(`\nGenerating reports...`);
  writeReports(results, outputDir);

  console.log(`\n✅ Demo complete in ${(duration / 1000).toFixed(2)}s`);
  console.log(`\nReports written to: ${path.resolve(outputDir)}`);
  console.log("  - seller_daily_report.csv");
  console.log("  - scope_daily_report.csv");
  console.log("  - category_timeseries_report.csv");
}

if (require.main === module) {
  main();
}

