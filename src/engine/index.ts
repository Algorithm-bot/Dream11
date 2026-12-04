/**
 * What-If Machine Simulation Engine - Public API
 */

export * from './types';
export * from './prng';
export * from './model';
// Re-export simulation functions (types come from './types' to avoid duplicates)
export {
  createInitialInningsState,
  selectNextBowler,
  processBall,
  simulateRemainder,
  simulateMatch,
} from './simulate';
export type { SimulateRemainderOptions, BallResult } from './simulate';