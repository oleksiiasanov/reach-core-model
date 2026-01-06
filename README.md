# Auction-Based Ads Simulator

A deterministic simulation tool for an auction-based advertising system that models pay-per-view (PPV) and Reach Profile campaigns in a feed-only marketplace environment.

## Purpose

The simulator validates auction mechanics, budget pacing, and seller exposure fairness across a single day of traffic. It simulates:

1. **Traffic**: Time-series feed requests arrive by time bucket, category, and optional query bucket
2. **Feed Assembly**: Each request generates a page/batch of listing slots (default 40 slots)
3. **Auction & Pacing**: Paid campaigns compete via scope-level auctions with budget pacing controls
4. **Distribution**: Sponsored insertion policy mixes paid winners with organic listings
5. **Billing**: Impressions are billed in real-time with overspend protection
6. **Contacts**: Engagement is modeled via contact probabilities based on position and quality

## Prerequisites

- Node.js 18+ 
- npm

## Installation

```bash
npm install
```

## Usage

### Basic Command

Run simulation with input data:

```bash
npm run simulate -- --inputs ./data --out ./out --date 2026-01-01
```

### With Custom Seed

For deterministic runs with a specific seed:

```bash
npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --seed 123
```

### With Configuration File

Override default configuration:

```bash
npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --config config/sim.yaml
```

### Synthetic Data Demo

Run a quick demo with synthetic data (generates data and runs simulation):

```bash
npm run demo
```

Or with custom output directory and seed:

```bash
npm run demo ./out 42
```

## Input Files

Input CSV files must be placed in the input directory (default: `./data`). All files follow the schemas defined in `specs/requirements.md`.

### Required Files

1. **`traffic_timeseries.csv`** - Time-series feed request data
2. **`ads.csv`** - Ad inventory with quality scores
3. **`campaigns.csv`** - Campaign definitions (PPV and Reach Profile)
4. **`category_params.csv`** - Category-specific contact rate and position decay parameters

### Input File Schemas

See `specs/requirements.md` for complete schemas. Summary:

#### traffic_timeseries.csv
- `ts` (ISO8601 timestamp) - Time bucket timestamp
- `category_id` (string) - Category identifier
- `query_bucket` (string, optional) - Query bucket identifier
- `feed_requests` (integer) - Number of feed requests in this time bucket
- `slots_per_request` (integer, optional) - Slots per feed request (default: 40)

#### ads.csv
- `ad_id` (string) - Unique ad identifier
- `seller_id` (string) - Seller identifier
- `category_id` (string) - Category identifier
- `quality_score` (float) - Relevance/quality score (0-1 range)

#### campaigns.csv
- `campaign_id` (string) - Unique campaign identifier
- `scope_type` (enum: "ad" | "profile") - Scope type: "ad" for PPV, "profile" for Reach Profile
- `scope_id` (string) - Ad ID for PPV, seller_id/profile_id for Reach Profile
- `seller_id` (string) - Seller identifier
- `category_id` (string) - Category identifier
- `daily_budget` (float) - Daily budget amount
- `start_time` (ISO8601 timestamp) - Campaign start time
- `end_time` (ISO8601 timestamp) - Campaign end time

#### category_params.csv
- `category_id` (string) - Category identifier
- `base_contact_rate` (float) - Base contact rate (0-1 range)
- `position_decay_mode` (enum: "linear" | "exponential" | "power") - Position decay function mode
- `position_decay_param` (float) - Position decay parameter

## Output Reports

The simulator generates three CSV reports in the output directory (default: `./out`):

1. **`seller_daily_report.csv`** - Seller-level aggregations (budget, spend, impressions, contacts)
2. **`scope_daily_report.csv`** - Campaign scope-level metrics (per scope budget, spend, impressions, contacts)
3. **`category_timeseries_report.csv`** - Category-level time-series data (per time bucket)

### Output File Schemas

See `specs/requirements.md` for complete schemas. All reports include:

