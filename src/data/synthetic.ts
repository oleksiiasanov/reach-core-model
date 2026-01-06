/**
 * Synthetic data generator for testing and demos.
 * 
 * Generates realistic test data matching input CSV schemas.
 */

import { Ad, Campaign, CategoryParams } from "../model/types";
import { SeededRNG } from "../utils/rng";

export interface TrafficRow {
  ts: Date;
  category_id: string;
  query_bucket?: string;
  feed_requests: number;
  slots_per_request?: number;
}

export interface SyntheticDataConfig {
  date: Date;
  categories: string[];
  sellers: string[];
  adsPerSeller: number;
  timeBucketMinutes: number;
  simulationHours?: number; // For quick demo, default to 2 hours
  seed: number;
}

/**
 * Generate synthetic traffic timeseries.
 */
export function generateSyntheticTraffic(
  date: Date,
  timeBucketMinutes: number,
  categories: string[],
  simulationHours: number,
  rng: SeededRNG
): TrafficRow[] {
  const rows: TrafficRow[] = [];
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);

  const totalMinutes = simulationHours * 60;
  const numBuckets = Math.floor(totalMinutes / timeBucketMinutes);

  for (let i = 0; i < numBuckets; i++) {
    const ts = new Date(startOfDay.getTime() + i * timeBucketMinutes * 60 * 1000);

    for (const categoryId of categories) {
      // Random feed requests between 10-100 per bucket
      const feedRequests = rng.randomInt(10, 101);

      rows.push({
        ts,
        category_id: categoryId,
        feed_requests: feedRequests,
        slots_per_request: 40, // Default
      });
    }
  }

  return rows;
}

/**
 * Generate synthetic ads.
 */
export function generateSyntheticAds(
  sellers: string[],
  categories: string[],
  adsPerSeller: number,
  rng: SeededRNG
): Ad[] {
  const ads: Ad[] = [];
  let adCounter = 1;

  for (const sellerId of sellers) {
    for (let i = 0; i < adsPerSeller; i++) {
      // Distribute ads across categories
      const categoryId = categories[rng.randomInt(0, categories.length)];

      // Quality score in [0.3, 1.0] range
      const qualityScore = 0.3 + rng.random() * 0.7;

      ads.push({
        ad_id: `ad_${adCounter++}`,
        seller_id: sellerId,
        category_id: categoryId,
        quality_score: qualityScore,
      });
    }
  }

  return ads;
}

/**
 * Generate synthetic campaigns.
 */
export function generateSyntheticCampaigns(
  ads: Ad[],
  sellers: string[],
  categories: string[],
  date: Date,
  rng: SeededRNG
): Campaign[] {
  const campaigns: Campaign[] = [];
  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  let campaignCounter = 1;

  // Create a mix of PPV and Reach Profile campaigns
  // For each seller, create 1-2 campaigns
  for (const sellerId of sellers) {
    const sellerAds = ads.filter((ad) => ad.seller_id === sellerId);

    // Create 1-2 campaigns per seller (mix of PPV and Reach Profile)
    const numCampaigns = rng.randomInt(1, 3);

    for (let i = 0; i < numCampaigns; i++) {
      const categoryId = categories[rng.randomInt(0, categories.length)];
      const scopeType: "ad" | "profile" = rng.random() < 0.5 ? "ad" : "profile";

      let scopeId: string;
      if (scopeType === "ad") {
        // PPV: pick a random ad from seller's ads in this category
        const categoryAds = sellerAds.filter((ad) => ad.category_id === categoryId);
        if (categoryAds.length === 0) continue; // Skip if no ads in category
        scopeId = categoryAds[rng.randomInt(0, categoryAds.length)].ad_id;
      } else {
        // Reach Profile: scope_id = seller_id
        scopeId = sellerId;
      }

      // Daily budget in reasonable range: 20-200
      const dailyBudget = 20 + rng.random() * 180;

      campaigns.push({
        campaign_id: `campaign_${campaignCounter++}`,
        scope_type: scopeType,
        scope_id: scopeId,
        seller_id: sellerId,
        category_id: categoryId,
        daily_budget: dailyBudget,
        start_time: startOfDay,
        end_time: endOfDay,
      });
    }
  }

  return campaigns;
}

/**
 * Generate synthetic category parameters.
 */
export function generateSyntheticCategoryParams(
  categories: string[],
  rng: SeededRNG
): CategoryParams[] {
  const params: CategoryParams[] = [];

  for (const categoryId of categories) {
    // Base contact rate in [0.01, 0.1] range
    const baseContactRate = 0.01 + rng.random() * 0.09;

    params.push({
      category_id: categoryId,
      base_contact_rate: baseContactRate,
      position_decay_mode: "linear", // Default to linear
      position_decay_param: 0.05, // Default param
    });
  }

  return params;
}

/**
 * Generate all synthetic data.
 */
export function generateAllSyntheticData(
  config: SyntheticDataConfig
): {
  ads: Ad[];
  campaigns: Campaign[];
  traffic: TrafficRow[];
  categoryParams: CategoryParams[];
} {
  const rng = new SeededRNG(config.seed);

  const ads = generateSyntheticAds(
    config.sellers,
    config.categories,
    config.adsPerSeller,
    rng
  );

  const campaigns = generateSyntheticCampaigns(
    ads,
    config.sellers,
    config.categories,
    config.date,
    rng
  );

  const traffic = generateSyntheticTraffic(
    config.date,
    config.timeBucketMinutes,
    config.categories,
    config.simulationHours || 24,
    rng
  );

  const categoryParams = generateSyntheticCategoryParams(config.categories, rng);

  return {
    ads,
    campaigns,
    traffic,
    categoryParams,
  };
}

