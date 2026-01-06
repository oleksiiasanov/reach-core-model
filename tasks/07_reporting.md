# Task 07 — Reporting

## Goal
Generate three CSV report files with aggregations matching requirements.md schemas exactly.

## Scope
- Aggregate data across simulation run
- Generate seller_daily_report.csv
- Generate scope_daily_report.csv
- Generate category_timeseries_report.csv
- Write CSV files with correct headers and data types

## Deliverables

### 1. Reporting Module (`src/reporting/reports.ts`)
Functions:
- `generateSellerDailyReport(simulationResults: SimulationResults): SellerDailyReportRow[]`
- `generateScopeDailyReport(simulationResults: SimulationResults): ScopeDailyReportRow[]`
- `generateCategoryTimeseriesReport(simulationResults: SimulationResults): CategoryTimeseriesReportRow[]`
- `writeReports(reports: Reports, outputDir: string): void`

### 2. Seller Daily Report
Aggregate per seller:
- total_ads: count of ads
- planned_daily_budget: sum of daily_budget across campaigns
- actual_spend: sum of actual_spend across scopes
- time_to_spend_50pct: first timestamp where spend >= 50% of budget
- time_to_exhaust: first timestamp where budget exhausted
- impressions_total, impressions_paid, impressions_organic: counts
- contacts_total, contacts_paid, contacts_organic: counts
- cpc: actual_spend / contacts_total (if contacts > 0)

### 3. Scope Daily Report
Per scope (campaign + scope_type + scope_id):
- daily_budget, actual_spend from campaign/state
- exhausted: boolean (remaining_budget <= 0)
- pause_minutes_total: sum of pause durations
- impressions_paid: count
- contacts_paid: count
- avg_price: total_spend / impressions_paid (if impressions > 0)

### 4. Category Timeseries Report
Per time bucket + category:
- feed_requests: from traffic data
- impressions_total, impressions_paid: counts
- avg_active_scopes: average number of eligible scopes in bucket
- avg_price: average price per paid impression in bucket
- contacts_total: count

### 5. Data Collection During Simulation
- Track all metrics during simulation run
- Store time-series data for category report
- Aggregate seller/scope metrics incrementally

## Acceptance Checks
- All three report files generated
- Column names match requirements.md exactly (case-sensitive)
- Data types correct (dates, floats, integers, booleans)
- Aggregations are mathematically correct
- No null/undefined in required columns (use NULL string or empty)
- Timestamps formatted as ISO8601 or date format
- Reports contain data when simulation runs successfully
- File paths created if output directory missing

