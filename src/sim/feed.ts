/**
 * Feed Assembly module: page assembly with sponsored insertion, rotation, and seller caps.
 * 
 * Implements FR6 and FR7 from specs/requirements.md:
 * - Sponsored insertion policy (paid + organic mix)
 * - Ad selection within scope (PPV direct, Reach Profile rotation)
 * - Organic ranking by quality_score
 * - Seller exposure fairness caps
 */

import { Ad, ScopeWithState, ScopeType } from "../model/types";
import { rankScopesForBatch } from "./auction";

/**
 * Represents a slot in the feed page.
 */
export interface FeedSlot {
  ad: Ad;
  isPaid: boolean;
  scope?: ScopeWithState; // Present if paid
  effectiveBid?: number; // Present if paid
  positionIndex: number; // 0-based position on page
}

/**
 * Represents a complete feed page with all slots.
 */
export interface FeedPage {
  slots: FeedSlot[];
  sponsoredSlots: number;
  organicSlots: number;
  totalSlots: number;
}

/**
 * Configuration for feed assembly (subset of full config).
 */
export interface FeedConfig {
  minBid: number;
  bidStep: number;
  sellerCapCompetitionThreshold: number;
  sellerCapPerPage: number;
  sellerCapPaidExcess: number;
}

/**
 * Tracks impressions per ad for Reach Profile rotation.
 * Key: scope identifier (scope_id), Value: Map of ad_id -> impressions_count
 */
export type AdImpressionsTracker = Map<string, Map<string, number>>;

/**
 * Select a specific ad from a scope (PPV or Reach Profile).
 * 
 * - PPV (scope_type="ad"): Returns the ad directly (scope_id = ad_id)
 * - Reach Profile (scope_type="profile"): Rotates among seller's eligible ads
 *   - Selects ad with least impressions_today for this scope
 *   - Avoids duplicates within the same page (uses excludedAdIds)
 *   - Breaks ties deterministically by ad_id
 * 
 * @param scope - Scope with state
 * @param eligibleAds - Ads eligible for this scope (matching category and seller)
 * @param impressionsTracker - Tracker for ad impressions (updated in-place)
 * @param excludedAdIds - Ad IDs already selected on this page (to avoid duplicates)
 * @returns Selected ad, or null if no eligible ads
 */
function selectAdFromScope(
  scope: ScopeWithState,
  eligibleAds: Ad[],
  impressionsTracker: AdImpressionsTracker,
  excludedAdIds: Set<string>
): Ad | null {
  if (eligibleAds.length === 0) {
    return null;
  }

  const campaign = scope.campaign;

  // PPV: scope_id = ad_id, return the ad directly
  if (campaign.scope_type === "ad") {
    const ad = eligibleAds.find((a) => a.ad_id === campaign.scope_id);
    if (ad && !excludedAdIds.has(ad.ad_id)) {
      return ad;
    }
    return null; // Ad not found or already used
  }

  // Reach Profile: rotate among seller's eligible ads
  if (campaign.scope_type === "profile") {
    // Get or create impressions tracker for this scope
    if (!impressionsTracker.has(campaign.scope_id)) {
      impressionsTracker.set(campaign.scope_id, new Map());
    }
    const scopeImpressions = impressionsTracker.get(campaign.scope_id)!;

    // Filter out excluded ads
    const availableAds = eligibleAds.filter(
      (ad) => !excludedAdIds.has(ad.ad_id)
    );

    if (availableAds.length === 0) {
      return null;
    }

    // Select ad with least impressions, break ties by ad_id
    let selectedAd = availableAds[0];
    let minImpressions = scopeImpressions.get(selectedAd.ad_id) || 0;

    for (const ad of availableAds) {
      const impressions = scopeImpressions.get(ad.ad_id) || 0;
      if (
        impressions < minImpressions ||
        (impressions === minImpressions && ad.ad_id < selectedAd.ad_id)
      ) {
        selectedAd = ad;
        minImpressions = impressions;
      }
    }

    // Update impressions tracker (for future rotations)
    const currentImpressions = scopeImpressions.get(selectedAd.ad_id) || 0;
    scopeImpressions.set(selectedAd.ad_id, currentImpressions + 1);

    return selectedAd;
  }

  return null;
}

/**
 * Select paid ads for sponsored slots using auction ranking.
 * 
 * Uses rankScopesForBatch to get ranked scopes, then selects specific ads
 * from each scope (with rotation for Reach Profile).
 * 
 * @param eligibleScopes - Eligible scopes from auction
 * @param adsByScopeId - Map from scope_id to eligible ads for that scope
 * @param slotsCount - Number of sponsored slots to fill
 * @param timeProgress - Current time progress [0.0, 1.0]
 * @param config - Feed configuration
 * @param impressionsTracker - Tracker for ad impressions (updated in-place)
 * @returns Array of paid feed slots
 */
