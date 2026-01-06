# Synthetic Data Generator

This module generates synthetic test data for the auction-based ads simulator.

## Usage

The synthetic data generator is used by the demo script (`src/demo.ts`).

## Generated Data

- **ads.csv**: Ads distributed across sellers and categories with quality scores [0.3, 1.0]
- **campaigns.csv**: Mix of PPV and Reach Profile campaigns with budgets [20, 200]
- **traffic_timeseries.csv**: Time-series traffic data with feed requests [10, 100] per bucket
- **category_params.csv**: Category parameters with base contact rates [0.01, 0.1] and linear decay

## Determinism

All data generation uses seeded RNG for deterministic results.

