/**
- Match simulation mechanics - pure TypeScript implementation.
- Handles innings state, batting/bowling rules, and Monte Carlo simulation.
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
const DEFAULT_MAX_OVERS = 20;
const BALLS_PER_OVER = 6;
const MAX_WICKETS = 10;
const MAX_BOWLER_OVERS = 4;
const FREE_HIT_RUNOUT_RATE = 0.02;

// ─── Helper: Detect Scheduled Innings Overs (Handles DLS / Rain-Reduced) ─
function getScheduledOvers(
  ballLog: BallState[],
  matchData: FullSimOptions['matchData']
): number {
  const explicitOvers =
    (matchData as { overs?: number; scheduledOvers?: number; maxOvers?: number }).scheduledOvers ??
    (matchData as { overs?: number; scheduledOvers?: number; maxOvers?: number }).maxOvers ??
    (matchData as { overs?: number; scheduledOvers?: number; maxOvers?: number }).overs;

  if (typeof explicitOvers === 'number' && explicitOvers > 0 && explicitOvers <= DEFAULT_MAX_OVERS) {
    return explicitOvers;
  }

  if (ballLog.length === 0) {
    return DEFAULT_MAX_OVERS;
  }

  const legalBallsBowled = ballLog.filter(b => isLegalBall(b.outcome)).length;
  const actualWickets = ballLog.filter(b => b.wicket).length;

  // If the innings ended on an exact multiple of 6 legal balls (e.g., 90 balls = 15.0 overs)
  // before 120 balls and wasn't an all-out, it was a rain-reduced (DLS) innings.
  if (
    legalBallsBowled > 0 &&
    legalBallsBowled < DEFAULT_MAX_OVERS * BALLS_PER_OVER &&
    legalBallsBowled % BALLS_PER_OVER === 0 &&
    actualWickets < MAX_WICKETS
  ) {
    return legalBallsBowled / BALLS_PER_OVER;
  }

  return DEFAULT_MAX_OVERS;
}

// ─── Initial Innings State ──────────────────────────────────────────────
export function createInitialInningsState(
  battingTeam: string,
  bowlingTeam: string,
  target: number,
  battingOrder: string[],
  bowlingOrder: Record<number, string>, // over -> bowler
  maxOvers: number = DEFAULT_MAX_OVERS
): InningsState {
  const maxLegalBalls = maxOvers * BALLS_PER_OVER;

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
    ballsRemaining: maxLegalBalls,
    rrr: (target / maxOvers) * BALLS_PER_OVER, // initial RRR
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
  prng: Mulberry32,
  maxOvers: number = DEFAULT_MAX_OVERS
): string {
  const nextOver = state.over + 1;
  const maxBowlerOvers = Math.min(MAX_BOWLER_OVERS, Math.ceil(maxOvers / 5));

  // Try real bowling order first
  if (bowlingOrder[nextOver]) {
    const realBowler = bowlingOrder[nextOver];
    // Check if legal (not consecutive, under bowler over limit)
    const bowlerOversCount = state.bowlerOvers[realBowler] || 0;
    if (realBowler !== state.lastBowler && bowlerOversCount < maxBowlerOvers) {
      return realBowler;
    }
  }

  // Heuristic: choose from available bowlers
  const candidates = availableBowlers.filter(b => {
    const overs = state.bowlerOvers[b] || 0;
    return overs < maxBowlerOvers && b !== state.lastBowler;
  });

  if (candidates.length === 0) {
    // Emergency: anyone who hasn't hit the bowler over cap
    const fallback = availableBowlers.filter(b => (state.bowlerOvers[b] || 0) < maxBowlerOvers);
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
      return { bowler, score };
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
  prng: Mulberry32,
  maxOvers: number = DEFAULT_MAX_OVERS
): BallResult {
  const maxLegalBalls = maxOvers * BALLS_PER_OVER;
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

  newState.ballsRemaining = Math.max(0, maxLegalBalls - newState.legalBalls);

  if (newState.legalBalls >= maxLegalBalls) {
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
  if (newState.ballInOver >= BALLS_PER_OVER) {
    newState.over += 1;
    newState.ballInOver = 0;

    // Swap striker/non-striker at end of over
    const temp = newState.striker;
    newState.striker = newState.nonStriker;
    newState.nonStriker = temp;

    // Select next bowler
    if (!newState.isChaseOver && newState.over <= maxOvers) {
      newState.lastBowler = newState.bowler;
      newState.bowler = selectNextBowler(
        newState, bowlingOrder, availableBowlers,
        playerRates, playerIds, matchSeason, prng, maxOvers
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
    newState.crr = (newState.runs / newState.legalBalls) * BALLS_PER_OVER;
    if (newState.ballsRemaining > 0) {
      newState.rrr = (newState.runsToWin / newState.ballsRemaining) * BALLS_PER_OVER;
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
  maxOvers?: number; // scheduled overs for this chase (20 for standard, e.g. 15 for DLS)
  prefixBalls?: BallState[]; // fixed historical balls strictly BEFORE the first edit
  edits?: Edit[]; // counterfactual edits to apply during simulation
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
    maxOvers = DEFAULT_MAX_OVERS,
    prefixBalls = [],
    edits = [],
  } = options;

  const prng = new Mulberry32(seed);
  let state = { ...initialState };
  let activeBattingOrder = [...battingOrder];
  let activeAvailableBowlers = [...availableBowlers];
  const ballLog: BallState[] = [];
  const appliedEdits = new Set<string>();

  // 1. Deterministically replay historical balls strictly BEFORE the earliest edit
  for (const prefixBall of prefixBalls) {
    const result = processBall(
      state,
      prefixBall.outcome,
      prefixBall.batterRuns,
      prefixBall.extras,
      prefixBall.totalRuns,
      prefixBall.isFreeHit || false,
      activeBattingOrder,
      bowlingOrder,
      activeAvailableBowlers,
      playerRates,
      playerIds,
      matchSeason,
      prng,
      maxOvers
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

  // 2. Simulate remainder from the earliest edit point onward, enforcing ALL edits at their (over, ball)
  while (!state.isChaseOver && state.over <= maxOvers && state.wickets < MAX_WICKETS) {
    const currentBallNum = state.ballInOver + 1;
    const ballKey = `${state.over}.${currentBallNum}`;

    // Apply any mid-innings player swap scheduled for this delivery
    for (let idx = 0; idx < edits.length; idx++) {
      const e = edits[idx];
      const swapKey = `swap_${idx}_${ballKey}`;
      if (
        e.type === 'swap_player' &&
        e.fromBall &&
        typeof e.fromBall === 'object' &&
        e.fromBall.over === state.over &&
        e.fromBall.ball === currentBallNum &&
        !appliedEdits.has(swapKey)
      ) {
        appliedEdits.add(swapKey);
        const inPlayerName = Object.entries(playerIds).find(([_, id]) => id === e.inPlayerId)?.[0];
        if (inPlayerName) {
          if (e.role === 'bat') {
            if (playerIds[state.striker] === e.outPlayerId || state.striker === e.outPlayerId) {
              state.striker = inPlayerName;
            }
            const orderIdx = activeBattingOrder.findIndex(
              name => playerIds[name] === e.outPlayerId || name === e.outPlayerId
            );
            if (orderIdx !== -1) {
              activeBattingOrder[orderIdx] = inPlayerName;
            }
          } else if (e.role === 'bowl') {
            if (playerIds[state.bowler] === e.outPlayerId || state.bowler === e.outPlayerId) {
              state.bowler = inPlayerName;
            }
            const bowlIdx = activeAvailableBowlers.findIndex(
              name => playerIds[name] === e.outPlayerId || name === e.outPlayerId
            );
            if (bowlIdx !== -1) {
              activeAvailableBowlers[bowlIdx] = inPlayerName;
            }
          }
        }
      }
    }

    // Check if there is an unapplied ball edit for this exact (over, ball)
    const activeEdit = !appliedEdits.has(ballKey)
      ? edits.find(
          e =>
            (e.type === 'change_ball' || e.type === 'reprieve' || e.type === 'add_wicket') &&
            e.over === state.over &&
            e.ball === currentBallNum
        )
      : undefined;

    let outcome: OutcomeCategory;
    let batterRuns: number;
    let extras: number;
    let totalRuns: number;

    if (activeEdit) {
      appliedEdits.add(ballKey);

      if (activeEdit.type === 'change_ball') {
        outcome = activeEdit.newOutcome;
        batterRuns = getBatterRuns(outcome);
        extras = activeEdit.runs ?? (outcome === 'wide' || outcome === 'noball' ? 1 : 0);
        totalRuns = batterRuns + extras;
      } else if (activeEdit.type === 'reprieve') {
        outcome = activeEdit.runsInstead > 0 ? (String(activeEdit.runsInstead) as OutcomeCategory) : 'dot';
        batterRuns = activeEdit.runsInstead;
        extras = 0;
        totalRuns = activeEdit.runsInstead;
      } else {
        // add_wicket
        outcome = 'wicket';
        batterRuns = 0;
        extras = 0;
        totalRuns = 0;
      }
    } else {
      // Sample outcome probabilistically from batter/bowler/league rates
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
      outcome = sampleOutcome(probs, prng);
      batterRuns = getBatterRuns(outcome);
      extras = outcome === 'wide' || outcome === 'noball' ? 1 : 0;
      totalRuns = batterRuns + extras;
    }

    const isFreeHit = outcome === 'noball';

    const result = processBall(
      state,
      outcome,
      batterRuns,
      extras,
      totalRuns,
      isFreeHit,
      activeBattingOrder,
      bowlingOrder,
      activeAvailableBowlers,
      playerRates,
      playerIds,
      matchSeason,
      prng,
      maxOvers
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
  const iterations = config.iterations ?? (config as { nSims?: number }).nSims ?? 5000;
  const seed = config.seed ?? 12345;
  const maxOvers = getScheduledOvers(ballLog, matchData);

  // Combine single edit (deprecated) and multiple edits
  const allEdits: Edit[] = [];
  if (edit) allEdits.push(edit);
  if (edits) allEdits.push(...edits);

  // Normalize edit (over, ball) coordinates so 0-indexed overs and delivery numbers
  // > 6 (from wides/no-balls in that over) align with legal ball slots (1..6)
  const isZeroIndexedOver = ballLog.length > 0 && ballLog[0].over === 0;

  const normalizedEdits: Edit[] = allEdits.map(e => {
    if (e.type === 'change_ball' || e.type === 'reprieve' || e.type === 'add_wicket') {
      const overBalls = ballLog.filter((b: BallState) => b.over === e.over);
      const targetIdx = overBalls.findIndex((b: BallState) => b.ball === e.ball);
      const legalCountUpToTarget =
        targetIdx !== -1
          ? overBalls.slice(0, targetIdx + 1).filter((b: BallState) => isLegalBall(b.outcome)).length
          : Math.min(BALLS_PER_OVER, e.ball);

      return {
        ...e,
        over: isZeroIndexedOver ? e.over + 1 : e.over,
        ball: Math.max(1, Math.min(BALLS_PER_OVER, legalCountUpToTarget)),
      };
    }
    if (
      e.type === 'swap_player' &&
      e.fromBall &&
      typeof e.fromBall === 'object' &&
      'over' in e.fromBall &&
      'ball' in e.fromBall
    ) {
      const fb = e.fromBall as { over: number; ball: number };
      const overBalls = ballLog.filter((b: BallState) => b.over === fb.over);
      const targetIdx = overBalls.findIndex((b: BallState) => b.ball === fb.ball);
      const legalCountUpToTarget =
        targetIdx !== -1
          ? overBalls.slice(0, targetIdx + 1).filter((b: BallState) => isLegalBall(b.outcome)).length
          : Math.min(BALLS_PER_OVER, fb.ball);

      return {
        ...e,
        fromBall: {
          over: isZeroIndexedOver ? fb.over + 1 : fb.over,
          ball: Math.max(1, Math.min(BALLS_PER_OVER, legalCountUpToTarget)),
        },
      };
    }
    return e;
  });

  // Find the earliest ball affected by any edit so baseline and counterfactual
  // diverge at the exact same historical point
  let firstEditPoint = ballLog.length; // default: simulate from end if no edits
  for (const e of allEdits) {
    if (e.type === 'change_ball' || e.type === 'reprieve' || e.type === 'add_wicket') {
      const idx = ballLog.findIndex((b: BallState) => b.over === e.over && b.ball === e.ball);
      if (idx !== -1 && idx < firstEditPoint) firstEditPoint = idx;
    } else if (e.type === 'swap_player' && e.fromBall === 'start') {
      firstEditPoint = 0;
    } else if (
      e.type === 'swap_player' &&
      e.fromBall &&
      typeof e.fromBall === 'object' &&
      'over' in e.fromBall &&
      'ball' in e.fromBall
    ) {
      const fb = e.fromBall as { over: number; ball: number };
      const idx = ballLog.findIndex((b: BallState) => b.over === fb.over && b.ball === fb.ball);
      if (idx !== -1 && idx < firstEditPoint) firstEditPoint = idx;
    }
  }

  // Replay historical balls strictly BEFORE the earliest edit
  const prefixBalls = firstEditPoint < ballLog.length ? ballLog.slice(0, firstEditPoint) : ballLog;

  // Create initial state (from start of innings)
  const initialState = createInitialInningsState(
    battingTeam,
    bowlingTeam,
    target,
    battingOrder,
    bowlingOrder,
    maxOvers
  );

  // Apply all swap_player edits that are at start
  const editedBattingOrder = [...battingOrder];
  const editedAvailableBowlers = [...availableBowlers];
  const editedBowlingOrder = { ...bowlingOrder };

  for (const e of normalizedEdits) {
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

  // First, run baseline by replaying prefix then simulating from firstEditPoint with NO edits
  const baseResult = runSimulation({
    initialState,
    battingOrder,
    bowlingOrder,
    availableBowlers,
    leagueRates,
    playerRates,
    playerIds,
    pressureAdjustment,
    matchSeason: season,
    seed,
    maxOvers,
    prefixBalls,
    edits: [],
    iterations,
    onProgress: (completed, total, wins) => {
      onProgress?.({ completed, total, baselineWins: wins, editedWins: 0 });
    },
  });

  // Then run edited simulation with SAME seed (common random numbers) and ALL normalized edits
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
    seed,
    maxOvers,
    prefixBalls,
    edits: normalizedEdits,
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
    ((baselineWinPct / 100) * (1 - baselineWinPct / 100)) / iterations +
    ((editedWinPct / 100) * (1 - editedWinPct / 100)) / iterations
  );
  const ci: [number, number] = [deltaPct - 1.96 * se * 100, deltaPct + 1.96 * se * 100];

  // Aggregate distributions
  const outcomeDist = aggregateOutcomeDist(baseResult, editedResult);
  const scoreDist = aggregateScoreDist(baseResult, editedResult);
  const expectedScore = editedResult.scores.reduce((a, b) => a + b, 0) / iterations;
  const trajectories = editedResult.trajectories.slice(0, 40);

  const actualChaseRuns = ballLog.reduce((sum: number, b: BallState) => sum + b.totalRuns, 0);
  const chaseSucceeded = actualChaseRuns >= target;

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
      winner: chaseSucceeded ? battingTeam : bowlingTeam,
      margin: chaseSucceeded
        ? `${MAX_WICKETS - ballLog.filter((b: BallState) => b.wicket).length} wickets`
        : `${target - actualChaseRuns} runs`,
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
  maxOvers: number;
  prefixBalls: BallState[];
  edits: Edit[];
  iterations: number;
  onProgress?: (completed: number, total: number, wins: number) => void;
}): SingleSimResult {
  const { iterations, seed, maxOvers, prefixBalls, edits, onProgress, ...simOpts } = options;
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
      maxOvers,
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