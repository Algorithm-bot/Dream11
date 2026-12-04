/**
 * Match simulation mechanics - pure TypeScript implementation.
 * Handles innings state, batting/bowling rules, and Monte Carlo simulation.
 */

import {
  OutcomeCategory,
  BallState,
  InningsState,
  Edit,
  SimResult,
  LeagueRates,
  PlayerRates,
  PressureAdjustment,
  FullSimOptions,
  PlayerSeasonRates,
  getPhase,
  isLegalBall,
  getBatterRuns,
} from './types';
import { Mulberry32 } from './prng';
import {
  getBallOutcomeProbs,
  sampleOutcome,
} from './model';

// ─── Constants ───────────────────────────────────────────────────────────
const MAX_OVERS = 20;
const MAX_LEGAL_BALLS = 120;
const MAX_WICKETS = 10;
const MAX_BOWLER_OVERS = 4;
const FREE_HIT_RUNOUT_RATE = 0.02;

// ─── Initial Innings State ──────────────────────────────────────────────
export function createInitialInningsState(
  battingTeam: string,
  bowlingTeam: string,
  target: number,
  battingOrder: string[],
  bowlingOrder: Record<number, string> // over -> bowler
): InningsState {
  // First two batters
  const striker = battingOrder[0];
  const nonStriker = battingOrder[1];
  const nextBatterIndex = 2;

  // Bowler for over 1
  const bowler = bowlingOrder[1] || Object.values(bowlingOrder)[0] || '';

  return {
    battingTeam,
    bowlingTeam,
    target,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    over: 1,
    ballInOver: 0,
    striker,
    nonStriker,
    battingOrder,
    nextBatterIndex,
    bowler,
    bowlerOvers: {},
    lastBowler: null,
    isChaseOver: false,
    result: 'in_progress',
    runsToWin: target,
    ballsRemaining: MAX_LEGAL_BALLS,
    rrr: target / 20 * 6, // initial RRR
    crr: 0,
    pressureBucket: 0,
  };
}

