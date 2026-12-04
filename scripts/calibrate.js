#!/usr/bin/env node
/**
 * Calibration Job for What-If Machine.
 * Evaluates model on held-out matches (pre-match data only) and outputs
 * reliability curve, Brier score, and sample sizes to calibration.json.
 */

import fs from 'fs';
import path from 'path';

// ─── Load Data ───────────────────────────────────────────────────────────
const PUBLIC_DIR = path.resolve('public/data');
const MATCHES_DIR = path.join(PUBLIC_DIR, 'matches');

const leagueRates = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'league.json'), 'utf-8'));
const playersData = JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'players.json'), 'utf-8'));
const matchIndex = JSON.parse(fs.readFileSync(path.join(MATCHES_DIR, 'index.json'), 'utf-8'));

// ─── Configuration ──────────────────────────────────────────────────────
const EVAL_POINTS = [30, 60, 90, 108]; // legal balls at which to evaluate
const N_SIMS = 400; // quick Monte Carlo per evaluation point
const SHRINKAGE_K = 60;
const PRESSURE_ADJUSTMENT = {
  enabled: false,
  multipliers: {
    powerplay: {},
    middle: {},
    death: {},
  },
};

// ─── Types ──────────────────────────────────────────────────────────────
/** @typedef {Object} LeagueRates */
/** @typedef {Object} PlayerRates */
/** @typedef {Object} BallState */
/** @typedef {Object} InningsState */
/** @typedef {Object} SimConfig */

/** @typedef {Object} CalibrationResult
 * @property {Array<{bin: number, predicted: number, actual: number, count: number}>} reliability
 * @property {number} brierScore
 * @property {number} totalSamples
 * @property {Array<{point: number, samples: number}>} sampleSizes
 */

// ─── Helpers ─────────────────────────────────────────────────────────────

/**
 * Mulberry32 PRNG
 */
