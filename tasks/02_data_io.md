# Task 02 — Data I/O

## Goal
Implement CSV file loading and validation for all input files, and CSV writing for output reports.

## Scope
- Load and parse CSV input files
- Validate schemas (columns, types)
- Handle missing optional columns with defaults
- Write CSV output files with proper headers
- Create output directory if missing

## Deliverables

### 1. CSV Loader Module (`src/io/loaders.ts`)
Functions to load:
- `loadTrafficTimeseries(filePath: string): TrafficRow[]`
- `loadAds(filePath: string): Ad[]`
- `loadCampaigns(filePath: string): Campaign[]`
- `loadCategoryParams(filePath: string): CategoryParams[]`

### 2. Validation
- Check required columns exist
- Validate data types (strings, numbers, dates)
- Handle missing optional columns (query_bucket, slots_per_request) with defaults
- Report clear errors with file path and column name

### 3. CSV Writer Module (`src/io/writers.ts` or in reporting module)
- Function to write CSV with headers
- Support for arrays of objects
- Handle null/undefined values appropriately
- Create output directory if it doesn't exist

### 4. Input Directory Structure
- Expect inputs in `./data/` by default (configurable)
- File names: `traffic_timeseries.csv`, `ads.csv`, `campaigns.csv`, `category_params.csv`

## Acceptance Checks
- All input files load successfully
- Missing required columns raise clear errors
- Optional columns handled gracefully with defaults
- CSV output files created with correct headers
- Column names match requirements.md schemas exactly
- Date parsing works for ISO8601 timestamps
- Float/integer parsing handles edge cases

