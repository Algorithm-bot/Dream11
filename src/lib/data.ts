// Data loading utilities

import type { MatchSummary, FullMatchData, LeagueRates, PlayersData } from '../types';

let matchIndexCache: MatchSummary[] | null = null;
let leagueRatesCache: LeagueRates | null = null;
let playersCache: PlayersData | null = null;

export async function loadMatchIndex(): Promise<MatchSummary[]> {
  if (matchIndexCache) return matchIndexCache;

  const response = await fetch('/data/matches/index.json');
  if (!response.ok) throw new Error('Failed to load match index');

  matchIndexCache = await response.json();
  return matchIndexCache!;
}

export async function loadMatchData(matchId: string): Promise<FullMatchData> {
  const response = await fetch(`/data/matches/${matchId}.json`);
  if (!response.ok) throw new Error(`Failed to load match ${matchId}`);

  return response.json();
}

export async function loadLeagueRates(): Promise<LeagueRates> {
  if (leagueRatesCache) return leagueRatesCache;

  const response = await fetch('/data/league.json');
  if (!response.ok) throw new Error('Failed to load league rates');

  leagueRatesCache = await response.json();
  return leagueRatesCache!;
}

export async function loadPlayersData(): Promise<PlayersData> {
  if (playersCache) return playersCache;

  const response = await fetch('/data/players.json');
  if (!response.ok) throw new Error('Failed to load players data');

  playersCache = await response.json();
  return playersCache!;
}

export async function loadCalibrationData() {
  const response = await fetch('/data/calibration.json');
  if (!response.ok) throw new Error('Failed to load calibration data');
  return response.json();
}

export async function loadFallbackNarrative(matchId: string) {
  const response = await fetch(`/data/narratives/${matchId}.json`);
  if (!response.ok) return null;
  return response.json();
}

// Get curated matches
export function getCuratedMatches(matches: MatchSummary[]): MatchSummary[] {
  return matches.filter(m => m.is_curated);
}

// Get other matches with sufficient data
export function getOtherMatches(matches: MatchSummary[]): MatchSummary[] {
  return matches.filter(m => !m.is_curated && m.second_balls_legal > 30);
}

// Calculate swing points for a match (used for suggested moments)
export function calculateSwingPoints(_matchData: FullMatchData, _leagueRates: LeagueRates): Array<{
  ballIndex: number;
  swing: number;
  description: string;
}> {
  // This would ideally run a quick Monte Carlo at each ball
  // For now, return empty - actual calculation happens in worker
  return [];
}