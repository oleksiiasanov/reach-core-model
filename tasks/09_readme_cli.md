# Task 09 — README and CLI Polish

## Goal
Complete CLI implementation, add configuration file support, and create comprehensive README.md.

## Scope
- Finalize CLI argument parsing
- Implement config file loading (YAML or JSON)
- Create README.md with setup, usage, and examples
- Document input/output formats
- Add error handling and user feedback

## Deliverables

### 1. CLI Implementation (`src/index.ts`)
- Parse command-line arguments:
  - `--inputs <dir>` (required): Input data directory
  - `--out <dir>` (required): Output directory
  - `--date <YYYY-MM-DD>` (required): Simulation date
  - `--seed <number>` (optional, default: 42): RNG seed
  - `--config <path>` (optional): Config file path
- Load config file (YAML or JSON) and merge with defaults
- Initialize simulator with config
- Run simulation
- Generate reports
- Print summary or errors

### 2. Configuration File (`config/sim.yaml` or `config/sim.json`)
Default configuration with all parameters from requirements.md:
- time_bucket_minutes: 5
- slots_per_request: 40
- sponsored_share: 0.2
- min_bid: 0.01
- bid_step: 0.01
- pacing_tolerance: 0.1
- hard_overspend_tolerance: 0.2
- cooldown_minutes: 60
- seller_cap_competition_threshold: 50
- seller_cap_per_page: 1
- seller_cap_paid_excess: 1
- seed: 42

### 3. README.md (repo root)
Sections:
- Project overview and purpose
- Prerequisites (Node.js 18+, npm)
- Installation: `npm install`
- Usage:
  - Basic command: `npm run simulate -- --inputs ./data --out ./out --date 2026-01-01`
  - With seed: `npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --seed 123`
  - With config: `npm run simulate -- --inputs ./data --out ./out --date 2026-01-01 --config config/sim.yaml`
- Input file formats (reference requirements.md schemas)
- Output file formats (reference requirements.md schemas)
- Configuration parameters
- Synthetic data generation (if implemented)
- Examples
- Troubleshooting

### 4. Error Handling
- Clear error messages for missing files
- Validation errors with context
- Graceful handling of malformed CSV
- Summary output on successful run

## Acceptance Checks
- CLI accepts all required/optional arguments
- Config file loads and overrides defaults correctly
- README.md is complete and accurate
- Examples in README work as documented
- Error messages are helpful
- Successful run produces expected output
- Package.json scripts work correctly

