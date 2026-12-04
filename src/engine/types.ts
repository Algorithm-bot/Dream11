/**
 * Core types for the What-If Machine simulation engine.
 * Pure TypeScript with no UI dependencies.
 */

// ─── Outcome Categories ─────────────────────────────────────────────────
export type OutcomeCategory =
  | 'dot' | '1' | '2' | '3' | '4' | '6'
  | 'wicket' | 'wide' | 'noball' | 'bye' | 'legbye';

export const OUTCOME_CATEGORIES: OutcomeCategory[] = [
  'dot', '1', '2', '3', '4', '6',
  'wicket', 'wide', 'noball', 'bye', 'legbye',
];

export function isLegalBall(outcome: OutcomeCategory): boolean {
  return outcome !== 'wide' && outcome !== 'noball';
}

export function getBatterRuns(outcome: OutcomeCategory): number {
  if (outcome === 'dot') return 0;
  if (outcome === '1') return 1;
  if (outcome === '2') return 2;
  if (outcome === '3') return 3;
  if (outcome === '4') return 4;
  if (outcome === '6') return 6;
  if (outcome === 'wicket') return 0;
  // Extras: runs come from extras field, not batter
  return 0;
}

// ─── Phases & Wicket Buckets ────────────────────────────────────────────
export type Phase = 'powerplay' | 'middle' | 'death';
export type WicketBucket = '9-10' | '7-8' | '5-6' | '3-4' | '1-2' | '0-0';

export const PHASES: { name: Phase; start: number; end: number }[] = [
  { name: 'powerplay', start: 1, end: 6 },
  { name: 'middle', start: 7, end: 15 },
  { name: 'death', start: 16, end: 20 },
];

export function getPhase(over: number): Phase {
  if (over >= 1 && over <= 6) return 'powerplay';
  if (over >= 7 && over <= 15) return 'middle';
  return 'death';
}

export function getWicketBucket(wicketsInHand: number): WicketBucket {
  if (wicketsInHand >= 9) return '9-10';
  if (wicketsInHand >= 7) return '7-8';
  if (wicketsInHand >= 5) return '5-6';
  if (wicketsInHand >= 3) return '3-4';
  if (wicketsInHand >= 1) return '1-2';
  return '0-0';
}

// ─── Rate Tables ────────────────────────────────────────────────────────
export interface OutcomeRates {
  [outcome: string]: number;
}

export interface PhaseBucketRates {
  rates: OutcomeRates;
  totalBalls: number;
}

export interface LeagueRates {
  powerplay: Record<WicketBucket, PhaseBucketRates>;
  middle: Record<WicketBucket, PhaseBucketRates>;
  death: Record<WicketBucket, PhaseBucketRates>;
}

export interface PlayerPhaseRoleRates {
  counts: Record<OutcomeCategory, number>;
  ballsFaced: number;  // for bat
  ballsBowled: number; // for bowl
}

export interface PlayerSeasonRates {
  powerplay: { bat: PlayerPhaseRoleRates; bowl: PlayerPhaseRoleRates };
  middle: { bat: PlayerPhaseRoleRates; bowl: PlayerPhaseRoleRates };
  death: { bat: PlayerPhaseRoleRates; bowl: PlayerPhaseRoleRates };
}

export interface PlayerRates {
  id: string;
  name: string;
  seasons: Record<string, PlayerSeasonRates>;
}

// ─── Pressure Adjustment ────────────────────────────────────────────────
export interface PressureAdjustment {
  enabled: boolean;
  multipliers: {
    powerplay: Record<string, Record<string, number>>;
    middle: Record<string, Record<string, number>>;
    death: Record<string, Record<string, number>>;
  };
}

// ─── Match State ────────────────────────────────────────────────────────
export interface BallState {
  over: number;           // 1-20
  ball: number;           // 1-6 (legal ball number within over)
  actualDelivery: string; // e.g. "12.3" or "12.4" for re-bowled
  batter: string;
  bowler: string;
  nonStriker: string;
  outcome: OutcomeCategory;
  batterRuns: number;
  extras: number;
  totalRuns: number;
  wicket: boolean;
  wicketKind?: string;
  playerOut?: string;
  fielders?: string[];
  isFreeHit?: boolean;
}