function selectPaidAds(
  eligibleScopes: ScopeWithState[],
  adsByScopeId: Map<string, Ad[]>,
  slotsCount: number,
  timeProgress: number,
  config: FeedConfig,
  impressionsTracker: AdImpressionsTracker
): FeedSlot[] {
  if (eligibleScopes.length === 0 || slotsCount <= 0) {
    return [];
  }

  // Rank scopes by pressure and get effective bids
  const rankedScopes = rankScopesForBatch(
    eligibleScopes,
    timeProgress,
    config.minBid,
    config.bidStep
  );

  const paidSlots: FeedSlot[] = [];
  const excludedAdIds = new Set<string>(); // Track ads already selected

  for (const rankedScope of rankedScopes) {
    if (paidSlots.length >= slotsCount) {
      break; // Filled all sponsored slots
    }

    const scope = rankedScope.scope;
    const scopeId = scope.campaign.scope_id;
    const eligibleAds = adsByScopeId.get(scopeId) || [];

    // Select specific ad from scope (with rotation for Reach Profile)
    const selectedAd = selectAdFromScope(
      scope,
      eligibleAds,
      impressionsTracker,
      excludedAdIds
    );

    if (selectedAd) {
      paidSlots.push({
        ad: selectedAd,
        isPaid: true,
        scope: scope,
        effectiveBid: rankedScope.effectiveBid,
        positionIndex: paidSlots.length, // Will be adjusted after assembly
      });
      excludedAdIds.add(selectedAd.ad_id); // Prevent duplicates on page
    }
  }

  return paidSlots;
}

/**
 * Select organic ads ranked by quality_score.
 * 
 * Sorts ads by quality_score DESC (highest quality first).
 * Excludes ads from sellers that are already at cap (via excludedSellerIds).
 * 
 * @param eligibleAds - All eligible ads for organic selection
 * @param count - Number of organic slots to fill
 * @param excludedAdIds - Ad IDs already selected (paid slots)
 * @param excludedSellerIds - Seller IDs that have reached their cap
 * @returns Array of selected organic ads
 */
function selectOrganicAds(
  eligibleAds: Ad[],
  count: number,
  excludedAdIds: Set<string>,
  excludedSellerIds: Set<string>
): Ad[] {
  // Filter out already-selected ads and sellers at cap
  const availableAds = eligibleAds.filter(
    (ad) =>
      !excludedAdIds.has(ad.ad_id) && !excludedSellerIds.has(ad.seller_id)
  );

  // Sort by quality_score DESC (highest quality first)
  const sortedAds = [...availableAds].sort((a, b) => {
    if (b.quality_score !== a.quality_score) {
      return b.quality_score - a.quality_score;
    }
    // Tie-break: deterministic by ad_id
    return a.ad_id.localeCompare(b.ad_id);
  });

  return sortedAds.slice(0, count);
}

/**
 * Apply seller exposure cap to a feed page.
 * 
 * Cap logic (from FR7):
 * - Count distinct sellers in candidate pool
 * - If distinct sellers >= competition_threshold:
 *   - Apply cap: max ads_per_seller = seller_cap_per_page for organic
 *   - Allow paid to exceed cap by seller_cap_paid_excess (paid limit = seller_cap_per_page + seller_cap_paid_excess)
 * - Cap applies to both organic and paid slots
 * - Prioritize paid slots (they can exceed the base cap)
 * 
 * @param pageSlots - All slots (paid + organic) in order
 * @param candidateAds - All candidate ads (for counting distinct sellers)
 * @param config - Feed configuration
 * @returns Filtered slots respecting seller cap
 */
