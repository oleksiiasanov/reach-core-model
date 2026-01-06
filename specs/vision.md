# Vision: Auction-Based Ads Simulator

## Purpose
Build a deterministic simulation tool for an auction-based advertising system that models pay-per-view (PPV) and Reach Profile campaigns in a feed-only marketplace environment. The simulator validates auction mechanics, budget pacing, and seller exposure fairness across a single day of traffic.

## What is Being Modeled

### System Flow
1. **Traffic**: Time-series feed requests arrive by time bucket, category, and optional query bucket
2. **Feed Assembly**: Each request generates a page/batch of listing slots (default 40 slots)
3. **Auction & Pacing**: Paid campaigns compete via scope-level auctions with budget pacing controls
4. **Distribution**: Sponsored insertion policy mixes paid winners with organic listings
5. **Billing**: Impressions are billed in real-time with overspend protection
6. **Contacts**: Engagement is modeled via contact probabilities based on position and quality

### Key Concepts

**Scope Types:**
- **PPV (Pay-Per-View)**: Scope = single ad (ad_id). Budget applies to one listing's paid priority
- **Reach Profile**: Scope = seller profile (seller_id). Budget applies to a seller's pool of ads with rotation

**Auction Model:**
- Auction occurs at scope level (not individual ad level for Reach Profile)
- Pacing gates eligibility based on time progress and budget remaining
- Pressure-based ranking determines effective bids
- First-price pricing (MVP); second-price documented as future enhancement

**Seller Exposure Fairness:**
- Prevents domination by sellers with large numbers of listings
- Applies per-page soft caps on ads per seller
- Caps apply to both organic and paid placements
- Ensures diverse seller representation in feed results

## MVP Scope

**Included:**
- Single-day simulation with configurable time buckets (default 5 minutes)
- CSV input support (mandatory)
- Deterministic runs with seeded RNG
- Scope-level auction with pacing
- Sponsored insertion policy (paid + organic mix)
- Seller exposure caps
- Contact simulation via position decay
- CSV report outputs

**Explicitly Out of Scope (Future):**
- Parquet input (optional, can be deferred)
- Multi-day simulations
- Real database connectivity (offline CSV exports only)
- Viewability modeling (assumes all impressions are viewed in MVP)
- Second-price auction (first-price only in MVP)
- Relevance floor bypass (documented as future enhancement)
- Query bucket filtering (optional in MVP, basic support)

## Success Criteria

The simulator successfully validates:
- Auction mechanics distribute budget across competing scopes
- Pacing prevents overspend while maintaining smooth delivery
- Seller exposure caps maintain marketplace diversity
- Budget constraints are respected (no negative balances beyond rounding epsilon)
- Deterministic outputs enable reproducible testing
