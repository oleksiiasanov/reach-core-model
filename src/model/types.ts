/**
 * Core domain types for the auction-based ads simulator.
 * Based on specs/requirements.md schemas.
 */

export type ScopeType = "ad" | "profile";

export interface Ad {
  ad_id: string;
  seller_id: string;
  category_id: string;
  quality_score: number; // 0-1 range
}

export interface Campaign {
  campaign_id: string;
  scope_type: ScopeType;
  scope_id: string;
  seller_id: string;
  category_id: string;
  daily_budget: number;
  start_time: Date;
  end_time: Date;
}

export interface ScopeState {
  remaining_budget_today: number;
  actual_spend_today: number;
  paused_until: Date | null; // null if not paused
  impressions_today?: number; // for rotation tracking (optional, used in Task 04)
}

/**
 * Combines campaign information with its current state.
 * Used in auction ranking and selection.
 */
/**
 * Combines campaign information with its current state.
 * Used in auction ranking and selection.
 */
export interface ScopeWithState {
  campaign: Campaign;
  state: ScopeState;
}

export interface CategoryParams {
  category_id: string;
  base_contact_rate: number; // 0-1 range
  position_decay_mode: "linear" | "exponential" | "power";
  position_decay_param: number;
}

export interface TrafficRow {
  ts: Date;
  category_id: string;
  query_bucket?: string; // Optional
  feed_requests: number;
  slots_per_request?: number; // Optional, default: 40
}

