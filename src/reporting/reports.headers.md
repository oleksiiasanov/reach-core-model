# Report CSV Headers

This document shows the exact CSV headers for each report, matching specs/requirements.md.

## seller_daily_report.csv

```
date,seller_id,total_ads,planned_daily_budget,actual_spend,time_to_spend_50pct,time_to_exhaust,impressions_total,impressions_paid,impressions_organic,contacts_total,contacts_paid,contacts_organic,cpc
```

Column definitions (from specs/requirements.md):
- `date`: date (YYYY-MM-DD) - Simulation date
- `seller_id`: string - Seller identifier
- `total_ads`: integer - Total number of distinct ads belonging to seller
- `planned_daily_budget`: float - Sum of daily_budget across all seller's active campaigns
- `actual_spend`: float - Sum of actual_spend_today across all seller's scopes
- `time_to_spend_50pct`: ISO8601 timestamp or empty string - First time bucket timestamp when actual_spend >= 50% of planned_daily_budget
- `time_to_exhaust`: ISO8601 timestamp or empty string - First time bucket timestamp when all seller's scopes exhausted
- `impressions_total`: integer - Total impressions for seller's ads (paid + organic)
- `impressions_paid`: integer - Paid impressions for seller's ads
- `impressions_organic`: integer - Organic impressions for seller's ads
- `contacts_total`: integer - Total contacts for seller's ads (paid + organic)
- `contacts_paid`: integer - Contacts from paid impressions
- `contacts_organic`: integer - Contacts from organic impressions
- `cpc`: float or empty string - Cost per contact = actual_spend / contacts_total (if contacts_total > 0)

## scope_daily_report.csv

```
date,campaign_id,scope_type,scope_id,seller_id,category_id,daily_budget,actual_spend,exhausted,pause_minutes_total,impressions_paid,contacts_paid,avg_price
```

Column definitions (from specs/requirements.md):
- `date`: date (YYYY-MM-DD) - Simulation date
- `campaign_id`: string - Campaign identifier (from campaigns.csv)
- `scope_type`: enum (ad|profile) - Scope type: "ad" for PPV, "profile" for Reach Profile
- `scope_id`: string - Scope identifier (ad_id for PPV, seller_id/profile_id for Reach Profile)
- `seller_id`: string - Seller identifier
- `category_id`: string - Category identifier
- `daily_budget`: float - Planned daily budget (from campaigns.csv)
- `actual_spend`: float - Actual spend for this scope (actual_spend_today)
- `exhausted`: boolean - Whether budget exhausted (remaining_budget_today <= epsilon). Output as "true" or "false" string
- `pause_minutes_total`: integer - Total minutes scope was paused (sum of all pause durations)
- `impressions_paid`: integer - Paid impressions for this scope
- `contacts_paid`: integer - Contacts from paid impressions for this scope
- `avg_price`: float - Average price per impression = actual_spend / impressions_paid (if impressions_paid > 0). 0.0 if impressions_paid = 0

## category_timeseries_report.csv

```
ts,category_id,feed_requests,impressions_total,impressions_paid,avg_active_scopes,avg_price,contacts_total
```

Column definitions (from specs/requirements.md):
- `ts`: ISO8601 timestamp - Time bucket timestamp (from traffic_timeseries.csv)
- `category_id`: string - Category identifier
- `feed_requests`: integer - Number of feed requests in this time bucket (from traffic_timeseries.csv)
- `impressions_total`: integer - Total impressions generated in this time bucket for this category
- `impressions_paid`: integer - Paid impressions in this time bucket for this category
- `avg_active_scopes`: float - Average number of eligible (non-exhausted, non-paused) scopes across all auction rounds in this time bucket
- `avg_price`: float - Average price per paid impression in this time bucket = sum(prices) / impressions_paid (if impressions_paid > 0). 0.0 if impressions_paid = 0
- `contacts_total`: integer - Total contacts in this time bucket for this category

## Notes

- All headers match specs/requirements.md exactly (case-sensitive)
- Date format: YYYY-MM-DD (e.g., "2026-01-01")
- Timestamp format: ISO8601 (e.g., "2026-01-01T12:00:00.000Z")
- Empty strings used for null/missing values (time_to_spend_50pct, time_to_exhaust, cpc)
- Boolean values output as "true" or "false" strings (exhausted)
- All numeric values use appropriate precision (floats to 4 decimal places typically)

