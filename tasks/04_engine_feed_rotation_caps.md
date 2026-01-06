# Task 04 — Engine: Feed Assembly, Rotation, and Caps

## Goal
Implement feed page assembly with sponsored insertion policy, ad rotation for Reach Profile, and seller exposure fairness caps.

## Scope
- Assemble feed pages with sponsored/organic mix
- Select ads within scope (PPV vs Reach Profile rotation)
- Apply seller exposure caps per page
- Track impressions for rotation (least_impressions_today)

## Deliverables

### 1. Feed Assembly Module (`src/sim/feed.ts`)
Functions:
- `assembleFeedPage(eligibleAds: Ad[], eligibleScopes: ScopeWithState[], slotsPerRequest: number, sponsoredShare: number, config: Config): FeedPage`
- `selectOrganicAds(ads: Ad[], count: number, excludedSellerIds: Set<string>): Ad[]`
- `selectPaidAds(eligibleScopes: ScopeWithState[], adsByScope: Map<string, Ad[]>, count: number, config: Config): Ad[]`
- `applySellerCap(pageAds: Ad[], sellerCapPerPage: number, sellerCapPaidExcess: number, competitionThreshold: number, candidateAds: Ad[]): Ad[]`

### 2. Ad Selection Within Scope
- PPV: Return the ad directly (scope_id = ad_id)
- Reach Profile: Rotate among seller's eligible ads
  - Track impressions_today per ad (in scope state or separate tracker)
  - Select ad with least_impressions_today
  - Avoid duplicates within same page
  - Update impressions_today after selection

### 3. Organic Ranking
- Sort ads by quality_score descending
- Filter by category if needed
- Apply seller cap before final selection

### 4. Seller Cap Logic
- Count distinct sellers in candidate pool
- If distinct sellers >= competition_threshold:
  - Apply cap: max ads_per_seller = seller_cap_per_page
  - Allow paid to exceed by seller_cap_paid_excess
- Cap applies to both organic and paid slots
- Enforce cap while maintaining page size

## Acceptance Checks
- Sponsored slots = slots_per_request * sponsored_share (rounded)
- Organic slots = remaining slots
- Total slots = slots_per_request
- PPV scopes return correct ad_id
- Reach Profile scopes rotate among seller's ads (least impressions first)
- No duplicate ads within same page for Reach Profile
- Seller cap applied when competition threshold met
- Paid ads can exceed cap by configured excess amount
- Page assembly is deterministic for same inputs

