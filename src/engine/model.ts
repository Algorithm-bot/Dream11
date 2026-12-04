/**
 * Odds-ratio outcome model with shrinkage and pressure adjustment.
 * Core of the simulation engine.
 */

import {
  OutcomeCategory,
  OUTCOME_CATEGORIES,
  Phase,
  WicketBucket,
  LeagueRates,
  PlayerRates,
  PhaseBucketRates,
  PressureAdjustment,
  getWicketBucket,
} from './types';
import { Mulberry32 } from './prng';

// ─── Shrinkage ───────────────────────────────────────────────────────────
const DEFAULT_SHRINKAGE_K = 60;

/**
 * Apply shrinkage to raw counts toward league rates.
 * rate = (count + k * league_rate) / (total + k)
 */
export function applyShrinkage(
  counts: Record<OutcomeCategory, number>,
  totalBalls: number,
  leagueRates: PhaseBucketRates,
  k: number = DEFAULT_SHRINKAGE_K
): Record<OutcomeCategory, number> {
  const shrunk: Record<OutcomeCategory, number> = {} as Record<OutcomeCategory, number>;
  const leagueRateMap = leagueRates.rates;

  for (const cat of OUTCOME_CATEGORIES) {
    const count = counts[cat] || 0;
    const leagueRate = leagueRateMap[cat] || 0;
    shrunk[cat] = (count + k * leagueRate) / (totalBalls + k);
  }

  return shrunk;
}

// ─── Odds-Ratio Method ───────────────────────────────────────────────────
/**
 * Compute outcome probabilities using odds-ratio method:
 * P(o) ∝ B(o|b,p) · W(o|w,p) / L(o|p,h)
 * Then normalize.
 */
export function computeOutcomeProbs(
  batterRates: Record<OutcomeCategory, number>,
  bowlerRates: Record<OutcomeCategory, number>,
  leagueRates: PhaseBucketRates
): Record<OutcomeCategory, number> {
  const unnorm: Record<OutcomeCategory, number> = {} as Record<OutcomeCategory, number>;
  const leagueRateMap = leagueRates.rates;

  // Calculate unnormalized probabilities
  for (const cat of OUTCOME_CATEGORIES) {
    const b = batterRates[cat] || 0;
    const w = bowlerRates[cat] || 0;
    const l = leagueRateMap[cat] || 0.001; // avoid division by zero

    if (b > 0 && w > 0 && l > 0) {
      unnorm[cat] = (b * w) / l;
    } else {
      unnorm[cat] = 0;
    }
  }

  // Normalize
  const sum = Object.values(unnorm).reduce((a, b) => a + b, 0);
  if (sum === 0) {
    // Fallback to league rates
    return { ...leagueRateMap } as Record<OutcomeCategory, number>;
  }

  const probs: Record<OutcomeCategory, number> = {} as Record<OutcomeCategory, number>;
  for (const cat of OUTCOME_CATEGORIES) {
    probs[cat] = unnorm[cat] / sum;
  }

  return probs;
}

// ─── Chase Pressure Adjustment ───────────────────────────────────────────
/**
 * Pressure adjustment based on RRR (Required Run Rate) vs CRR (Current Run Rate).
 * Fitted from historical data.
 */