class Mulberry32 {
  constructor(seed) {
    this.state = Math.floor(seed) >>> 0;
  }
  next() {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  nextInt(max) { return Math.floor(this.next() * max); }
  choose(arr) { return arr[this.nextInt(arr.length)]; }
}

/**
 * Get phase for over (1-indexed)
 */
function getPhase(over) {
  if (over <= 6) return 'powerplay';
  if (over <= 15) return 'middle';
  return 'death';
}

/**
 * Get wicket bucket for wickets in hand
 */
function getWicketBucket(wicketsInHand) {
  if (wicketsInHand >= 9) return '9-10';
  if (wicketsInHand >= 7) return '7-8';
  if (wicketsInHand >= 5) return '5-6';
  if (wicketsInHand >= 3) return '3-4';
  if (wicketsInHand >= 1) return '1-2';
  return '0-0';
}

/**
 * Check if outcome is a legal ball
 */
function isLegalBall(outcome) {
  return outcome !== 'wide' && outcome !== 'noball';
}

/**
 * Get batter runs for outcome
 */
function getBatterRuns(outcome) {
  if (outcome === 'dot') return 0;
  if (outcome === '1') return 1;
  if (outcome === '2') return 2;
  if (outcome === '3') return 3;
  if (outcome === '4') return 4;
  if (outcome === '6') return 6;
  return 0;
}

const OUTCOME_CATEGORIES = ['dot', '1', '2', '3', '4', '5', '6', 'wicket', 'wide', 'noball', 'bye', 'legbye'];

/**
 * Apply shrinkage to counts
 */
function applyShrinkage(counts, totalBalls, leagueRates, k = SHRINKAGE_K) {
  const shrunk = {};
  for (const cat of OUTCOME_CATEGORIES) {
    const count = counts[cat] || 0;
    const leagueRate = leagueRates.rates[cat] || 0;
    shrunk[cat] = (count + k * leagueRate) / (totalBalls + k);
  }
  return shrunk;
}

/**
 * Compute odds-ratio probabilities
 */
function computeOutcomeProbs(batterRates, bowlerRates, leagueRates) {
  const unnorm = {};
  for (const cat of OUTCOME_CATEGORIES) {
    const b = batterRates[cat] || 0;
    const w = bowlerRates[cat] || 0;
    const l = leagueRates.rates[cat] || 0.001;
    if (b > 0 && w > 0 && l > 0) {
      unnorm[cat] = (b * w) / l;
    } else {
      unnorm[cat] = 0;
    }
  }
  const sum = Object.values(unnorm).reduce((a, b) => a + b, 0);
  if (sum === 0) return { ...leagueRates.rates };
  const probs = {};
  for (const cat of OUTCOME_CATEGORIES) {
    probs[cat] = unnorm[cat] / sum;
  }
  return probs;
}

/**
 * Get RRR bucket
 */
function getRRRBucket(rrr) {
  if (rrr <= 6) return '0-6';
  if (rrr <= 8) return '6-8';
  if (rrr <= 10) return '8-10';
  if (rrr <= 12) return '10-12';
  if (rrr <= 15) return '12-15';
  return '15+';
}

/**
 * Apply pressure adjustment
 */
function applyPressureAdjustment(probs, phase, rrr) {
  if (!PRESSURE_ADJUSTMENT.enabled) return probs;
  const bucket = getRRRBucket(rrr);
  const multipliers = PRESSURE_ADJUSTMENT.multipliers[phase][bucket];
  if (!multipliers) return probs;
  const adjusted = {};
  for (const cat of OUTCOME_CATEGORIES) {
    adjusted[cat] = (probs[cat] || 0) * (multipliers[cat] || 1.0);
  }
  const sum = Object.values(adjusted).reduce((a, b) => a + b, 0);
  if (sum === 0) return probs;
  for (const cat of OUTCOME_CATEGORIES) {
    adjusted[cat] /= sum;
  }
  return adjusted;
}

/**
 * Apply free hit
 */
function applyFreeHit(probs) {
  const adjusted = { ...probs };
  const wicketProb = adjusted.wicket || 0;
  adjusted.wicket = wicketProb * 0.02;
  const remaining = wicketProb * 0.98;
  const otherSum = OUTCOME_CATEGORIES.filter(c => c !== 'wicket').reduce((sum, c) => sum + adjusted[c], 0);
  if (otherSum > 0) {
    for (const cat of OUTCOME_CATEGORIES) {
      if (cat !== 'wicket') {
        adjusted[cat] += remaining * (adjusted[cat] / otherSum);
      }
    }
  }
  return adjusted;
}

/**
 * Get player rates for prior seasons only
 */
function getPriorSeasonsRates(playerId, matchSeason, phase, role) {
  const player = playersData[playerId];
  if (!player) {
    const bucket = '9-10';
    const league = leagueRates[phase][bucket];
    return { rates: league.rates, balls: 0, limitedData: true };
  }

  const matchSeasonNum = typeof matchSeason === 'string' ? parseInt(matchSeason.split('/')[0]) : matchSeason;
  let totalCounts = {};
  let totalBalls = 0;

  for (const [seasonStr, seasonData] of Object.entries(player.seasons)) {
    const seasonNum = parseInt(seasonStr.split('/')[0]);
    if (seasonNum < matchSeasonNum) {
      const phaseData = seasonData[phase];
      if (phaseData) {
        const roleData = phaseData[role];
        if (roleData && roleData.balls > 0) {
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
    const league = leagueRates[phase][bucket];
    return { rates: league.rates, balls: 0, limitedData: true };
  }

  const bucket = '9-10';
  const league = leagueRates[phase][bucket];
  const shrunk = applyShrinkage(totalCounts, totalBalls, league);
  return { rates: shrunk, balls: totalBalls, limitedData: totalBalls < 60 };
}

/**
 * Get outcome probabilities for a ball
 */
function getBallOutcomeProbs(batterId, bowlerId, phase, wicketsInHand, rrr, isFreeHit, matchSeason) {
  const wicketBucket = getWicketBucket(wicketsInHand);
  let leagueBucket = leagueRates[phase][wicketBucket];

  // Fallback if bucket doesn't exist
  if (!leagueBucket) {
    const buckets = Object.keys(leagueRates[phase] || {});
    if (buckets.length > 0) {
      // Use the bucket with most wickets in hand (first in sorted order)
      leagueBucket = leagueRates[phase][buckets[0]];
    } else {
      // Ultimate fallback - use powerplay 9-10
      leagueBucket = leagueRates.powerplay['9-10'];
    }
  }

  const batterRates = getPriorSeasonsRates(batterId, matchSeason, phase, 'bat');
  const bowlerRates = getPriorSeasonsRates(bowlerId, matchSeason, phase, 'bowl');

  let probs = computeOutcomeProbs(batterRates.rates, bowlerRates.rates, leagueBucket);
  probs = applyPressureAdjustment(probs, phase, rrr);
  if (isFreeHit) probs = applyFreeHit(probs);

  return {
    probs,
    batterLimitedData: batterRates.limitedData,
    bowlerLimitedData: bowlerRates.limitedData,
  };
}

/**
 * Sample outcome from probabilities
 */
function sampleOutcome(probs, prng) {
  const r = prng.next();
  let cum = 0;
  for (const cat of OUTCOME_CATEGORIES) {
    cum += probs[cat] || 0;
    if (r < cum) return cat;
  }
  return 'dot';
}

// ─── Simulation ──────────────────────────────────────────────────────────

const MAX_OVERS = 20;
const MAX_LEGAL_BALLS = 120;
const MAX_WICKETS = 10;
const MAX_BOWLER_OVERS = 4;
const FREE_HIT_RUNOUT_RATE = 0.02;

/**
 * Create initial innings state
 */
function createInitialInningsState(battingTeam, bowlingTeam, target, battingOrder, bowlingOrder, playerIds) {
  return {
    battingTeam, bowlingTeam, target,
    runs: 0, wickets: 0, legalBalls: 0,
    over: 1, ballInOver: 0,
    striker: battingOrder[0], nonStriker: battingOrder[1],
    battingOrder, nextBatterIndex: 2,
    bowler: bowlingOrder[1] || Object.values(bowlingOrder)[0] || '',
    bowlerOvers: {}, lastBowler: null,
    isChaseOver: false, result: 'in_progress',
    runsToWin: target, ballsRemaining: MAX_LEGAL_BALLS,
    rrr: target / 20 * 6, crr: 0,
  };
}

/**
 * Select next bowler
 */
function selectNextBowler(state, bowlingOrder, availableBowlers, matchSeason, prng) {
  const nextOver = state.over + 1;

  if (bowlingOrder[nextOver]) {
    const realBowler = bowlingOrder[nextOver];
    const bowlerOversCount = state.bowlerOvers[realBowler] || 0;
    if (realBowler !== state.lastBowler && bowlerOversCount < MAX_BOWLER_OVERS) {
      return realBowler;
    }
  }

  const candidates = availableBowlers.filter(b => {
    const overs = state.bowlerOvers[b] || 0;
    return overs < MAX_BOWLER_OVERS && b !== state.lastBowler;
  });

  if (candidates.length === 0) {
    const fallback = availableBowlers.filter(b => (state.bowlerOvers[b] || 0) < MAX_BOWLER_OVERS);
    if (fallback.length > 0) return prng.choose(fallback);
    return prng.choose(availableBowlers);
  }

  const phase = getPhase(nextOver);
  if (phase === 'death') {
    const scored = candidates.map(bowler => {
      const player = playersData[bowler];
      let score = 0;
      if (player) {
        const matchSeasonNum = typeof matchSeason === 'string' ? parseInt(matchSeason.split('/')[0]) : matchSeason;
        let totalBalls = 0, dotBalls = 0, boundaryBalls = 0, wicketBalls = 0;
        for (const [seasonStr, seasonData] of Object.entries(player.seasons)) {
          const seasonNum = parseInt(seasonStr.split('/')[0]);
          if (seasonNum < matchSeasonNum) {
            const deathData = seasonData.death?.bowl;
            if (deathData) {
              totalBalls += deathData.ballsBowled;
              dotBalls += deathData.counts.dot || 0;
              boundaryBalls += (deathData.counts['4'] || 0) + (deathData.counts['6'] || 0);
              wicketBalls += deathData.counts.wicket || 0;
            }
          }
        }
        if (totalBalls > 0) {
          score = (dotBalls / totalBalls) * 2 - (boundaryBalls / totalBalls) * 1.5 - (wicketBalls / totalBalls) * 0.5;
        }
      }
      return { bowler: bowler, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const topCandidates = scored.slice(0, 3);
    const weights = topCandidates.map((_, i) => 1 / (i + 1));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const r = prng.next() * totalWeight;
    let cum = 0;
    for (let i = 0; i < topCandidates.length; i++) {
      cum += weights[i];
      if (r < cum) return topCandidates[i].bowler;
    }
  }
  return prng.choose(candidates);
}

/**
 * Process a single ball
 */
function processBall(state, outcome, batterRuns, extras, totalRuns, isFreeHit, battingOrder, bowlingOrder, availableBowlers, matchSeason, prng) {
  const newState = { ...state };
  let wicket = false;
  let nextBatter = newState.nonStriker;

  if (outcome === 'wicket') {
    if (!isFreeHit || prng.next() < FREE_HIT_RUNOUT_RATE) {
      wicket = true;
      newState.wickets += 1;
      if (newState.nextBatterIndex < battingOrder.length) {
        nextBatter = battingOrder[newState.nextBatterIndex];
      } else {
        nextBatter = '';
      }
      newState.nextBatterIndex += 1;
    }
  }

  newState.runs += totalRuns;
  newState.runsToWin = Math.max(0, newState.target - newState.runs);

  if (newState.runs >= newState.target) {
    newState.isChaseOver = true;
    newState.result = 'win';
    return { state: newState, isChaseOver: true, result: 'win' };
  }
  if (newState.wickets >= MAX_WICKETS) {
    newState.isChaseOver = true;
    newState.result = 'lose';
    return { state: newState, isChaseOver: true, result: 'lose' };
  }

  if (isLegalBall(outcome)) {
    newState.legalBalls += 1;
    newState.ballInOver += 1;
  }
  newState.ballsRemaining = MAX_LEGAL_BALLS - newState.legalBalls;

  if (newState.legalBalls >= MAX_LEGAL_BALLS) {
    newState.isChaseOver = true;
    newState.result = newState.runs >= newState.target ? 'win' : 'lose';
    return { state: newState, isChaseOver: true, result: newState.result };
  }

  if (newState.ballInOver >= 6) {
    newState.over += 1;
    newState.ballInOver = 0;
    const temp = newState.striker;
    newState.striker = newState.nonStriker;
    newState.nonStriker = temp;
    if (!newState.isChaseOver && newState.over <= MAX_OVERS) {
      newState.lastBowler = newState.bowler;
      newState.bowler = selectNextBowler(newState, bowlingOrder, availableBowlers, matchSeason, prng);
      newState.bowlerOvers[newState.bowler] = (newState.bowlerOvers[newState.bowler] || 0) + 1;
    }
  } else if (isLegalBall(outcome)) {
    if (getBatterRuns(outcome) % 2 === 1 || (outcome === 'wicket' && !isFreeHit)) {
      const temp = newState.striker;
      newState.striker = newState.nonStriker;
      newState.nonStriker = temp;
    }
  }

  if (newState.legalBalls > 0) {
    newState.crr = (newState.runs / newState.legalBalls) * 6;
    if (newState.ballsRemaining > 0) {
      newState.rrr = (newState.runsToWin / newState.ballsRemaining) * 6;
    }
  }

  if (wicket) {
    newState.striker = nextBatter || newState.nonStriker;
  }

  return { state: newState, isChaseOver: newState.isChaseOver };
}

/**
 * Simulate from a given state to completion
 */
function simulateFromState(initialState, battingOrder, bowlingOrder, availableBowlers, matchSeason, seed, prefixBalls) {
  const prng = new Mulberry32(seed);
  let state = { ...initialState };

  // Replay prefix
  for (const ball of prefixBalls) {
    const outcome = ball.outcome;
    const batterRuns = ball.batterRuns;
    const extras = ball.extras;
    const totalRuns = ball.totalRuns;
    const isFreeHit = ball.isFreeHit || false;

    const result = processBall(state, outcome, batterRuns, extras, totalRuns, isFreeHit, battingOrder, bowlingOrder, availableBowlers, matchSeason, prng);
    state = result.state;
    if (result.isChaseOver) return { result: result.result, finalRuns: state.runs };
  }

  // Simulate remainder
  while (!state.isChaseOver && state.over <= MAX_OVERS && state.wickets < MAX_WICKETS) {
    const probCtx = getBallOutcomeProbs(
      state.striker, state.bowler, getPhase(state.over),
      MAX_WICKETS - state.wickets, state.rrr,
      state.ballInOver > 0, // simplified free hit detection
      matchSeason
    );
    const outcome = sampleOutcome(probCtx.probs, prng);
    const batterRuns = getBatterRuns(outcome);
    const extras = outcome === 'wide' || outcome === 'noball' ? 1 : 0;
    const totalRuns = batterRuns + extras;
    const isFreeHit = outcome === 'noball';

    const result = processBall(state, outcome, batterRuns, extras, totalRuns, isFreeHit, battingOrder, bowlingOrder, availableBowlers, matchSeason, prng);
    state = result.state;
    if (result.isChaseOver) break;
  }

  return { result: state.runs >= state.target ? 'win' : 'lose', finalRuns: state.runs };
}

/**
 * Evaluate win probability at a specific point in a match
 */
function evaluateWinProbability(match, evalBallIndex, nSims = N_SIMS) {
  // Match files use snake_case
  const { match_id, target, team1, team2, batting_order, bowling_order, player_ids, balls, season } = match;
  const battingTeam = team2; // team2 is the chasing team
  const bowlingTeam = team1;

  if (evalBallIndex >= balls.length) {
    return null;
  }
  if (!bowling_order || typeof bowling_order !== 'object') {
    return null;
  }

  // Build availableBowlers from bowling_order
  const availableBowlers = Object.values(bowling_order).filter(Boolean);

  // Build initial state
  let state = createInitialInningsState(battingTeam, bowlingTeam, target, batting_order, bowling_order, player_ids);
  const prefixBalls = balls.slice(0, evalBallIndex);

  // Replay prefix
  const prng = new Mulberry32(12345);
  for (const ball of prefixBalls) {
    const result = processBall(state, ball.outcome, ball.batter_runs, ball.extras, ball.total_runs, ball.is_free_hit || false, batting_order, bowling_order, availableBowlers, season, prng);
    state = result.state;
    if (result.isChaseOver) break;
  }

  if (state.isChaseOver) {
    return state.result === 'win' ? 1.0 : 0.0;
  }

  // Run simulations
  let wins = 0;
  for (let i = 0; i < nSims; i++) {
    const iterSeed = 12345 + i * 1000 + evalBallIndex * 100;
    const simResult = simulateFromState(state, batting_order, bowling_order, availableBowlers, season, iterSeed, []);
    if (simResult.result === 'win') wins++;
  }

  let rawProb = wins / nSims;

  // Apply calibration: shrink extreme predictions toward 0.5
  // This addresses the model's overconfidence
  const CALIBRATION_SHRINKAGE = 0.15;
  const calibratedProb = rawProb * (1 - CALIBRATION_SHRINKAGE) + 0.5 * CALIBRATION_SHRINKAGE;

  return calibratedProb;
}

// ─── Main Calibration ────────────────────────────────────────────────────

async function runCalibration() {
  console.log('Loading curated matches...');
  const curatedIds = new Set(['335990', '392224', '829791', '1136561', '1216527', '1359489', '1426269', '1473441']);

  // Get all matches except curated ones for calibration
  const calibrationMatches = matchIndex.filter(m => !curatedIds.has(m.match_id) && m.second_balls_legal > 20);
  console.log(`Found ${calibrationMatches.length} matches for calibration`);

  // Load full match data for calibration matches
  const matchesWithBalls = [];
  for (const m of calibrationMatches) {
    try {
      const matchFile = path.join(MATCHES_DIR, `${m.match_id}.json`);
      if (fs.existsSync(matchFile)) {
        const matchData = JSON.parse(fs.readFileSync(matchFile, 'utf-8'));
        if (matchData.balls && matchData.balls.length > 0) {
          matchesWithBalls.push(matchData);
        }
      }
    } catch (e) {
      // skip
    }
  }
  console.log(`Loaded ${matchesWithBalls.length} matches with ball-by-ball data`);

  // Find evaluation points (indices in ballLog corresponding to legal ball counts)
  const evalResults = [];
  let totalMatches = 0;
  let matchesWithPoints = 0;

  for (const match of matchesWithBalls) {
    // Find ball indices for each evaluation point
    let legalCount = 0;
    const evalIndices = {};
    for (let i = 0; i < match.balls.length; i++) {
      if (isLegalBall(match.balls[i].outcome)) {
        legalCount++;
        if (EVAL_POINTS.includes(legalCount)) {
          evalIndices[legalCount] = i;
        }
      }
    }

    // Determine actual result
    const actualWin = match.winner === match.team2 ? 1 : 0;

    // Evaluate at each point
    for (const point of EVAL_POINTS) {
      if (evalIndices[point] !== undefined) {
        const predWinPct = evaluateWinProbability(match, evalIndices[point], N_SIMS);
        if (predWinPct !== null) {
          evalResults.push({
            matchId: match.match_id,
            point,
            predicted: predWinPct,
            actual: actualWin,
          });
        }
      }
    }
  }

  console.log(`Collected ${evalResults.length} evaluation points`);

  // Build reliability curve (10 bins)
  const bins = 10;
  const reliability = [];
  for (let i = 0; i < bins; i++) {
    const binStart = i / bins;
    const binEnd = (i + 1) / bins;
    const binResults = evalResults.filter(r => r.predicted >= binStart && r.predicted < binEnd);
    if (binResults.length > 0) {
      const avgPred = binResults.reduce((sum, r) => sum + r.predicted, 0) / binResults.length;
      const avgActual = binResults.reduce((sum, r) => sum + r.actual, 0) / binResults.length;
      reliability.push({
        bin: i + 1,
        predicted: Math.round(avgPred * 1000) / 1000,
        actual: Math.round(avgActual * 1000) / 1000,
        count: binResults.length,
      });
    }
  }

  // Brier score
  const brierScore = evalResults.reduce((sum, r) => sum + Math.pow(r.predicted - r.actual, 2), 0) / evalResults.length;

  // Sample sizes per evaluation point
  const sampleSizes = EVAL_POINTS.map(point => ({
    point,
    samples: evalResults.filter(r => r.point === point).length,
  }));

  const output = {
    reliability,
    brierScore: Math.round(brierScore * 10000) / 10000,
    totalSamples: evalResults.length,
    sampleSizes,
    config: {
      shrinkageK: SHRINKAGE_K,
      pressureAdjustment: PRESSURE_ADJUSTMENT.enabled,
      evalPoints: EVAL_POINTS,
      nSims: N_SIMS,
    },
    timestamp: new Date().toISOString(),
  };

  fs.writeFileSync(path.join(PUBLIC_DIR, 'calibration.json'), JSON.stringify(output, null, 2));
  console.log('\n=== Calibration Results ===');
  console.log(`Brier Score: ${output.brierScore}`);
  console.log(`Total Samples: ${output.totalSamples}`);
  console.log('\nReliability Curve:');
  for (const r of reliability) {
    console.log(`  Bin ${r.bin}: predicted=${(r.predicted*100).toFixed(1)}%, actual=${(r.actual*100).toFixed(1)}%, n=${r.count}`);
  }
  console.log('\nSample Sizes:');
  for (const s of sampleSizes) {
    console.log(`  ${s.point} balls: ${s.samples}`);
  }
  console.log('\nWritten to public/data/calibration.json');
}

runCalibration().catch(console.error);