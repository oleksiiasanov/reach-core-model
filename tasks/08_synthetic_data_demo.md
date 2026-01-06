# Task 08 — Synthetic Data Generator

## Goal
Create a minimal synthetic data generator so the simulator can run without real CSV exports.

## Scope
- Generate synthetic CSV files matching input schemas
- Produce realistic but simplified test data
- Support configurable parameters (date, number of sellers, categories, etc.)
- Enable end-to-end testing

## Deliverables

### 1. Synthetic Data Module (`src/data/synthetic.ts`)
Functions:
- `generateSyntheticTraffic(date: Date, timeBucketMinutes: number, categories: string[]): TrafficRow[]`
- `generateSyntheticAds(sellers: string[], categories: string[], adsPerSeller: number): Ad[]`
- `generateSyntheticCampaigns(ads: Ad[], sellers: string[], categories: string[], date: Date): Campaign[]`
- `generateSyntheticCategoryParams(categories: string[]): CategoryParams[]`
- `generateAllSyntheticData(config: SyntheticDataConfig, outputDir: string): void`

### 2. Data Generation Rules
- Traffic: Generate time buckets for full day, random feed_requests per bucket (10-100)
- Ads: Distribute ads across sellers/categories, quality_score in [0.3, 1.0]
- Campaigns: Create mix of PPV and Reach Profile, budgets in reasonable range
- Category Params: Set base_contact_rate [0.01, 0.1], position_decay_mode="linear", param=0.05

### 3. Realistic Constraints
- Ads belong to sellers
- Campaigns reference valid ads/sellers
- Campaign time windows within simulation date
- Category IDs consistent across files

### 4. CLI Integration
- Optional flag: `--generate-synthetic` to generate data before simulation
- Output to `./data` directory (or configurable)

## Acceptance Checks
- Generated CSV files match input schemas
- All required columns present
- Data types valid (parseable)
- Files load successfully in data_io module
- Simulation runs end-to-end with synthetic data
- Generated data produces non-empty reports
- Synthetic data is deterministic for same seed

