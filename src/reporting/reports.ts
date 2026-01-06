/**
 * Reporting module: Generate CSV reports from simulation results.
 * 
 * Implements FR10 from specs/requirements.md:
 * - seller_daily_report.csv
 * - scope_daily_report.csv
 * - category_timeseries_report.csv
 */

import * as fs from "fs";
import * as path from "path";
import { Campaign, ScopeState, Ad } from "../model/types";
import { BUDGET_EPSILON } from "../sim/billing";

/**
 * Aggregated metrics for a seller across all their campaigns/scopes.
 */
export interface SellerMetrics {
  seller_id: string;
  total_ads: number;
  planned_daily_budget: number;
  actual_spend: number;
  time_to_spend_50pct: Date | null;
  time_to_exhaust: Date | null;
  impressions_total: number;
  impressions_paid: number;
  impressions_organic: number;
  contacts_total: number;
  contacts_paid: number;
  contacts_organic: number;
}

/**
 * Aggregated metrics for a scope (campaign + scope_type + scope_id).
 */
export interface ScopeMetrics {
  campaign_id: string;
  scope_type: "ad" | "profile";
  scope_id: string;
  seller_id: string;
  category_id: string;
  daily_budget: number;
  actual_spend: number;
  exhausted: boolean;
  pause_minutes_total: number;
  impressions_paid: number;
  contacts_paid: number;
  avg_price: number;
}

/**
 * Time-series metrics for a category in a time bucket.
 */
export interface CategoryTimeseriesMetrics {
  ts: Date;
  category_id: string;
  feed_requests: number;
  impressions_total: number;
  impressions_paid: number;
  avg_active_scopes: number;
  avg_price: number;
  contacts_total: number;
}

/**
 * Complete simulation results for reporting.
 */
export interface SimulationResults {
  date: Date;
  sellers: Map<string, SellerMetrics>;
  scopes: Map<string, ScopeMetrics>; // Key: campaign_id:scope_id
  categoryTimeseries: CategoryTimeseriesMetrics[];
  ads: Ad[]; // All ads for total_ads calculation
}

/**
 * Seller daily report row (matches requirements.md schema exactly).
 */
export interface SellerDailyReportRow {
  date: string; // YYYY-MM-DD
  seller_id: string;
  total_ads: number;
  planned_daily_budget: number;
  actual_spend: number;
  time_to_spend_50pct: string; // ISO8601 timestamp or empty string
  time_to_exhaust: string; // ISO8601 timestamp or empty string
  impressions_total: number;
  impressions_paid: number;
  impressions_organic: number;
  contacts_total: number;
  contacts_paid: number;
  contacts_organic: number;
  cpc: string; // float or empty string
}

/**
 * Scope daily report row (matches requirements.md schema exactly).
 */
export interface ScopeDailyReportRow {
  date: string; // YYYY-MM-DD
  campaign_id: string;
  scope_type: string; // "ad" or "profile"
  scope_id: string;
  seller_id: string;
  category_id: string;
  daily_budget: number;
  actual_spend: number;
  exhausted: string; // "true" or "false"
  pause_minutes_total: number;
  impressions_paid: number;
  contacts_paid: number;
  avg_price: number;
}

/**
 * Category timeseries report row (matches requirements.md schema exactly).
 */
export interface CategoryTimeseriesReportRow {
  ts: string; // ISO8601 timestamp
  category_id: string;
  feed_requests: number;
  impressions_total: number;
  impressions_paid: number;
  avg_active_scopes: number;
  avg_price: number;
  contacts_total: number;
}

/**
 * Format date as YYYY-MM-DD.
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Format date as ISO8601 timestamp.
 */
function formatTimestamp(date: Date): string {
  return date.toISOString();
}

/**
 * Format timestamp or return empty string if null.
 */
function formatTimestampOrEmpty(date: Date | null): string {
  return date ? formatTimestamp(date) : "";
}

/**
 * Generate seller daily report rows.
 */
export function generateSellerDailyReport(
  results: SimulationResults
): SellerDailyReportRow[] {
  const dateStr = formatDate(results.date);
  const rows: SellerDailyReportRow[] = [];

  // Count total ads per seller from ads array
  const adsBySeller = new Map<string, Set<string>>();
  for (const ad of results.ads) {
    if (!adsBySeller.has(ad.seller_id)) {
      adsBySeller.set(ad.seller_id, new Set());
    }
    adsBySeller.get(ad.seller_id)!.add(ad.ad_id);
  }

  for (const [sellerId, metrics] of results.sellers.entries()) {
    const totalAds = adsBySeller.get(sellerId)?.size || 0;

    // Calculate CPC
    const cpc =
      metrics.contacts_total > 0
        ? (metrics.actual_spend / metrics.contacts_total).toFixed(4)
        : "";

    rows.push({
      date: dateStr,
      seller_id: sellerId,
      total_ads: totalAds,
      planned_daily_budget: metrics.planned_daily_budget,
      actual_spend: metrics.actual_spend,
      time_to_spend_50pct: formatTimestampOrEmpty(metrics.time_to_spend_50pct),
      time_to_exhaust: formatTimestampOrEmpty(metrics.time_to_exhaust),
      impressions_total: metrics.impressions_total,
      impressions_paid: metrics.impressions_paid,
      impressions_organic: metrics.impressions_organic,
      contacts_total: metrics.contacts_total,
      contacts_paid: metrics.contacts_paid,
      contacts_organic: metrics.contacts_organic,
      cpc: cpc,
    });
  }

  // Sort by seller_id for deterministic output
  rows.sort((a, b) => a.seller_id.localeCompare(b.seller_id));

  return rows;
}