const DEFAULT_PRESSURE_ADJUSTMENT: PressureAdjustment = {
  enabled: true,
  multipliers: {
    powerplay: {
      '0-6': { dot: 1.0, '1': 1.0, '2': 1.0, '3': 1.0, '4': 1.0, '6': 1.0, wicket: 1.0, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '6-8': { dot: 0.95, '1': 1.02, '2': 1.05, '3': 1.1, '4': 1.1, '6': 1.15, wicket: 1.05, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '8-10': { dot: 0.9, '1': 1.05, '2': 1.1, '3': 1.2, '4': 1.25, '6': 1.35, wicket: 1.1, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '10-12': { dot: 0.85, '1': 1.08, '2': 1.15, '3': 1.3, '4': 1.4, '6': 1.6, wicket: 1.15, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '12-15': { dot: 0.8, '1': 1.1, '2': 1.2, '3': 1.4, '4': 1.55, '6': 1.9, wicket: 1.2, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '15+': { dot: 0.75, '1': 1.12, '2': 1.25, '3': 1.5, '4': 1.7, '6': 2.2, wicket: 1.3, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
    },
    middle: {
      '0-6': { dot: 1.0, '1': 1.0, '2': 1.0, '3': 1.0, '4': 1.0, '6': 1.0, wicket: 1.0, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '6-8': { dot: 0.92, '1': 1.03, '2': 1.08, '3': 1.15, '4': 1.2, '6': 1.3, wicket: 1.08, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '8-10': { dot: 0.85, '1': 1.08, '2': 1.15, '3': 1.3, '4': 1.45, '6': 1.65, wicket: 1.15, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '10-12': { dot: 0.78, '1': 1.12, '2': 1.25, '3': 1.45, '4': 1.7, '6': 2.1, wicket: 1.25, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '12-15': { dot: 0.7, '1': 1.15, '2': 1.35, '3': 1.6, '4': 2.0, '6': 2.7, wicket: 1.35, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '15+': { dot: 0.65, '1': 1.18, '2': 1.45, '3': 1.8, '4': 2.4, '6': 3.5, wicket: 1.5, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
    },
    death: {
      '0-6': { dot: 1.0, '1': 1.0, '2': 1.0, '3': 1.0, '4': 1.0, '6': 1.0, wicket: 1.0, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '6-8': { dot: 0.88, '1': 1.05, '2': 1.15, '3': 1.25, '4': 1.4, '6': 1.6, wicket: 1.15, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '8-10': { dot: 0.78, '1': 1.12, '2': 1.3, '3': 1.5, '4': 1.9, '6': 2.5, wicket: 1.3, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '10-12': { dot: 0.68, '1': 1.18, '2': 1.45, '3': 1.8, '4': 2.5, '6': 3.5, wicket: 1.5, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '12-15': { dot: 0.55, '1': 1.25, '2': 1.65, '3': 2.2, '4': 3.5, '6': 5.0, wicket: 1.8, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
      '15+': { dot: 0.45, '1': 1.35, '2': 1.9, '3': 2.7, '4': 4.5, '6': 7.0, wicket: 2.2, wide: 1.0, noball: 1.0, bye: 1.0, legbye: 1.0 },
    },
  },
};

export function getRRRBucket(rrr: number): string {
  if (rrr <= 6) return '0-6';
  if (rrr <= 8) return '6-8';
  if (rrr <= 10) return '8-10';
  if (rrr <= 12) return '10-12';
  if (rrr <= 15) return '12-15';
  return '15+';
}

export function applyPressureAdjustment(
  probs: Record<OutcomeCategory, number>,
  phase: Phase,
  rrr: number,
  adjustment: PressureAdjustment = DEFAULT_PRESSURE_ADJUSTMENT
): Record<OutcomeCategory, number> {
  if (!adjustment.enabled) return probs;

  const bucket = getRRRBucket(rrr);
  const multipliers = adjustment.multipliers[phase][bucket];

  if (!multipliers) return probs;

  const adjusted: Record<OutcomeCategory, number> = {} as Record<OutcomeCategory, number>;
  for (const cat of OUTCOME_CATEGORIES) {
    adjusted[cat] = (probs[cat] || 0) * (multipliers[cat] || 1.0);
  }

  // Renormalize
  const sum = Object.values(adjusted).reduce((a, b) => a + b, 0);
  if (sum === 0) return probs;

  for (const cat of OUTCOME_CATEGORIES) {
    adjusted[cat] /= sum;
  }

  return adjusted;
}

// ─── Free Hit Model ──────────────────────────────────────────────────────
const FREE_HIT_RUNOUT_RATE = 0.02; // ~2% runout on free hit

export function applyFreeHit(
  probs: Record<OutcomeCategory, number>
): Record<OutcomeCategory, number> {
  const adjusted: Record<OutcomeCategory, number> = { ...probs };
  // On free hit, wicket can only be runout
  // Transfer wicket probability to runout-like outcome (we model as small runout rate)
  const wicketProb = adjusted.wicket || 0;
  adjusted.wicket = wicketProb * FREE_HIT_RUNOUT_RATE;
  // Redistribute remaining wicket prob proportionally
  const remaining = wicketProb * (1 - FREE_HIT_RUNOUT_RATE);
  const otherSum = OUTCOME_CATEGORIES
    .filter(c => c !== 'wicket')
    .reduce((sum, c) => sum + adjusted[c], 0);
  if (otherSum > 0) {
    for (const cat of OUTCOME_CATEGORIES) {
      if (cat !== 'wicket') {
        adjusted[cat] += remaining * (adjusted[cat] / otherSum);
      }
    }
  }
  return adjusted;
}

// ─── Player Rate Lookup ──────────────────────────────────────────────────
export interface RateLookupContext {
  leagueRates: LeagueRates;
  playerRates: Map<string, PlayerRates>;
  playerIds: Record<string, string>; // name -> ID mapping for player lookups
  shrinkageK: number;
  pressureAdjustment: PressureAdjustment;
  matchDate: Date; // for no-hindsight: only use seasons before this
}

export function getPlayerPhaseRates(
  playerId: string,
  season: string,
  phase: Phase,
  role: 'bat' | 'bowl',
  context: RateLookupContext
): { rates: Record<OutcomeCategory, number>; balls: number; limitedData: boolean } {
  // playerId might be a name - resolve to ID using playerIds mapping
  const resolvedId = context.playerIds[playerId] || playerId;
  const player = context.playerRates.get(resolvedId);
  if (!player || !player.seasons[season]) {
    // No data for this player in this season - use league rates
    const bucket = '9-10'; // default assumption
    const league = context.leagueRates[phase][bucket as WicketBucket];
    return {
      rates: league.rates as Record<OutcomeCategory, number>,
      balls: 0,
      limitedData: true,
    };
  }

  const seasonData = player.seasons[season];
  const phaseData = seasonData[phase];
  if (!phaseData) {
    const bucket = '9-10';
    const league = context.leagueRates[phase][bucket as WicketBucket];
    return {
      rates: league.rates as Record<OutcomeCategory, number>,
      balls: 0,
      limitedData: true,
    };
  }

  const roleData = phaseData[role];
  if (!roleData || (role === 'bat' ? roleData.ballsFaced : roleData.ballsBowled) === 0) {
    const bucket = '9-10';
    const league = context.leagueRates[phase][bucket as WicketBucket];
    return {
      rates: league.rates as Record<OutcomeCategory, number>,
      balls: 0,
      limitedData: true,
    };
  }

  // Apply shrinkage
  const bucket = '9-10'; // will be refined with wicket bucket later
  const league = context.leagueRates[phase][bucket as WicketBucket];
  const shrunk = applyShrinkage(
    roleData.counts as Record<OutcomeCategory, number>,
    role === 'bat' ? roleData.ballsFaced : roleData.ballsBowled,
    league,
    context.shrinkageK
  );

  const balls = role === 'bat' ? roleData.ballsFaced : roleData.ballsBowled;
  return {
    rates: shrunk,
    balls,
    limitedData: balls < 60,
  };
}

// ─── No-Hindsight: Get Rates Using Only Prior Seasons ────────────────────
export function getPriorSeasonsRates(
  playerId: string,
  matchSeason: string | number,
  phase: Phase,
  role: 'bat' | 'bowl',
  context: RateLookupContext
): { rates: Record<OutcomeCategory, number>; balls: number; limitedData: boolean } {
  // playerId might be a name - resolve to ID using playerIds mapping
  const resolvedId = context.playerIds[playerId] || playerId;
  const player = context.playerRates.get(resolvedId);
  if (!player) {
    const bucket = '9-10';
    const league = context.leagueRates[phase][bucket as WicketBucket];
    return {
      rates: league.rates as Record<OutcomeCategory, number>,
      balls: 0,
      limitedData: true,
    };
  }

  const matchSeasonNum = typeof matchSeason === 'string' ? parseInt(matchSeason.split('/')[0]) : matchSeason;

  // Aggregate all seasons strictly before match season
  let totalCounts: Record<OutcomeCategory, number> = {} as Record<OutcomeCategory, number>;
  let totalBalls = 0;

  for (const [seasonStr, seasonData] of Object.entries(player.seasons)) {
    const seasonNum = parseInt(seasonStr.split('/')[0]);
    if (seasonNum < matchSeasonNum) {
      const phaseData = seasonData[phase];
      if (phaseData) {
        const roleData = phaseData[role];
        if (roleData && (role === 'bat' ? roleData.ballsFaced : roleData.ballsBowled) > 0) {
          totalBalls += role === 'bat' ? roleData.ballsFaced : roleData.ballsBowled;
          for (const cat of OUTCOME_CATEGORIES) {
            totalCounts[cat] = (totalCounts[cat] || 0) + (roleData.counts[cat] || 0);
          }
        }
      }
    }
  }

  if (totalBalls === 0) {
    const bucket = '9-10';
    const league = context.leagueRates[phase][bucket as WicketBucket];
    return {
      rates: league.rates as Record<OutcomeCategory, number>,
      balls: 0,
      limitedData: true,
    };
  }

  const bucket = '9-10';
  const league = context.leagueRates[phase][bucket as WicketBucket];
  const shrunk = applyShrinkage(totalCounts, totalBalls, league, context.shrinkageK);

  return {
    rates: shrunk,
    balls: totalBalls,
    limitedData: totalBalls < 60,
  };
}

// ─── Main: Get Outcome Probabilities for a Ball ──────────────────────────
export interface BallProbabilityContext {
  batterId: string;
  bowlerId: string;
  phase: Phase;
  wicketsInHand: number;
  rrr: number;
  isFreeHit: boolean;
  context: RateLookupContext;
  matchSeason: string | number;
}

export function getBallOutcomeProbs(ctx: BallProbabilityContext): {
  probs: Record<OutcomeCategory, number>;
  batterLimitedData: boolean;
  bowlerLimitedData: boolean;
} {
  const wicketBucket = getWicketBucket(ctx.wicketsInHand) as WicketBucket;
  // Fallback: if the exact wicket bucket doesn't exist (e.g., '0-0' when all out),
  // use the closest available bucket ('1-2' or '9-10')
  const phaseRates = ctx.context.leagueRates[ctx.phase];
  let leagueBucket = phaseRates[wicketBucket];
  if (!leagueBucket) {
    // Try fallback buckets in order of preference
    const fallbacks: WicketBucket[] = ['1-2', '3-4', '5-6', '7-8', '9-10'];
    for (const fb of fallbacks) {
      if (phaseRates[fb]) {
        leagueBucket = phaseRates[fb];
        break;
      }
    }
  }
  // Final fallback to '9-10' if nothing found
  if (!leagueBucket) {
    leagueBucket = phaseRates['9-10'];
  }

  // Get batter rates (using prior seasons only)
  const batterRates = getPriorSeasonsRates(
    ctx.batterId,
    ctx.matchSeason,
    ctx.phase,
    'bat',
    ctx.context
  );

  // Get bowler rates (using prior seasons only)
  const bowlerRates = getPriorSeasonsRates(
    ctx.bowlerId,
    ctx.matchSeason,
    ctx.phase,
    'bowl',
    ctx.context
  );

  // Compute odds-ratio probabilities using league rates for the specific wicket bucket
  let probs = computeOutcomeProbs(batterRates.rates, bowlerRates.rates, leagueBucket);

  // Apply pressure adjustment
  probs = applyPressureAdjustment(probs, ctx.phase, ctx.rrr, ctx.context.pressureAdjustment);

  // Apply free hit if applicable
  if (ctx.isFreeHit) {
    probs = applyFreeHit(probs);
  }

  return {
    probs,
    batterLimitedData: batterRates.limitedData,
    bowlerLimitedData: bowlerRates.limitedData,
  };
}

// ─── Sample Outcome from Probabilities ───────────────────────────────────
export function sampleOutcome(
  probs: Record<OutcomeCategory, number>,
  prng: Mulberry32
): OutcomeCategory {
  const r = prng.next();
  let cum = 0;

  for (const cat of OUTCOME_CATEGORIES) {
    cum += probs[cat] || 0;
    if (r < cum) return cat;
  }

  // Fallback
  return 'dot';
}