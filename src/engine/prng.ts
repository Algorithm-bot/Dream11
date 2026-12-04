/**
 * Mulberry32 - fast, simple seeded PRNG.
 * Returns float in [0, 1). Deterministic for same seed.
 */

export class Mulberry32 {
  private state: number;

  constructor(seed: number) {
    // Ensure seed is a valid 32-bit integer
    this.state = Math.floor(seed) >>> 0;
  }

  /** Returns random float in [0, 1) */
  next(): number {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns random integer in [0, max) */
  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }

  /** Returns random element from array */
  choose<T>(arr: T[]): T {
    return arr[this.nextInt(arr.length)];
  }

  /** Returns random boolean with given probability */
  nextBoolean(prob: number): boolean {
    return this.next() < prob;
  }

  /** Get current state (for checkpointing) */
  getState(): number {
    return this.state;
  }

  /** Set state (for restoring) */
  setState(state: number): void {
    this.state = state >>> 0;
  }

  /** Clone PRNG with same state */
  clone(): Mulberry32 {
    const prng = new Mulberry32(0);
    prng.setState(this.state);
    return prng;
  }
}

/**
 * Xoshiro128** - higher quality PRNG for production use.
 * Better statistical properties, slightly slower.
 */
export class Xoshiro128StarStar {
  private s: [number, number, number, number];

  constructor(seed: number) {
    // SplitMix64 to generate 4 32-bit seeds from one
    let z = (seed + 0x9E3779B97F4A7C15) >>> 0;
    this.s = [
      (z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9) >>> 0,
      (z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9) >>> 0,
      (z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9) >>> 0,
      (z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9) >>> 0,
    ];
  }

  private rotl(x: number, k: number): number {
    return (x << k) | (x >>> (32 - k));
  }

  next(): number {
    const result = (this.rotl(this.s[1] * 5, 7) * 9) >>> 0;
    const t = this.s[1] << 9;

    this.s[2] ^= this.s[0];
    this.s[3] ^= this.s[1];
    this.s[1] ^= this.s[2];
    this.s[0] ^= this.s[3];

    this.s[2] ^= t;
    this.s[3] = this.rotl(this.s[3], 11);

    return result / 4294967296;
  }

  nextInt(max: number): number {
    return Math.floor(this.next() * max);
  }

  choose<T>(arr: T[]): T {
    return arr[this.nextInt(arr.length)];
  }

  nextBoolean(prob: number): boolean {
    return this.next() < prob;
  }
}

// Default export - use Mulberry32 for speed
export const PRNG = Mulberry32;