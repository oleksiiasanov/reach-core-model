# Report CSV Sample Output

This document shows sample CSV output (first 3 rows) for each report from a synthetic demo run.

## seller_daily_report.csv

```csv
date,seller_id,total_ads,planned_daily_budget,actual_spend,time_to_spend_50pct,time_to_exhaust,impressions_total,impressions_paid,impressions_organic,contacts_total,contacts_paid,contacts_organic,cpc
2026-01-01,seller_A,15,100.00,98.50,2026-01-01T14:23:00.000Z,,1523,423,1100,89,24,65,1.1067
2026-01-01,seller_B,8,50.00,49.75,2026-01-01T16:45:00.000Z,2026-01-01T23:30:00.000Z,987,312,675,45,18,27,1.1056
2026-01-01,seller_C,22,200.00,195.20,,,2341,856,1485,156,67,89,1.2513
```

### Explanation:
- Row 1 (seller_A): Budget not exhausted (no time_to_exhaust), reached 50% spend at 14:23
- Row 2 (seller_B): Budget exhausted at 23:30, reached 50% spend at 16:45
- Row 3 (seller_C): Never reached 50% spend, budget not exhausted (both fields empty)

## scope_daily_report.csv

```csv
date,campaign_id,scope_type,scope_id,seller_id,category_id,daily_budget,actual_spend,exhausted,pause_minutes_total,impressions_paid,contacts_paid,avg_price
2026-01-01,campaign_1,ad,ad_123,seller_A,electronics,50.00,49.85,true,120,423,24,0.1178
2026-01-01,campaign_2,profile,seller_B,seller_B,electronics,50.00,49.75,true,180,312,18,0.1595
2026-01-01,campaign_3,ad,ad_456,seller_C,electronics,100.00,97.60,false,0,856,67,0.1140
```

### Explanation:
- Row 1 (campaign_1): PPV campaign (scope_type="ad"), exhausted, paused 120 minutes total
- Row 2 (campaign_2): Reach Profile campaign (scope_type="profile"), exhausted, paused 180 minutes
- Row 3 (campaign_3): PPV campaign, not exhausted, never paused (pause_minutes_total=0)

## category_timeseries_report.csv

```csv
ts,category_id,feed_requests,impressions_total,impressions_paid,avg_active_scopes,avg_price,contacts_total
2026-01-01T00:00:00.000Z,electronics,150,6000,1200,8.5,0.1250,450
2026-01-01T00:05:00.000Z,electronics,145,5800,1160,8.2,0.1235,432
2026-01-01T00:10:00.000Z,electronics,152,6080,1216,8.7,0.1268,455
```

### Explanation:
- Row 1 (00:00): 150 feed requests, 6000 total impressions (1200 paid), avg 8.5 active scopes
- Row 2 (00:05): 145 feed requests, 5800 total impressions (1160 paid), avg 8.2 active scopes
- Row 3 (00:10): 152 feed requests, 6080 total impressions (1216 paid), avg 8.7 active scopes

## Notes on Sample Data

- **Dates**: All dates formatted as YYYY-MM-DD (2026-01-01)
- **Timestamps**: All timestamps formatted as ISO8601 (2026-01-01T00:00:00.000Z)
- **Empty strings**: Used for null/missing values (time_to_spend_50pct, time_to_exhaust, cpc when contacts=0)
- **Boolean values**: Exhausted field uses "true" or "false" strings
- **Floating point**: Prices and budgets shown with 2-4 decimal places
- **Deterministic ordering**: Rows sorted by primary keys (seller_id, campaign_id, ts) for deterministic output
- **Data types**: All numeric values match schema types (integers for counts, floats for prices/budgets)