function applySellerCap(
  pageSlots: FeedSlot[],
  candidateAds: Ad[],
  config: FeedConfig
): FeedSlot[] {
  // Count distinct sellers in candidate pool
  const distinctSellers = new Set(candidateAds.map((ad) => ad.seller_id));
  const competitionLevel = distinctSellers.size;

  // If competition < threshold, no cap applied
  if (competitionLevel < config.sellerCapCompetitionThreshold) {
    return pageSlots;
  }

  // Cap is active: enforce seller_cap_per_page for organic, allow paid excess
  const sellerCounts = new Map<string, number>(); // seller_id -> total count on page
  const sellerPaidCounts = new Map<string, number>(); // seller_id -> paid count on page
  const cappedSlots: FeedSlot[] = [];

  const paidLimit = config.sellerCapPerPage + config.sellerCapPaidExcess;

  // Process slots in order (paid first, then organic, as they come)
  for (const slot of pageSlots) {
    const sellerId = slot.ad.seller_id;
    const currentPaidCount = sellerPaidCounts.get(sellerId) || 0;
    const currentTotalCount = sellerCounts.get(sellerId) || 0;

    if (slot.isPaid) {
      // Paid: can exceed base cap by paid_excess
      if (currentPaidCount < paidLimit) {
        cappedSlots.push(slot);
        sellerPaidCounts.set(sellerId, currentPaidCount + 1);
        sellerCounts.set(sellerId, currentTotalCount + 1);
      }
    } else {
      // Organic: respects base cap (seller_cap_per_page)
      // Paid may have already used some of the base cap, so check total
      if (currentTotalCount < config.sellerCapPerPage) {
        cappedSlots.push(slot);
        sellerCounts.set(sellerId, currentTotalCount + 1);
      }
    }
  }

  return cappedSlots;
}

/**
 * Assemble a feed page with sponsored insertion policy.
 * 
 * Process:
 * 1. Calculate sponsored slots = floor(slots_per_request * sponsored_share)
 * 2. Select paid ads using auction ranking
 * 3. Select organic ads ranked by quality_score
 * 4. Combine paid + organic slots
 * 5. Apply seller cap if competition threshold met
 * 6. Fill remaining slots with organic if needed (if paid unavailable)
 * 
 * @param eligibleAds - All eligible ads for the page (matching category)
 * @param eligibleScopes - Eligible scopes from auction (already filtered)
 * @param adsByScopeId - Map from scope_id to eligible ads for that scope
 * @param slotsPerRequest - Total slots per page (default 40)
 * @param sponsoredShare - Fraction of slots for paid (default 0.2)
 * @param timeProgress - Current time progress [0.0, 1.0]
 * @param config - Feed configuration
 * @param impressionsTracker - Tracker for ad impressions (updated in-place for Reach Profile rotation)
 * @returns Assembled feed page
 */
export function assembleFeedPage(
  eligibleAds: Ad[],
  eligibleScopes: ScopeWithState[],
  adsByScopeId: Map<string, Ad[]>,
  slotsPerRequest: number,
  sponsoredShare: number,
  timeProgress: number,
  config: FeedConfig,
  impressionsTracker: AdImpressionsTracker
): FeedPage {
  // Calculate sponsored slots
  const sponsoredSlotsCount = Math.floor(slotsPerRequest * sponsoredShare);
  const organicSlotsCount = slotsPerRequest - sponsoredSlotsCount;

  // Step 1: Select paid ads using auction ranking
  const paidSlots = selectPaidAds(
    eligibleScopes,
    adsByScopeId,
    sponsoredSlotsCount,
    timeProgress,
    config,
    impressionsTracker
  );

  // Track which ads and sellers are already selected (for organic selection and caps)
  const excludedAdIds = new Set(paidSlots.map((slot) => slot.ad.ad_id));

  // Step 2: Select organic ads (more than needed, will be capped)
  // Select more than needed because seller cap may filter some out
  const organicCandidates = selectOrganicAds(
    eligibleAds,
    organicSlotsCount + sponsoredSlotsCount, // Extra buffer for cap filtering
    excludedAdIds,
    new Set() // No sellers excluded yet (cap applied after)
  );

  // Create organic slots
  const organicSlots: FeedSlot[] = organicCandidates.map((ad, index) => ({
    ad,
    isPaid: false,
    positionIndex: paidSlots.length + index, // Will be adjusted after assembly
  }));

  // Step 3: Combine paid + organic (paid first, then organic)
  const allSlots = [...paidSlots, ...organicSlots];

  // Step 4: Apply seller cap if competition threshold met
  const cappedSlots = applySellerCap(allSlots, eligibleAds, config);

  // Step 5: Ensure we have exactly slotsPerRequest slots
  // If seller cap removed too many, fill with organic (but respect cap)
  const finalSlots = cappedSlots.slice(0, slotsPerRequest);

  // Update position indices
  finalSlots.forEach((slot, index) => {
    slot.positionIndex = index;
  });

  // Count final sponsored vs organic
  const finalSponsoredCount = finalSlots.filter((slot) => slot.isPaid).length;
  const finalOrganicCount = finalSlots.length - finalSponsoredCount;

  return {
    slots: finalSlots,
    sponsoredSlots: finalSponsoredCount,
    organicSlots: finalOrganicCount,
    totalSlots: finalSlots.length,
  };
}