export interface InningsState {
  battingTeam: string;
  bowlingTeam: string;
  target: number;           // runs to win
  runs: number;             // runs scored so far
  wickets: number;          // wickets fallen (0-10)
  legalBalls: number;       // legal balls bowled (0-120)
  over: number;             // current over (1-20)
  ballInOver: number;       // balls in current over (0-5)
  striker: string;          // current striker
  nonStriker: string;       // current non-striker
  battingOrder: string[];   // remaining batters in order
  nextBatterIndex: number;  // index in battingOrder of next batter
  bowler: string;           // current bowler
  bowlerOvers: Record<string, number>; // overs bowled by each bowler
  lastBowler: string | null; // bowler from previous over
  isChaseOver: boolean;
  result: 'win' | 'lose' | 'in_progress';
  runsToWin: number;        // target - runs
  ballsRemaining: number;   // 120 - legalBalls
  rrr: number;              // required run rate
  crr: number;              // current run rate
  pressureBucket: number;   // RRR bucket for pressure adjustment
}

export interface MatchSnapshot {
  innings: InningsState;
  ballLog: BallState[];
}

// ─── Counterfactual Edits (Engine format) ───────────────────────────────
export type EditType = 'change_ball' | 'reprieve' | 'add_wicket' | 'swap_player';

export interface ChangeBallEdit {
  type: 'change_ball';
  over: number;
  ball: number;
  newOutcome: OutcomeCategory;
  runs?: number; // for custom run outcomes
}

export interface ReprieveEdit {
  type: 'reprieve';
  over: number;
  ball: number;
  runsInstead: number; // runs scored instead of wicket (0-6)
}

export interface AddWicketEdit {
  type: 'add_wicket';
  over: number;
  ball: number;
}

export interface SwapPlayerEdit {
  type: 'swap_player';
  role: 'bat' | 'bowl';
  outPlayerId: string;
  inPlayerId: string;
  fromBall?: { over: number; ball: number } | 'start';
}

export type Edit = ChangeBallEdit | ReprieveEdit | AddWicketEdit | SwapPlayerEdit;

// ─── Simulation Config & Results ────────────────────────────────────────
export interface SimConfig {
  iterations: number;      // default 5000
  seed: number;            // for reproducibility
  pressureAdjustment?: boolean; // enable chase pressure model
  shrinkageK?: number;     // default 60
}

export interface SimResult {
  baselineWinPct: number;
  editedWinPct: number;
  deltaPct: number;           // edited - baseline (headline number)
  confidenceInterval: [number, number]; // 95% CI for delta
  outcomeDistribution: {
    winByWickets: Record<number, number>; // wickets in hand -> count
    loseByRuns: Record<string, number>;   // run deficit buckets -> count
  };
  finalScoreDistribution: Record<number, number>; // final score -> count
  expectedFinalScore: number;
  sampleTrajectories: number[][]; // ~40 trajectories: cumulative runs per ball
  realResult: {
    winner: string;
    margin: string;
  };
}

export interface SimProgress {
  completed: number;
  total: number;
  baselineWins: number;
  editedWins: number;
}

// ─── Player Performance for UI ──────────────────────────────────────────
export interface PlayerPhaseStats {
  phase: Phase;
  role: 'bat' | 'bowl';
  counts: Record<OutcomeCategory, number>;
  balls: number;
  rates: Record<OutcomeCategory, number>;
  limitedData: boolean; // < 60 balls in this phase
}

export interface PlayerProfile {
  id: string;
  name: string;
  stats: PlayerPhaseStats[];
}

// ─── Swing Detection ────────────────────────────────────────────────────
export interface SwingMoment {
  over: number;
  ball: number;
  beforeWinPct: number;
  afterWinPct: number;
  swing: number; // after - before
  description: string;
}

// ─── Full Sim Options ───────────────────────────────────────────────────
export interface FullSimOptions {
  matchData: any;
  leagueRates: LeagueRates;
  playerRates: Map<string, PlayerRates>;
  pressureAdjustment: PressureAdjustment;
  config: SimConfig;
  edit?: Edit; // deprecated: single edit for backward compatibility
  edits?: Edit[]; // multiple edits
  onProgress?: (progress: SimProgress) => void;
}