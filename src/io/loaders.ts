/**
 * CSV file loading and validation module.
 * 
 * Loads and validates input CSV files matching specs/requirements.md schemas.
 */

import * as fs from "fs";
import * as path from "path";
import {
  Ad,
  Campaign,
  CategoryParams,
  TrafficRow,
  ScopeType,
} from "../model/types";

/**
 * Parse CSV file into array of objects.
 * Simple CSV parser - handles basic cases (no embedded commas, quotes, newlines in fields for MVP).
 */
function parseCsv(filePath: string): Array<Record<string, string>> {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n").filter((line) => line.trim().length > 0);

  if (lines.length === 0) {
    throw new Error(`CSV file is empty: ${filePath}`);
  }

  // Parse header
  const headers = lines[0]!.split(",").map((h) => h.trim());
  const rows: Array<Record<string, string>> = [];

  // Parse data rows
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i]!.split(",").map((v) => v.trim());
    if (values.length !== headers.length) {
      throw new Error(
        `Row ${i + 1} has ${values.length} columns, expected ${headers.length} in ${filePath}`
      );
    }

    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]!] = values[j]!;
    }
    rows.push(row);
  }

  return rows;
}

/**
 * Validate required columns exist in CSV data.
 */
function validateRequiredColumns(
  data: Array<Record<string, string>>,
  requiredColumns: string[],
  filePath: string
): void {
  if (data.length === 0) {
    return; // Empty file, validation will fail elsewhere
  }

  const firstRow = data[0]!;
  const missing = requiredColumns.filter((col) => !(col in firstRow));

  if (missing.length > 0) {
    throw new Error(
      `Missing required columns in ${filePath}: ${missing.join(", ")}`
    );
  }
}

/**
 * Parse ISO8601 timestamp string to Date.
 */
function parseTimestamp(value: string): Date {
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid ISO8601 timestamp: ${value}`);
  }
  return date;
}

/**
 * Parse float value.
 */
function parseFloat(value: string): number {
  const num = parseFloat(value);
  if (isNaN(num)) {
    throw new Error(`Invalid float value: ${value}`);
  }
  return num;
}

/**
 * Parse integer value.
 */
function parseInt(value: string): number {
  const num = Number.parseInt(value, 10);
  if (isNaN(num) || !Number.isInteger(num)) {
    throw new Error(`Invalid integer value: ${value}`);
  }
  return num;
}

/**
 * Load traffic timeseries CSV file.
 */
export function loadTrafficTimeseries(filePath: string): TrafficRow[] {
  const data = parseCsv(filePath);

  validateRequiredColumns(
    data,
    ["ts", "category_id", "feed_requests"],
    filePath
  );

  return data.map((row, index) => {
    try {
      return {
        ts: parseTimestamp(row.ts!),
        category_id: row.category_id!,
        query_bucket: row.query_bucket || undefined, // Optional
        feed_requests: parseIntValue(row.feed_requests!),
        slots_per_request: row.slots_per_request
          ? parseIntValue(row.slots_per_request)
          : 40, // Default: 40
      };
    } catch (error) {
      throw new Error(
        `Error parsing row ${index + 2} in ${filePath}: ${error}`
      );
    }
  });
}

/**
 * Load ads CSV file.
 */
export function loadAds(filePath: string): Ad[] {
  const data = parseCsv(filePath);

  validateRequiredColumns(data, ["ad_id", "seller_id", "category_id", "quality_score"], filePath);

  return data.map((row, index) => {
    try {
      const qualityScore = parseFloatValue(row.quality_score!);
      if (qualityScore < 0 || qualityScore > 1) {
        throw new Error(`quality_score must be in [0, 1] range, got: ${qualityScore}`);
      }

      return {
        ad_id: row.ad_id!,
        seller_id: row.seller_id!,
        category_id: row.category_id!,
        quality_score: qualityScore,
      };
    } catch (error) {
      throw new Error(`Error parsing row ${index + 2} in ${filePath}: ${error}`);
    }
  });
}

/**
 * Load campaigns CSV file.
 */
export function loadCampaigns(filePath: string): Campaign[] {
  const data = parseCsv(filePath);

  validateRequiredColumns(
    data,
    [
      "campaign_id",
      "scope_type",
      "scope_id",
      "seller_id",
      "category_id",
      "daily_budget",
      "start_time",
      "end_time",
    ],
    filePath
  );

  return data.map((row, index) => {
    try {
      const scopeType = row.scope_type!.toLowerCase();
      if (scopeType !== "ad" && scopeType !== "profile") {
        throw new Error(
          `scope_type must be "ad" or "profile", got: ${row.scope_type}`
        );
      }

      return {
        campaign_id: row.campaign_id!,
        scope_type: scopeType as ScopeType,
        scope_id: row.scope_id!,
        seller_id: row.seller_id!,
        category_id: row.category_id!,
        daily_budget: parseFloatValue(row.daily_budget!),
        start_time: parseTimestamp(row.start_time!),
        end_time: parseTimestamp(row.end_time!),
      };
    } catch (error) {
      throw new Error(`Error parsing row ${index + 2} in ${filePath}: ${error}`);
    }
  });
}

/**
 * Load category params CSV file.
 */
export function loadCategoryParams(filePath: string): CategoryParams[] {
  const data = parseCsv(filePath);

  validateRequiredColumns(
    data,
    [
      "category_id",
      "base_contact_rate",
      "position_decay_mode",
      "position_decay_param",
    ],
    filePath
  );

  return data.map((row, index) => {
    try {
      const baseContactRate = parseFloatValue(row.base_contact_rate!);
      if (baseContactRate < 0 || baseContactRate > 1) {
        throw new Error(
          `base_contact_rate must be in [0, 1] range, got: ${baseContactRate}`
        );
      }

      const decayMode = row.position_decay_mode!.toLowerCase();
      const validModes = ["linear", "exponential", "power"];
      if (!validModes.includes(decayMode)) {
        throw new Error(
          `position_decay_mode must be one of: ${validModes.join(", ")}, got: ${row.position_decay_mode}`
        );
      }

      return {
        category_id: row.category_id!,
        base_contact_rate: baseContactRate,
        position_decay_mode: decayMode as "linear" | "exponential" | "power",
        position_decay_param: parseFloatValue(row.position_decay_param!),
      };
    } catch (error) {
      throw new Error(`Error parsing row ${index + 2} in ${filePath}: ${error}`);
    }
  });
}

