/**
 * Seeded random number generator for deterministic simulations.
 * 
 * Uses a simple Linear Congruential Generator (LCG) for reproducibility.
 * Based on: https://en.wikipedia.org/wiki/Linear_congruential_generator
 */

export class SeededRNG {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  /**
   * Generate next random number in sequence [0, 1).
   * 
   * Uses LCG formula: (a * seed + c) mod m
   * Parameters from Numerical Recipes: a=1664525, c=1013904223, m=2^32
   * 
   * @returns Random number in [0, 1) range
   */
  random(): number {
    // LCG parameters (Numerical Recipes)
    const a = 1664525;
    const c = 1013904223;
    const m = Math.pow(2, 32);
    
    this.seed = (a * this.seed + c) % m;
    return this.seed / m; // Normalize to [0, 1)
  }

  /**
   * Generate random integer in [min, max) range.
   * 
   * @param min - Minimum value (inclusive)
   * @param max - Maximum value (exclusive)
   * @returns Random integer in [min, max)
   */
  randomInt(min: number, max: number): number {
    return Math.floor(this.random() * (max - min)) + min;
  }

  /**
   * Sample a random element from an array.
   * 
   * @param array - Array to sample from
   * @returns Random element from array
   */
  sample<T>(array: T[]): T {
    if (array.length === 0) {
      throw new Error("Cannot sample from empty array");
    }
    const index = this.randomInt(0, array.length);
    return array[index];
  }

  /**
   * Get current seed (for debugging/reproducibility).
   */
  getSeed(): number {
    return this.seed;
  }

  /**
   * Reset generator to a new seed.
   */
  reset(seed: number): void {
    this.seed = seed;
  }
}

