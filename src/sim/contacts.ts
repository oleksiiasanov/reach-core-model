/**
 * Contacts module: contact probability calculation and simulation.
 * 
 * Implements FR9 from specs/requirements.md:
 * - Contact probability = base_contact_rate * quality_score * position_decay(position)
 * - Position decay modes: linear, exponential, power
 * - Deterministic simulation using seeded RNG
 */

import { SeededRNG } from "../utils/rng";
import { CategoryParams } from "../model/types";

/**
 * Apply position decay based on decay mode.
 * 
 * Position decay modes (from FR9):
 * - **linear**: `decay_multiplier = max(0, 1 - (position_index * position_decay_param))`
 * - **exponential**: `decay_multiplier = exp(-position_index * position_decay_param)`
 * - **power**: `decay_multiplier = 1 / (1 + position_index)^position_decay_param`
 * 
 * Position index is 0-based (first slot = 0, second slot = 1, etc.)
 * 
 * @param positionIndex - 0-based position index on the page
 * @param mode - Decay mode: "linear", "exponential", or "power"
 * @param param - Decay parameter (interpretation depends on mode)
 * @returns Decay multiplier in [0, 1] range
 */
export function applyPositionDecay(
  positionIndex: number,
  mode: string,
  param: number
): number {
  switch (mode.toLowerCase()) {
    case "linear":
      // Linear decay: max(0, 1 - (position_index * param))
      return Math.max(0, 1 - positionIndex * param);

    case "exponential":
      // Exponential decay: exp(-position_index * param)
      return Math.exp(-positionIndex * param);

    case "power":
      // Power decay: 1 / (1 + position_index)^param
      return 1 / Math.pow(1 + positionIndex, param);

    default:
      // Default to linear if mode unrecognized
      return Math.max(0, 1 - positionIndex * param);
  }
}

/**
 * Calculate contact probability for an impression.
 * 
 * Formula (from FR9):
 * `p_contact = base_contact_rate * quality_score * position_decay(position_index)`
 * 
 * Result is clamped to [0, 1] range.
 * 
 * @param baseContactRate - Base contact rate from category params (0-1 range)
 * @param qualityScore - Quality score of the ad (0-1 range)
 * @param positionIndex - 0-based position index on the page
 * @param categoryParams - Category parameters (decay mode and param)
 * @returns Contact probability in [0, 1] range
 */
export function calculateContactProbability(
  baseContactRate: number,
  qualityScore: number,
  positionIndex: number,
  categoryParams: CategoryParams
): number {
  // Apply position decay
  const decayMultiplier = applyPositionDecay(
    positionIndex,
    categoryParams.position_decay_mode,
    categoryParams.position_decay_param
  );

  // Calculate probability
  const probability = baseContactRate * qualityScore * decayMultiplier;

  // Clamp to [0, 1] range
  return Math.max(0, Math.min(1, probability));
}

/**
 * Simulate a contact using Bernoulli trial.
 * 
 * Generates a random number [0, 1) and returns true if it's less than the probability.
 * Uses seeded RNG for deterministic results.
 * 
 * @param probability - Contact probability (0-1 range)
 * @param rng - Seeded random number generator
 * @returns true if contact occurred, false otherwise
 */
export function simulateContact(
  probability: number,
  rng: SeededRNG
): boolean {
  // Clamp probability to valid range
  const p = Math.max(0, Math.min(1, probability));
  
  // Bernoulli trial: contact occurs if random() < probability
  return rng.random() < p;
}

/**
 * Contact result for tracking.
 */
export interface ContactResult {
  contacted: boolean;
  probability: number;
  positionIndex: number;
}

/**
 * Simulate contact for an impression with tracking information.
 * 
 * Convenience function that calculates probability and simulates contact.
 * 
 * @param baseContactRate - Base contact rate (0-1 range)
 * @param qualityScore - Quality score (0-1 range)
 * @param positionIndex - 0-based position index
 * @param categoryParams - Category parameters
 * @param rng - Seeded random number generator
 * @returns Contact result with contacted flag and probability
 */
export function simulateContactForImpression(
  baseContactRate: number,
  qualityScore: number,
  positionIndex: number,
  categoryParams: CategoryParams,
  rng: SeededRNG
): ContactResult {
  const probability = calculateContactProbability(
    baseContactRate,
    qualityScore,
    positionIndex,
    categoryParams
  );

  const contacted = simulateContact(probability, rng);

  return {
    contacted,
    probability,
    positionIndex,
  };
}

