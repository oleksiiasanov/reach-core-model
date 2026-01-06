/**
 * Example demonstrating contact simulation with deterministic outcomes.
 * This file is for documentation/illustration purposes only.
 */

import { SeededRNG } from "../utils/rng";
import { CategoryParams, Ad } from "../model/types";
import {
  calculateContactProbability,
  simulateContactForImpression,
  applyPositionDecay,
} from "./contacts";

/**
 * Example: 5 impressions with seed=42 showing deterministic outcomes.
 * 
 * Scenario:
 * - Base contact rate: 0.1 (10%)
 * - Quality scores: Various (0.5 to 0.9)
 * - Position decay: Exponential with param=0.1
 * - Seed: 42 (deterministic RNG)
 * 
 * Shows how position, quality, and base rate affect contact probability.
 */
function createExample(): void {
  console.log("=== Contact Simulation Example (5 Impressions, seed=42) ===\n");

  // Category parameters: exponential decay
  const categoryParams: CategoryParams = {
    category_id: "electronics",
    base_contact_rate: 0.1, // 10% base rate
    position_decay_mode: "exponential",
    position_decay_param: 0.1, // Decay rate
  };

  // Create seeded RNG
  const rng = new SeededRNG(42);

  // 5 impressions with different quality scores and positions
  const impressions: Array<{ ad: Ad; positionIndex: number }> = [
    { ad: { ad_id: "ad1", seller_id: "seller_A", category_id: "electronics", quality_score: 0.9 }, positionIndex: 0 },
    { ad: { ad_id: "ad2", seller_id: "seller_B", category_id: "electronics", quality_score: 0.7 }, positionIndex: 1 },
    { ad: { ad_id: "ad3", seller_id: "seller_A", category_id: "electronics", quality_score: 0.8 }, positionIndex: 2 },
    { ad: { ad_id: "ad4", seller_id: "seller_C", category_id: "electronics", quality_score: 0.5 }, positionIndex: 3 },
    { ad: { ad_id: "ad5", seller_id: "seller_B", category_id: "electronics", quality_score: 0.6 }, positionIndex: 4 },
  ];

  console.log("Configuration:");
  console.log(`  Base Contact Rate: ${categoryParams.base_contact_rate} (${categoryParams.base_contact_rate * 100}%)`);
  console.log(`  Decay Mode: ${categoryParams.position_decay_mode}`);
  console.log(`  Decay Param: ${categoryParams.position_decay_param}`);
  console.log(`  RNG Seed: 42\n`);

  console.log("Impression Results:\n");

  impressions.forEach((imp, index) => {
    const result = simulateContactForImpression(
      categoryParams.base_contact_rate,
      imp.ad.quality_score,
      imp.positionIndex,
      categoryParams,
      rng
    );

    // Calculate components for display
    const decayMultiplier = applyPositionDecay(
      imp.positionIndex,
      categoryParams.position_decay_mode,
      categoryParams.position_decay_param
    );

    console.log(`Impression ${index + 1}:`);
    console.log(`  Ad ID: ${imp.ad.ad_id}`);
    console.log(`  Seller: ${imp.ad.seller_id}`);
    console.log(`  Quality Score: ${imp.ad.quality_score.toFixed(2)}`);
    console.log(`  Position: ${imp.positionIndex} (0-based)`);
    console.log(`  Position Decay: ${decayMultiplier.toFixed(4)}`);
    console.log(`  Contact Probability: ${result.probability.toFixed(4)} (${(result.probability * 100).toFixed(2)}%)`);
    console.log(`  Contacted: ${result.contacted ? "YES" : "NO"}`);
    console.log();
  });

  console.log("\n=== Formula Breakdown ===");
  console.log("p_contact = base_contact_rate × quality_score × position_decay(position)");
  console.log("\nFor Impression 1 (position 0, quality 0.9):");
  console.log(`  = ${categoryParams.base_contact_rate} × ${impressions[0].ad.quality_score} × ${applyPositionDecay(0, categoryParams.position_decay_mode, categoryParams.position_decay_param).toFixed(4)}`);
  console.log(`  = ${(categoryParams.base_contact_rate * impressions[0].ad.quality_score * applyPositionDecay(0, categoryParams.position_decay_mode, categoryParams.position_decay_param)).toFixed(4)}`);
}

/**
 * Demonstrate deterministic behavior: same seed produces same results.
 */
function demonstrateDeterminism(): void {
  console.log("\n\n=== Determinism Test (seed=42) ===\n");

  const categoryParams: CategoryParams = {
    category_id: "electronics",
    base_contact_rate: 0.1,
    position_decay_mode: "exponential",
    position_decay_param: 0.1,
  };

  const ad: Ad = {
    ad_id: "test_ad",
    seller_id: "test_seller",
    category_id: "electronics",
    quality_score: 0.8,
  };

  // Run twice with same seed - should get identical results
  console.log("Run 1 (seed=42):");
  const rng1 = new SeededRNG(42);
  const result1 = simulateContactForImpression(
    categoryParams.base_contact_rate,
    ad.quality_score,
    0,
    categoryParams,
    rng1
  );
  console.log(`  Contacted: ${result1.contacted}, Probability: ${result1.probability.toFixed(4)}`);

  console.log("\nRun 2 (seed=42, should match):");
  const rng2 = new SeededRNG(42);
  const result2 = simulateContactForImpression(
    categoryParams.base_contact_rate,
    ad.quality_score,
    0,
    categoryParams,
    rng2
  );
  console.log(`  Contacted: ${result2.contacted}, Probability: ${result2.probability.toFixed(4)}`);

  console.log(`\nResults match: ${result1.contacted === result2.contacted && result1.probability === result2.probability}`);
}

// Uncomment to run: createExample(); demonstrateDeterminism();