/**
 * Generate scope daily report rows.
 */
export function generateScopeDailyReport(
  results: SimulationResults
): ScopeDailyReportRow[] {
  const dateStr = formatDate(results.date);
  const rows: ScopeDailyReportRow[] = [];

  for (const [key, metrics] of results.scopes.entries()) {
    rows.push({
      date: dateStr,
      campaign_id: metrics.campaign_id,
      scope_type: metrics.scope_type,
      scope_id: metrics.scope_id,
      seller_id: metrics.seller_id,
      category_id: metrics.category_id,
      daily_budget: metrics.daily_budget,
      actual_spend: metrics.actual_spend,
      exhausted: metrics.exhausted ? "true" : "false",
      pause_minutes_total: metrics.pause_minutes_total,
      impressions_paid: metrics.impressions_paid,
      contacts_paid: metrics.contacts_paid,
      avg_price: metrics.avg_price,
    });
  }

  // Sort by campaign_id, then scope_id for deterministic output
  rows.sort((a, b) => {
    const cmp = a.campaign_id.localeCompare(b.campaign_id);
    return cmp !== 0 ? cmp : a.scope_id.localeCompare(b.scope_id);
  });

  return rows;
}

/**
 * Generate category timeseries report rows.
 */
export function generateCategoryTimeseriesReport(
  results: SimulationResults
): CategoryTimeseriesReportRow[] {
  const rows: CategoryTimeseriesReportRow[] = [];

  for (const metrics of results.categoryTimeseries) {
    rows.push({
      ts: formatTimestamp(metrics.ts),
      category_id: metrics.category_id,
      feed_requests: metrics.feed_requests,
      impressions_total: metrics.impressions_total,
      impressions_paid: metrics.impressions_paid,
      avg_active_scopes: metrics.avg_active_scopes,
      avg_price: metrics.avg_price,
      contacts_total: metrics.contacts_total,
    });
  }

  // Sort by ts, then category_id for deterministic output
  rows.sort((a, b) => {
    const tsCmp = a.ts.localeCompare(b.ts);
    return tsCmp !== 0 ? tsCmp : a.category_id.localeCompare(b.category_id);
  });

  return rows;
}

/**
 * Escape CSV field value.
 */
function escapeCsvField(value: string | number | boolean): string {
  const str = String(value);
  // If contains comma, quote, or newline, wrap in quotes and escape quotes
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Convert row object to CSV line.
 */
function rowToCsvLine(row: Record<string, string | number | boolean>): string {
  const values = Object.values(row).map(escapeCsvField);
  return values.join(",");
}

/**
 * Write CSV file from rows.
 */
function writeCsvFile(
  filePath: string,
  headers: string[],
  rows: Array<Record<string, string | number | boolean>>
): void {
  // Create directory if it doesn't exist
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const lines: string[] = [];

  // Write header
  lines.push(headers.map(escapeCsvField).join(","));

  // Write rows
  for (const row of rows) {
    lines.push(rowToCsvLine(row));
  }

  // Write file
  fs.writeFileSync(filePath, lines.join("\n") + "\n", "utf-8");
}

/**
 * Write all reports to output directory.
 */
export function writeReports(results: SimulationResults, outputDir: string): void {
  // Generate seller daily report
  const sellerRows = generateSellerDailyReport(results);
  const sellerHeaders = [
    "date",
    "seller_id",
    "total_ads",
    "planned_daily_budget",
    "actual_spend",
    "time_to_spend_50pct",
    "time_to_exhaust",
    "impressions_total",
    "impressions_paid",
    "impressions_organic",
    "contacts_total",
    "contacts_paid",
    "contacts_organic",
    "cpc",
  ];
  writeCsvFile(
    path.join(outputDir, "seller_daily_report.csv"),
    sellerHeaders,
    sellerRows as unknown as Array<Record<string, string | number | boolean>>
  );

  // Generate scope daily report
  const scopeRows = generateScopeDailyReport(results);
  const scopeHeaders = [
    "date",
    "campaign_id",
    "scope_type",
    "scope_id",
    "seller_id",
    "category_id",
    "daily_budget",
    "actual_spend",
    "exhausted",
    "pause_minutes_total",
    "impressions_paid",
    "contacts_paid",
    "avg_price",
  ];
  writeCsvFile(
    path.join(outputDir, "scope_daily_report.csv"),
    scopeHeaders,
    scopeRows as unknown as Array<Record<string, string | number | boolean>>
  );

  // Generate category timeseries report
  const categoryRows = generateCategoryTimeseriesReport(results);
  const categoryHeaders = [
    "ts",
    "category_id",
    "feed_requests",
    "impressions_total",
    "impressions_paid",
    "avg_active_scopes",
    "avg_price",
    "contacts_total",
  ];
  writeCsvFile(
    path.join(outputDir, "category_timeseries_report.csv"),
    categoryHeaders,
    categoryRows as unknown as Array<Record<string, string | number | boolean>>
  );
}

