export interface MatchSummary {
  match_id: string
  season: string | number
  date: string
  venue: string
  team1: string
  team2: string
  first_runs: number
  first_wickets: number
  target: number
  winner: string
  result: string
  second_balls_legal: number
  margin_wickets?: number
  margin_runs?: number
  is_curated: boolean
}

export interface BallData {
  over: number
  ball: number
  batter: string
  bowler: string
  non_striker: string
  outcome: string
  batter_runs: number
  extras: number
  total_runs: number
  wicket: boolean
  wicket_kind: string | null
  player_out: string | null
  fielders: string[]
}

export interface FullMatchData {
  match_id: string
  season: string | number
  date: string
  venue: string
  team1: string
  team2: string
  first_runs: number
  first_wickets: number
  target: number
  winner: string
  result: string
  toss: { decision: string; winner: string }
  player_ids: Record<string, string>
  batting_order: string[]
  bowling_order: Record<string, string>
  balls: BallData[]
}

export interface LeagueRates {
  powerplay: Record<string, { rates: Record<string, number>; total_balls: number }>
  middle: Record<string, { rates: Record<string, number>; total_balls: number }>
  death: Record<string, { rates: Record<string, number>; total_balls: number }>
}

export interface PlayerSeasonData {
  counts: Record<string, number>
  balls_faced: number
  balls_bowled: number
}

export interface PlayerPhaseData {
  bat: PlayerSeasonData
  bowl: PlayerSeasonData
}

export interface PlayerSeasonMap {
  [season: string]: {
    powerplay: PlayerPhaseData
    middle: PlayerPhaseData
    death: PlayerPhaseData
  }
}

export interface PlayerData {
  id: string
  name: string
  seasons: PlayerSeasonMap
}

export interface PlayersData {
  [playerId: string]: PlayerData
}

export interface PressureAdjustment {
  enabled: boolean
  multipliers: {
    powerplay: Record<string, Record<string, number>>
    middle: Record<string, Record<string, number>>
    death: Record<string, Record<string, number>>
  }
}

export interface CalibrationData {
  reliability: Array<{
    bin: number
    predicted: number
    actual: number
    count: number
  }>
  brierScore: number
  totalSamples: number
  sampleSizes: Array<{ point: number; samples: number }>
  config: {
    shrinkageK: number
    pressureAdjustment: boolean
    evalPoints: number[]
    nSims: number
  }
  timestamp: string
}

export interface SimConfig {
  nSims: number
  seed: number
  calibrationShrinkage?: number
}

export interface SimProgress {
  completed: number
  total: number
  currentWinProb: number
}

export interface SimResult {
  winProb: number
  runsDist: number[]
  wicketsDist: number[]
  ballsDist: number[]
  rawWinProb?: number
}

export interface FullSimOptions {
  matchData: FullMatchData
  leagueRates: LeagueRates
  playerRates: Map<string, PlayerData>
  pressureAdjustment: PressureAdjustment
  config: SimConfig
  edit?: Edit
  onProgress?: (progress: SimProgress) => void
}

export type EditType = 'change_ball' | 'reprieve' | 'add_wicket' | 'swap_player'

export interface Edit {
  type: EditType
  ballIndex: number
  newOutcome?: string
  batterId?: string
  replacementPlayerId?: string
}

export interface SwingPoint {
  ballIndex: number
  baselineWinProb: number
  counterfactualWinProb: number
  swing: number
  description: string
}

export interface NarrativeData {
  match_id: string
  fallback_stories: {
    commentator: string
    hinglish: string
    plain: string
  }
}

export interface ApiResponse<T> {
  data?: T
  error?: string
}