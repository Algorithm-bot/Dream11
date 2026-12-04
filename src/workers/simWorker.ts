/**
 * Web Worker for running Monte Carlo simulations off the main thread.
 * Communicates via postMessage.
 */

import { simulateMatch, FullSimOptions } from '../engine/simulate';
import type { SimProgress, Edit } from '../engine/simulate';
import { LeagueRates, PlayerRates, PressureAdjustment } from '../engine/types';

// ─── Message Types ────────────────────────────────────────────────────────
interface SimRequest {
  type: 'simulate';
  payload: {
    matchData: FullSimOptions['matchData'];
    leagueRates: UILegueRates;
    playerRates: SerializedPlayerRates;
    pressureAdjustment: PressureAdjustment;
    config: FullSimOptions['config'];
    edit?: Edit; // deprecated: single edit for backward compatibility
    edits?: Edit[]; // multiple edits
  };
}

// UI league rates format (from /data/league.json) - uses total_balls
interface UIPhaseBucketRates {
  rates: Record<string, number>;
  total_balls: number;
}

interface UILegueRates {
  powerplay: Record<string, UIPhaseBucketRates>;
  middle: Record<string, UIPhaseBucketRates>;
  death: Record<string, UIPhaseBucketRates>;
}

// UI player data format (from /data/players.json)
interface UIPlayerSeasonData {
  counts: Record<string, number>;
  balls_faced: number;
  balls_bowled: number;
}

interface UIPlayerPhaseData {
  bat: UIPlayerSeasonData;
  bowl: UIPlayerSeasonData;
}

interface UIPlayerSeasonMap {
  [season: string]: {
    powerplay: UIPlayerPhaseData;
    middle: UIPlayerPhaseData;
    death: UIPlayerPhaseData;
  }
}

interface UIPlayerData {
  id: string;
  name: string;
  seasons: UIPlayerSeasonMap;
}

interface SerializedPlayerRates {
  [playerId: string]: UIPlayerData;
}

// ─── Transform UI league rates to engine format ────────────────────────────
function transformLeagueRates(uiRates: UILegueRates): LeagueRates {
  const transformPhase = (uiPhase: Record<string, UIPhaseBucketRates>) => {
    const enginePhase: Record<string, { rates: Record<string, number>; totalBalls: number }> = {};
    for (const [bucket, data] of Object.entries(uiPhase)) {
      enginePhase[bucket] = {
        rates: data.rates,
        totalBalls: data.total_balls,
      };
    }
    return enginePhase;
  };

  return {
    powerplay: transformPhase(uiRates.powerplay),
    middle: transformPhase(uiRates.middle),
    death: transformPhase(uiRates.death),
  };
}

// ─── Transform UI player rates to engine format ────────────────────────────
function transformPlayerRates(uiRates: SerializedPlayerRates): Map<string, PlayerRates> {
  const engineRates = new Map<string, PlayerRates>();

  // Default empty phase data
  const emptyPhase = {
    bat: { counts: {} as Record<string, number>, ballsFaced: 0, ballsBowled: 0 },
    bowl: { counts: {} as Record<string, number>, ballsFaced: 0, ballsBowled: 0 },
  };

  const transformPhase = (uiPhase: UIPlayerPhaseData | undefined) => {
    if (!uiPhase) return emptyPhase;
    return {
      bat: {
        counts: uiPhase.bat?.counts ?? {},
        ballsFaced: uiPhase.bat?.balls_faced ?? 0,
        ballsBowled: 0,
      },
      bowl: {
        counts: uiPhase.bowl?.counts ?? {},
        ballsFaced: 0,
        ballsBowled: uiPhase.bowl?.balls_bowled ?? 0,
      },
    };
  };

  for (const [id, uiPlayer] of Object.entries(uiRates)) {
    const engineSeasons: Record<string, PlayerRates['seasons'][string]> = {};

    for (const [season, uiSeason] of Object.entries(uiPlayer.seasons)) {
      engineSeasons[season] = {
        powerplay: transformPhase(uiSeason.powerplay),
        middle: transformPhase(uiSeason.middle),
        death: transformPhase(uiSeason.death),
      };
    }

    engineRates.set(id, {
      id: uiPlayer.id,
      name: uiPlayer.name,
      seasons: engineSeasons,
    });
  }

  return engineRates;
}

// UI-expected result format (separate baseline/counterfactual with winProb)
interface UISimResult {
  winProb: number;
  runsDist: number[];
  wicketsDist: number[];
  ballsDist: number[];
  rawWinProb?: number;
}

interface CombinedResult {
  baseline: UISimResult;
  counterfactual: UISimResult;
  deltaPct: number;
  confidenceInterval: [number, number];
  sampleTrajectories: number[][];
}

interface SimResponse {
  type: 'progress' | 'result' | 'error';
  payload: SimProgress | UISimResult | CombinedResult | { message: string };
}

const ctx: Worker = self as any;

// ─── Handle Messages ─────────────────────────────────────────────────────
ctx.onmessage = (event: MessageEvent<SimRequest>) => {
  const { type, payload } = event.data;

  if (type !== 'simulate') return;

  try {
    // Deserialize and transform player rates from UI format to engine format
    const playerRatesMap = transformPlayerRates(payload.playerRates);
    const leagueRates = transformLeagueRates(payload.leagueRates);

    // Run simulation with progress callback
    // Engine's simulateMatch runs BOTH baseline and edited internally (common random numbers)
    // Combine single edit (deprecated) and multiple edits
    const allEdits: Edit[] = [];
    if (payload.edit) allEdits.push(payload.edit);
    if (payload.edits) allEdits.push(...payload.edits);

    const engineResult = simulateMatch({
      matchData: payload.matchData,
      leagueRates,
      playerRates: playerRatesMap,
      pressureAdjustment: payload.pressureAdjustment,
      config: payload.config,
      edits: allEdits,
      onProgress: (progress: SimProgress) => {
        ctx.postMessage({ type: 'progress', payload: progress } as SimResponse);
      },
    });

    // Transform engine result to UI format
    // Engine returns: { baselineWinPct, editedWinPct, deltaPct, ... }
    // UI expects separate baseline/counterfactual with winProb (0-1 range)
    const baseline: UISimResult = {
      winProb: engineResult.baselineWinPct / 100,
      runsDist: [], // Engine uses different distribution format
      wicketsDist: [],
      ballsDist: [],
      rawWinProb: engineResult.baselineWinPct / 100,
    };

    const counterfactual: UISimResult = {
      winProb: engineResult.editedWinPct / 100,
      runsDist: [],
      wicketsDist: [],
      ballsDist: [],
      rawWinProb: engineResult.editedWinPct / 100,
    };

    // Send counterfactual result (UI compares against baseline from ref)
    // We send both so UI can calculate swing properly
    ctx.postMessage({
      type: 'result',
      payload: {
        baseline,
        counterfactual,
        deltaPct: engineResult.deltaPct,
        confidenceInterval: engineResult.confidenceInterval,
        sampleTrajectories: engineResult.sampleTrajectories,
      }
    } as SimResponse);
  } catch (error) {
    ctx.postMessage({
      type: 'error',
      payload: { message: error instanceof Error ? error.message : 'Unknown error' },
    } as SimResponse);
  }
};

// ─── Export for TypeScript (no-op in worker) ────────────────────────────
export {};