// ─── Select Next Bowler ─────────────────────────────────────────────────
export function selectNextBowler(
  state: InningsState,
  bowlingOrder: Record<number, string>,
  availableBowlers: string[],
  playerRates: Map<string, PlayerRates>,
  playerIds: Record<string, string>,
  matchSeason: string | number,
  prng: Mulberry32
): string {
  const nextOver = state.over + 1;

  // Try real bowling order first
  if (bowlingOrder[nextOver]) {
    const realBowler = bowlingOrder[nextOver];
    // Check if legal (not consecutive, under 4 overs)
    const bowlerOversCount = state.bowlerOvers[realBowler] || 0;
    if (realBowler !== state.lastBowler && bowlerOversCount < MAX_BOWLER_OVERS) {
      return realBowler;
    }
  }

  // Heuristic: choose from available bowlers
  const candidates = availableBowlers.filter(b => {
    const overs = state.bowlerOvers[b] || 0;
    return overs < MAX_BOWLER_OVERS && b !== state.lastBowler;
  });

  if (candidates.length === 0) {
    // Emergency: anyone who hasn't bowled 4 overs
    const fallback = availableBowlers.filter(b => (state.bowlerOvers[b] || 0) < MAX_BOWLER_OVERS);
    if (fallback.length > 0) return prng.choose(fallback);
    // Last resort: anyone
    return prng.choose(availableBowlers);
  }

  // In death overs, prefer bowlers with good death economy
  const phase = getPhase(nextOver);
  if (phase === 'death') {
    // Score bowlers by death phase bowling rates (lower wicket/boundary rates = better)
    const scored = candidates.map(bowler => {
      const resolvedId = playerIds[bowler] || bowler;
      const player = playerRates.get(resolvedId);
      let score = 0;
      if (player) {
        // Aggregate death overs bowling across prior seasons
        const matchSeasonNum = typeof matchSeason === 'string' ? parseInt(matchSeason.split('/')[0]) : matchSeason;
        let totalBalls = 0;
        let dotBalls = 0;
        let boundaryBalls = 0;
        let wicketBalls = 0;

        for (const [seasonStr, seasonData] of Object.entries(player.seasons)) {
          const seasonNum = parseInt(seasonStr.split('/')[0]);
          if (seasonNum < matchSeasonNum) {
            const deathData = (seasonData as PlayerSeasonRates).death?.bowl;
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

    // Sort by score descending, add some randomness
    scored.sort((a, b) => b.score - a.score);
    // Pick from top 3 with weighted probability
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

  // Default: random from candidates
  return prng.choose(candidates);
}

// ─── Process Single Ball ────────────────────────────────────────────────
export interface BallResult {
  state: InningsState;
  ball: BallState;
  isChaseOver: boolean;
  result?: 'win' | 'lose';
}

export function processBall(
  state: InningsState,
  outcome: OutcomeCategory,
  batterRuns: number,
  extras: number,
  totalRuns: number,
  isFreeHit: boolean,
  battingOrder: string[],
  bowlingOrder: Record<number, string>,
  availableBowlers: string[],
  playerRates: Map<string, PlayerRates>,
  playerIds: Record<string, string>,
  matchSeason: string | number,
  prng: Mulberry32
): BallResult {
  const newState = { ...state };
  let wicket = false;
  let wicketKind: string | undefined;
  let playerOut: string | undefined;
  let fielders: string[] | undefined;
  let nextBatter = newState.nonStriker;

  // Handle wicket
  if (outcome === 'wicket') {
    if (!isFreeHit || prng.nextBoolean(FREE_HIT_RUNOUT_RATE)) {
      wicket = true;
      wicketKind = 'caught'; // simplified
      playerOut = newState.striker;
      newState.wickets += 1;

      // Next batter comes in (use current index, then increment for next wicket)
      if (newState.nextBatterIndex < battingOrder.length) {
        nextBatter = battingOrder[newState.nextBatterIndex];
      } else {
        nextBatter = ''; // all out
      }
      newState.nextBatterIndex += 1;
    } else {
      // Free hit runout - treat as dot but striker changes if odd runs
      // (handled below)
    }
  }

  // Update runs
  newState.runs += totalRuns;
  newState.runsToWin = Math.max(0, newState.target - newState.runs);

  // Check win condition
  if (newState.runs >= newState.target) {
    newState.isChaseOver = true;
    newState.result = 'win';
    return {
      state: newState,
      ball: createBallRecord(state, outcome, batterRuns, extras, totalRuns, wicket, wicketKind, playerOut, fielders, isFreeHit),
      isChaseOver: true,
      result: 'win',
    };
  }

  // Check all out
  if (newState.wickets >= MAX_WICKETS) {
    newState.isChaseOver = true;
    newState.result = 'lose';
    return {
      state: newState,
      ball: createBallRecord(state, outcome, batterRuns, extras, totalRuns, wicket, wicketKind, playerOut, fielders, isFreeHit),
      isChaseOver: true,
      result: 'lose',
    };
  }

  // Check overs complete
  if (isLegalBall(outcome)) {
    newState.legalBalls += 1;
    newState.ballInOver += 1;
  }

  newState.ballsRemaining = MAX_LEGAL_BALLS - newState.legalBalls;

  if (newState.legalBalls >= MAX_LEGAL_BALLS) {
    newState.isChaseOver = true;
    newState.result = newState.runs >= newState.target ? 'win' : 'lose';
    return {
      state: newState,
      ball: createBallRecord(state, outcome, batterRuns, extras, totalRuns, wicket, wicketKind, playerOut, fielders, isFreeHit),
      isChaseOver: true,
      result: newState.result,
    };
  }

  // Handle over completion
  if (newState.ballInOver >= 6) {
    newState.over += 1;
    newState.ballInOver = 0;

    // Swap striker/non-striker at end of over
    const temp = newState.striker;
    newState.striker = newState.nonStriker;
    newState.nonStriker = temp;

    // Select next bowler
    if (!newState.isChaseOver && newState.over <= MAX_OVERS) {
      newState.lastBowler = newState.bowler;
      newState.bowler = selectNextBowler(
        newState, bowlingOrder, availableBowlers,
        playerRates, playerIds, matchSeason, prng
      );
      newState.bowlerOvers[newState.bowler] = (newState.bowlerOvers[newState.bowler] || 0) + 1;
    }
  } else if (isLegalBall(outcome)) {
    // Rotate strike on odd runs (for legal balls only)
    if (getBatterRuns(outcome) % 2 === 1 || (outcome === 'wicket' && !isFreeHit)) {
      const temp = newState.striker;
      newState.striker = newState.nonStriker;
      newState.nonStriker = temp;
    }
  }

  // Update RRR and CRR
  if (newState.legalBalls > 0) {
    newState.crr = (newState.runs / newState.legalBalls) * 6;
    if (newState.ballsRemaining > 0) {
      newState.rrr = (newState.runsToWin / newState.ballsRemaining) * 6;
    }
  }

  // Set next striker if wicket fell
  if (wicket) {
    newState.striker = nextBatter || newState.nonStriker;
  }

  return {
    state: newState,
    ball: createBallRecord(state, outcome, batterRuns, extras, totalRuns, wicket, wicketKind, playerOut, fielders, isFreeHit),
    isChaseOver: newState.isChaseOver,
  };
}

function createBallRecord(
  state: InningsState,
  outcome: OutcomeCategory,
  batterRuns: number,
  extras: number,
  totalRuns: number,
  wicket: boolean,
  wicketKind: string | undefined,
  playerOut: string | undefined,
  fielders: string[] | undefined,
  isFreeHit: boolean
): BallState {
  return {
    over: state.over,
    ball: state.ballInOver + (isLegalBall(outcome) ? 1 : 0),
    actualDelivery: `${state.over}.${state.ballInOver + 1}`,
    batter: state.striker,
    bowler: state.bowler,
    nonStriker: state.nonStriker,
    outcome,
    batterRuns,
    extras,
    totalRuns,
    wicket,
    wicketKind,
    playerOut,
    fielders,
    isFreeHit,
  };
}

// ─── Simulate Single Innings (Remainder) ────────────────────────────────
export interface SimulateRemainderOptions {
  initialState: InningsState;
  battingOrder: string[];
  bowlingOrder: Record<number, string>;
  availableBowlers: string[];
  leagueRates: LeagueRates;
  playerRates: Map<string, PlayerRates>;
  playerIds: Record<string, string>; // name -> ID mapping for player lookups
  pressureAdjustment: PressureAdjustment;
  matchSeason: string | number;
  seed: number;
  prefixBalls?: BallState[]; // fixed prefix balls to replay
  edits?: Edit[]; // counterfactual edits to apply
}

export function simulateRemainder(
  options: SimulateRemainderOptions
): { result: 'win' | 'lose'; finalRuns: number; finalWickets: number; ballLog: BallState[] } {
  const {
    initialState,
    battingOrder,
    bowlingOrder,
    availableBowlers,
    leagueRates,
    playerRates,
    playerIds,
    pressureAdjustment,
    matchSeason,
    seed,
    prefixBalls = [],
    edits = [],
  } = options;

  const prng = new Mulberry32(seed);
  let state = { ...initialState };
  const ballLog: BallState[] = [];

  // Replay prefix balls
  for (const prefixBall of prefixBalls) {
    // Apply any edit that affects this ball
    const edit = edits.find(e =>
      e.type === 'change_ball' && e.over === prefixBall.over && e.ball === prefixBall.ball
      || e.type === 'reprieve' && e.over === prefixBall.over && e.ball === prefixBall.ball
      || e.type === 'add_wicket' && e.over === prefixBall.over && e.ball === prefixBall.ball
    );

    let outcome = prefixBall.outcome;
    let batterRuns = prefixBall.batterRuns;
    let extras = prefixBall.extras;
    let totalRuns = prefixBall.totalRuns;
    let isFreeHit = prefixBall.isFreeHit || false;

    if (edit) {
      if (edit.type === 'change_ball') {
        outcome = edit.newOutcome;
        batterRuns = getBatterRuns(outcome);
        extras = edit.runs ?? (outcome === 'wide' || outcome === 'noball' ? 1 : 0);
        totalRuns = batterRuns + extras;
      } else if (edit.type === 'reprieve') {
        outcome = edit.runsInstead > 0 ? String(edit.runsInstead) as OutcomeCategory : 'dot';
        batterRuns = edit.runsInstead;
        extras = 0;
        totalRuns = edit.runsInstead;
      } else if (edit.type === 'add_wicket') {
        outcome = 'wicket';
        batterRuns = 0;
        extras = 0;
        totalRuns = 0;
      }
    }

    // Process the ball
    const result = processBall(
      state, outcome, batterRuns, extras, totalRuns, isFreeHit,
      battingOrder, bowlingOrder, availableBowlers,
      playerRates, playerIds, matchSeason, prng
    );

    state = result.state;
    ballLog.push(result.ball);

    if (result.isChaseOver) {
      return {
        result: result.result || (state.runs >= state.target ? 'win' : 'lose'),
        finalRuns: state.runs,
        finalWickets: state.wickets,
        ballLog,
      };
    }
  }

  // Simulate remainder
  while (!state.isChaseOver && state.over <= MAX_OVERS && state.wickets < MAX_WICKETS) {
    // Note: swap_player with 'start' is handled before simulation begins
    // Mid-innings swap_player edits are not yet implemented

    // Get outcome probabilities
    const probCtx = {
      batterId: state.striker,
      bowlerId: state.bowler,
      phase: getPhase(state.over),
      wicketsInHand: MAX_WICKETS - state.wickets,
      rrr: state.rrr,
      isFreeHit: state.ballInOver > 0 && ballLog.length > 0 && ballLog[ballLog.length - 1].outcome === 'noball',
      context: {
        leagueRates,
        playerRates,
        playerIds,
        shrinkageK: 60,
        pressureAdjustment,
        matchDate: new Date(),
      },
      matchSeason,
    };

    const { probs } = getBallOutcomeProbs(probCtx);
    const outcome = sampleOutcome(probs, prng);
    const batterRuns = getBatterRuns(outcome);
    const extras = outcome === 'wide' || outcome === 'noball' ? 1 : 0;
    const totalRuns = batterRuns + extras;
    const isFreeHit = outcome === 'noball';

    const result = processBall(
      state, outcome, batterRuns, extras, totalRuns, isFreeHit,
      battingOrder, bowlingOrder, availableBowlers,
      playerRates, playerIds, matchSeason, prng
    );

    state = result.state;
    ballLog.push(result.ball);

    if (result.isChaseOver) break;
  }

  return {
    result: state.runs >= state.target ? 'win' : 'lose',
    finalRuns: state.runs,
    finalWickets: state.wickets,
    ballLog,
  };
}

// ─── Full Match Simulation (Baseline + Edited) ──────────────────────────

export function simulateMatch(options: FullSimOptions): SimResult {
  const { matchData, leagueRates, playerRates, pressureAdjustment, config, edit, edits, onProgress } = options;
  const { target, battingTeam, bowlingTeam, battingOrder, bowlingOrder, availableBowlers, playerIds, ballLog, season } = matchData;
  const { iterations = 5000, seed = 12345 } = config;

  // Combine single edit (deprecated) and multiple edits
  const allEdits: Edit[] = [];
  if (edit) allEdits.push(edit);
  if (edits) allEdits.push(...edits);

  // Find the edit point (first ball affected by any edit)
  let editPoint = ballLog.length; // default: simulate from start
  for (const e of allEdits) {
    if (e.type === 'change_ball' || e.type === 'reprieve' || e.type === 'add_wicket') {
      const idx = ballLog.findIndex((b: BallState) => b.over === e.over && b.ball === e.ball);
      if (idx !== -1 && idx < editPoint) editPoint = idx;
    } else if (e.type === 'swap_player' && e.fromBall === 'start') {
      editPoint = 0;
    } else if (e.type === 'swap_player' && e.fromBall && typeof e.fromBall === 'object' && 'over' in e.fromBall && 'ball' in e.fromBall) {
      const fb = e.fromBall as { over: number; ball: number };
      const idx = ballLog.findIndex((b: BallState) => b.over === fb.over && b.ball === fb.ball);
      if (idx !== -1 && idx < editPoint) editPoint = idx;
    }
  }

  // Split ball log into prefix and remainder
  // Include the edit ball in prefix so the edit gets applied during replay
  const prefixBalls = ballLog.slice(0, editPoint + 1);
  ballLog.slice(editPoint + 1); // remainder balls (unused but kept for clarity)

  // Create initial state (from start of innings)
  let initialState = createInitialInningsState(
    battingTeam, bowlingTeam, target, battingOrder, bowlingOrder
  );

  // Apply all swap_player edits that are at start
  let editedBattingOrder = [...battingOrder];
  let editedAvailableBowlers = [...availableBowlers];
  let editedBowlingOrder = { ...bowlingOrder };

  for (const e of allEdits) {
    if (e.type === 'swap_player' && e.fromBall === 'start') {
      if (e.role === 'bat') {
        const idx = editedBattingOrder.findIndex(name => playerIds[name] === e.outPlayerId);
        if (idx !== -1) {
          const inPlayerName = Object.entries(playerIds).find(([_, id]) => id === e.inPlayerId)?.[0];
          if (inPlayerName) {
            editedBattingOrder[idx] = inPlayerName;
          }
        }
      } else if (e.role === 'bowl') {
        const idx = editedAvailableBowlers.findIndex(name => playerIds[name] === e.outPlayerId);
        if (idx !== -1) {
          const inPlayerName = Object.entries(playerIds).find(([_, id]) => id === e.inPlayerId)?.[0];
          if (inPlayerName) {
            editedAvailableBowlers[idx] = inPlayerName;
          }
        }
      }
    }
  }

  // Run baseline simulation (no edits) from edit point
  // Use SAME seed for both to get common random numbers

  // First, run baseline by replaying prefix then simulating
  const baseResult = runSimulation({
    initialState,
    battingOrder: editedBattingOrder,
    bowlingOrder: editedBowlingOrder,
    availableBowlers: editedAvailableBowlers,
    leagueRates,
    playerRates,
    playerIds,
    pressureAdjustment,
    matchSeason: season,
    seed, // use the seed from config for common random numbers
    prefixBalls,
    edits: [], // no edits for baseline
    iterations,
    onProgress: (completed, total, wins) => {
      onProgress?.({ completed, total, baselineWins: wins, editedWins: 0 });
    },
  });

  // Then run edited simulation with same seed (common random numbers)
  const editedResult = runSimulation({
    initialState,
    battingOrder: editedBattingOrder,
    bowlingOrder: editedBowlingOrder,
    availableBowlers: editedAvailableBowlers,
    leagueRates,
    playerRates,
    playerIds,
    pressureAdjustment,
    matchSeason: season,
    seed, // SAME seed for common random numbers
    prefixBalls,
    edits: allEdits,
    iterations,
    onProgress: (completed, total, wins) => {
      onProgress?.({ completed, total, baselineWins: baseResult.wins, editedWins: wins });
    },
  });

  // Calculate results
  const baselineWinPct = (baseResult.wins / iterations) * 100;
  const editedWinPct = (editedResult.wins / iterations) * 100;
  const deltaPct = editedWinPct - baselineWinPct;

  // 95% CI for delta
  const se = Math.sqrt(
    (baselineWinPct / 100) * (1 - baselineWinPct / 100) / iterations +
    (editedWinPct / 100) * (1 - editedWinPct / 100) / iterations
  );
  const ci: [number, number] = [deltaPct - 1.96 * se * 100, deltaPct + 1.96 * se * 100];

  // Aggregate distributions
  const outcomeDist = aggregateOutcomeDist(baseResult, editedResult);
  const scoreDist = aggregateScoreDist(baseResult, editedResult);
  const expectedScore = editedResult.scores.reduce((a, b) => a + b, 0) / iterations;
  const trajectories = editedResult.trajectories.slice(0, 40);

  return {
    baselineWinPct: Math.round(baselineWinPct * 10) / 10,
    editedWinPct: Math.round(editedWinPct * 10) / 10,
    deltaPct: Math.round(deltaPct * 10) / 10,
    confidenceInterval: [Math.round(ci[0] * 10) / 10, Math.round(ci[1] * 10) / 10],
    outcomeDistribution: outcomeDist,
    finalScoreDistribution: scoreDist,
    expectedFinalScore: Math.round(expectedScore * 10) / 10,
    sampleTrajectories: trajectories,
    realResult: {
      winner: matchData.battingTeam, // TODO: determine from actual result
      margin: 'TBD',
    },
  };
}

interface SingleSimResult {
  wins: number;
  scores: number[];
  wicketDist: Record<number, number>;
  runDist: Record<string, number>;
  trajectories: number[][];
}

function runSimulation(options: {
  initialState: InningsState;
  battingOrder: string[];
  bowlingOrder: Record<number, string>;
  availableBowlers: string[];
  leagueRates: LeagueRates;
  playerRates: Map<string, PlayerRates>;
  playerIds: Record<string, string>;
  pressureAdjustment: PressureAdjustment;
  matchSeason: string | number;
  seed: number;
  prefixBalls: BallState[];
  edits: Edit[];
  iterations: number;
  onProgress?: (completed: number, total: number, wins: number) => void;
}): SingleSimResult {
  const { iterations, seed, prefixBalls, edits, onProgress, ...simOpts } = options;
  let wins = 0;
  const scores: number[] = [];
  const wicketDist: Record<number, number> = {};
  const runDist: Record<string, number> = {};
  const trajectories: number[][] = [];

  for (let i = 0; i < iterations; i++) {
    const iterSeed = seed + i * 1000; // deterministic per iteration
    const result = simulateRemainder({
      ...simOpts,
      seed: iterSeed,
      prefixBalls,
      edits,
    });

    if (result.result === 'win') wins++;
    scores.push(result.finalRuns);

    const wkts = MAX_WICKETS - result.finalWickets;
    wicketDist[wkts] = (wicketDist[wkts] || 0) + 1;

    const deficit = result.finalRuns >= simOpts.initialState.target ? 0 : simOpts.initialState.target - result.finalRuns;
    const bucket = deficit === 0 ? 'win' : deficit <= 5 ? '1-5' : deficit <= 10 ? '6-10' : deficit <= 20 ? '11-20' : '20+';
    runDist[bucket] = (runDist[bucket] || 0) + 1;

    // Sample trajectory (cumulative runs per ball)
    if (trajectories.length < 40) {
      const traj: number[] = [];
      let cum = 0;
      for (const ball of result.ballLog) {
        cum += ball.totalRuns;
        traj.push(cum);
      }
      trajectories.push(traj);
    }

    if (i % 500 === 0) {
      onProgress?.(i + 1, iterations, wins);
    }
  }

  return { wins, scores, wicketDist, runDist, trajectories };
}

function aggregateOutcomeDist(_base: SingleSimResult, edited: SingleSimResult) {
  return {
    winByWickets: edited.wicketDist,
    loseByRuns: edited.runDist,
  };
}

function aggregateScoreDist(_base: SingleSimResult, edited: SingleSimResult) {
  const dist: Record<number, number> = {};
  for (const score of edited.scores) {
    dist[score] = (dist[score] || 0) + 1;
  }
  return dist;
}

// Export internal types for testing
export type { SingleSimResult };

// Re-export types for external consumers (e.g., simWorker)
export type { FullSimOptions, SimResult, SimProgress, Edit, BallState } from './types';