- **seller_daily_report.csv**: date, seller_id, total_ads, planned_daily_budget, actual_spend, time_to_spend_50pct, time_to_exhaust, impressions_total, impressions_paid, impressions_organic, contacts_total, contacts_paid, contacts_organic, cpc
- **scope_daily_report.csv**: date, campaign_id, scope_type, scope_id, seller_id, category_id, daily_budget, actual_spend, exhausted, pause_minutes_total, impressions_paid, contacts_paid, avg_price
- **category_timeseries_report.csv**: ts, category_id, feed_requests, impressions_total, impressions_paid, avg_active_scopes, avg_price, contacts_total

## Configuration

Configuration parameters can be set via config file (YAML or JSON) or use defaults:

### Default Configuration

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `time_bucket_minutes` | integer | 5 | Time bucket size in minutes |
| `slots_per_request` | integer | 40 | Default slots per feed request |
| `sponsored_share` | float | 0.2 | Fraction of slots reserved for paid (0-1) |
| `min_bid` | float | 0.01 | Minimum bid amount |
| `bid_step` | float | 0.01 | Bid increment per rank position |
| `pacing_tolerance` | float | 0.1 | Pacing tolerance (10% overspend allowed) |
| `hard_overspend_tolerance` | float | 0.2 | Hard overspend tolerance (20% triggers pause) |
| `cooldown_minutes` | integer | 60 | Pause duration when hard overspend detected |
| `seller_cap_competition_threshold` | integer | 50 | Minimum distinct sellers to trigger seller cap |
| `seller_cap_per_page` | integer | 1 | Maximum ads per seller per page when capped |
| `seller_cap_paid_excess` | integer | 1 | Maximum paid excess over cap |
| `seed` | integer | 42 | RNG seed for deterministic runs |

See `specs/requirements.md` for detailed parameter descriptions.

### Configuration File

Create `config/sim.yaml` (or `config/sim.json`) to override defaults:

```yaml
time_bucket_minutes: 5
slots_per_request: 40
sponsored_share: 0.2
min_bid: 0.01
bid_step: 0.01
pacing_tolerance: 0.1
hard_overspend_tolerance: 0.2
cooldown_minutes: 60
seller_cap_competition_threshold: 50
seller_cap_per_page: 1
seller_cap_paid_excess: 1
seed: 42
```

## Examples

### Example 1: Run with Real Data

```bash
# Prepare input CSV files in ./data directory
npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --seed 42
```

### Example 2: Run Synthetic Demo

```bash
# Quick demo with generated synthetic data (2 hours of simulation)
npm run demo
```

### Example 3: Custom Configuration

```bash
# Use custom config file
npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --config config/custom.yaml
```

## Command-Line Arguments

### Required Arguments

- `--inputs <dir>` - Input data directory containing CSV files
- `--out <dir>` - Output directory for report CSV files
- `--date <YYYY-MM-DD>` - Simulation date (e.g., "2026-01-01")

### Optional Arguments

- `--seed <number>` - RNG seed for deterministic runs (default: 42)
- `--config <path>` - Path to configuration file (YAML or JSON)

## Troubleshooting

### Missing Input Files

Error: `File not found: ./data/ads.csv`

**Solution**: Ensure all required CSV files are present in the input directory:
- `traffic_timeseries.csv`
- `ads.csv`
- `campaigns.csv`
- `category_params.csv`

### Invalid Date Format

Error: `Invalid date format: 2026/01/01`

**Solution**: Use ISO date format: `YYYY-MM-DD` (e.g., `2026-01-01`)

### No Reports Generated

**Solution**: Check that:
1. Input files are valid CSV with correct schemas
2. Simulation date matches data time range
3. Output directory is writable

### Configuration File Not Found

Error: `Config file not found: config/sim.yaml`

**Solution**: Create the config file or remove `--config` argument to use defaults.

## Project Structure

```
reach-core-model/
├── src/
│   ├── data/          # Synthetic data generator
│   ├── model/         # Domain types
│   ├── reporting/     # Report generation
│   ├── sim/           # Simulation modules (auction, billing, feed, contacts)
│   ├── utils/         # Utilities (RNG)
│   ├── demo.ts        # Demo script
│   └── index.ts       # CLI entry point
├── specs/             # Specifications (vision, requirements)
├── tasks/             # Implementation tasks
├── config/            # Configuration files (optional)
├── data/              # Input data directory (user-provided)
└── out/               # Output reports directory
```

## Development

See `tasks/` directory for implementation tasks and `specs/` for detailed specifications.

## License

ISC

