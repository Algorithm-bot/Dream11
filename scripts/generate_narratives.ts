#!/usr/bin/env node
/**
 * Build-time narrative generation for What-If Machine.
 *
 * Generates fallback narratives for all curated matches by running
 * simulations with common edit types and using Gemini API (or local fallback).
 *
 * Run with: npm run generate:narratives
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import dotenv from 'dotenv';
import { zodToJsonSchema } from 'zod-to-json-schema';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env file
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PUBLIC_DIR = path.resolve(__dirname, '../public/data');
const MATCHES_DIR = path.join(PUBLIC_DIR, 'matches');
const NARRATIVES_DIR = path.join(PUBLIC_DIR, 'narratives');

// Curated match IDs (from prepare_data.py)
const CURATED_IDS = [
  "335990",   // 2008-04-24 DC vs RR
  "392224",   // 2009-05-14 RCB vs CSK
  "829791",   // 2015-05-09 KKR vs KXIP
  "1136561",  // 2018-04-07 MI vs CSK
  "1216527",  // 2020-09-27 KXIP vs RR
  "1359489",  // 2023-04-10 RCB vs LSG
  "1426269",  // 2024-04-16 KKR vs RR
  "1473441",  // 2025-03-24 LSG vs DC
];

// Types matching the engine
interface BallData {
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  non_striker: string;
  outcome: string;
  batter_runs: number;
  extras: number;
  total_runs: number;
  wicket: boolean;
  wicket_kind?: string;
  player_out?: string;
  fielders?: string[];
}

interface MatchSummary {
  match_id: string;
  season: number;
  date: string;
  venue: string;
  team1: string;
  team2: string;
  first_runs: number;
  first_wickets: number;
  target: number;
  second_runs: number;
  second_wickets: number;
  second_balls_legal: number;
  winner: string;
  margin_wickets?: number;
  margin_runs?: number;
  result: string;
  balls_remaining?: number;
  toss?: any;
  player_ids: Record<string, string>;
  batting_order: string[];
  bowling_order: Record<number, string>;
  balls: BallData[];
}

interface LeagueRates {
  powerplay: Record<string, { rates: Record<string, number>; total_balls: number }>;
  middle: Record<string, { rates: Record<string, number>; total_balls: number }>;
  death: Record<string, { rates: Record<string, number>; total_balls: number }>;
}

interface PlayerData {
  id: string;
  name: string;
  seasons: Record<string, Record<string, Record<string, { counts: Record<string, number>; balls_faced: number; balls_bowled: number }>>>;
}

interface PlayersData {
  [playerId: string]: PlayerData;
}

interface SimResult {
  winProb: number;
  runsDistribution: number[];
  wicketsDistribution: number[];
  ballsDistribution: number[];
  trajectories: number[][];
}

interface Edit {
  type: 'change_ball' | 'reprieve' | 'add_wicket' | 'swap_player';
  ballIndex: number;
  newOutcome?: string;
  batterId?: string;
  replacementPlayerId?: string;
}

// ─── Load Data ─────────────────────────────────────────────────────────────

function loadMatch(matchId: string): MatchSummary {
  const filePath = path.join(MATCHES_DIR, `${matchId}.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Match file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function loadLeagueRates(): LeagueRates {
  return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'league.json'), 'utf-8'));
}

function loadPlayersData(): PlayersData {
  return JSON.parse(fs.readFileSync(path.join(PUBLIC_DIR, 'players.json'), 'utf-8'));
}

// ─── Simple Simulation (simplified version for narrative generation) ───────

function getPhase(over: number): 'powerplay' | 'middle' | 'death' {
  if (over <= 6) return 'powerplay';
  if (over <= 15) return 'middle';
  return 'death';
}

function getWicketBucket(wicketsInHand: number): string {
  if (wicketsInHand >= 9) return '9-10';
  if (wicketsInHand >= 7) return '7-8';
  if (wicketsInHand >= 5) return '5-6';
  if (wicketsInHand >= 3) return '3-4';
  if (wicketsInHand >= 1) return '1-2';
  return '0-0';
}

function getPlayerRatesForMatch(
  match: MatchSummary,
  leagueRates: LeagueRates,
  playersData: PlayersData
): Map<string, any> {
  const playerRates = new Map<string, any>();
  const matchDate = new Date(match.date);
  const matchSeason = match.season;

  for (const ball of match.balls) {
    for (const role of ['batter', 'bowler'] as const) {
      const playerName = role === 'batter' ? ball.batter : ball.bowler;
      if (!playerName) continue;

      const playerId = match.player_ids[playerName];
      if (!playerId || playerRates.has(playerId)) continue;

      const playerData = playersData[playerId];
      if (!playerData) continue;

      // Find most recent season before match date
      const seasons = Object.keys(playerData.seasons)
        .map(Number)
        .filter(s => s < matchSeason)
        .sort((a, b) => b - a);

      if (seasons.length === 0) continue;

      const latestSeason = seasons[0];
      const phaseData = playerData.seasons[latestSeason];

      const batRates: Record<string, number> = {};
      const bowlRates: Record<string, number> = {};

      for (const phase of ['powerplay', 'middle', 'death']) {
        if (phaseData[phase]?.bat) {
          const total = phaseData[phase].bat.balls_faced;
          if (total > 30) {
            for (const [outcome, count] of Object.entries(phaseData[phase].bat.counts)) {
              batRates[`${phase}:${outcome}`] = count / total;
            }
          }
        }
        if (phaseData[phase]?.bowl) {
          const total = phaseData[phase].bowl.balls_bowled;
          if (total > 30) {
            for (const [outcome, count] of Object.entries(phaseData[phase].bowl.counts)) {
              bowlRates[`${phase}:${outcome}`] = count / total;
            }
          }
        }
      }

      if (Object.keys(batRates).length > 0 || Object.keys(bowlRates).length > 0) {
        playerRates.set(playerId, {
          name: playerName,
          batRates,
          bowlRates,
          ballsFaced: Object.values(phaseData).reduce((sum, p) => sum + (p.bat?.balls_faced || 0), 0),
          ballsBowled: Object.values(phaseData).reduce((sum, p) => sum + (p.bowl?.balls_bowled || 0), 0),
        });
      }
    }
  }

  return playerRates;
}

function getOutcomeRate(
  phase: string,
  wicketBucket: string,
  outcome: string,
  leagueRates: LeagueRates,
  playerRates: Map<string, any>,
  playerId: string,
  role: 'bat' | 'bowl',
  k: number = 60
): number {
  // League rate
  const leaguePhase = leagueRates[phase as keyof LeagueRates];
  const leagueBucket = leaguePhase?.[wicketBucket];
  const leagueRate = leagueBucket?.rates[outcome] || 0;

  // Player rate
  const player = playerRates.get(playerId);
  const playerKey = `${phase}:${outcome}`;
  const playerRate = role === 'bat' ? player?.batRates?.[playerKey] : player?.bowlRates?.[playerKey];

  if (playerRate !== undefined) {
    const playerBalls = role === 'bat' ? player?.ballsFaced : player?.ballsBowled;
    const weight = (playerBalls || 0) / ((playerBalls || 0) + k);
    return weight * playerRate + (1 - weight) * leagueRate;
  }

  return leagueRate;
}

function sampleOutcome(rates: Record<string, number>): string {
  const rand = Math.random();
  let cum = 0;
  for (const [outcome, prob] of Object.entries(rates)) {
    cum += prob;
    if (rand < cum) return outcome;
  }
  return Object.keys(rates)[0] || 'dot';
}

function runSingleSimulation(
  match: MatchSummary,
  leagueRates: LeagueRates,
  playerRates: Map<string, any>,
  edit?: Edit,
  rng = Math.random
): { won: boolean; runs: number; wickets: number; balls: number } {
  let runs = 0;
  let wickets = 0;
  let ballsFaced = 0;
  const target = match.target;

  // Build batting order
  const battingOrder = [...match.batting_order];
  let batterIdx = 0;
  let striker = battingOrder[batterIdx] || '';
  let nonStriker = battingOrder[batterIdx + 1] || '';

  // Build bowling order
  const bowlingOrder: string[] = [];
  for (let over = 1; over <= 20; over++) {
    if (match.bowling_order[over]) {
      bowlingOrder.push(match.bowling_order[over]!);
    }
  }
  let bowlerIdx = 0;

  const editApplied = edit ? { ...edit } : null;

  for (let over = 1; over <= 20 && wickets < 10 && runs < target && ballsFaced < 120; over++) {
    const phase = getPhase(over);
    const bowler = bowlingOrder[bowlerIdx % bowlingOrder.length] || '';
    const bowlerId = match.player_ids[bowler] || '';

    for (let ballInOver = 1; ballInOver <= 6 && wickets < 10 && runs < target && ballsFaced < 120; ballInOver++) {
      const ballIndex = ballsFaced;
      const wicketsInHand = 10 - wickets;
      const wicketBucket = getWicketBucket(wicketsInHand);

      // Check if edit applies to this ball
      let isEditedBall = false;
      let forcedOutcome: string | null = null;
      let forcedWicket = false;
      let swapBatter: string | null = null;

      if (editApplied && editApplied.ballIndex === ballIndex) {
        isEditedBall = true;
        switch (editApplied.type) {
          case 'change_ball':
            forcedOutcome = editApplied.newOutcome || 'dot';
            break;
          case 'reprieve':
            forcedOutcome = 'dot';
            forcedWicket = false;
            break;
          case 'add_wicket':
            forcedOutcome = 'wicket';
            forcedWicket = true;
            break;
          case 'swap_player':
            swapBatter = editApplied.replacementPlayerId || '';
            break;
        }
      }

      if (swapBatter) {
        striker = swapBatter;
      }

      const strikerId = match.player_ids[striker] || '';

      // Build outcome rates
      const outcomes = ['dot', '1', '2', '3', '4', '6', 'wicket', 'wide', 'noball'];
      const rates: Record<string, number> = {};

      for (const outcome of outcomes) {
        if (outcome === 'wide' || outcome === 'noball') {
          // Simple league rate for extras
          const leaguePhase = leagueRates[phase];
          const leagueBucket = leaguePhase?.[wicketBucket];
          rates[outcome] = leagueBucket?.rates[outcome] || 0.02;
        } else if (outcome === 'wicket') {
          const batRate = getOutcomeRate(phase, wicketBucket, 'wicket', leagueRates, playerRates, strikerId, 'bat');
          const bowlRate = getOutcomeRate(phase, wicketBucket, 'wicket', leagueRates, playerRates, bowlerId, 'bowl');
          rates[outcome] = (batRate + bowlRate) / 2;
        } else {
          const batRate = getOutcomeRate(phase, wicketBucket, outcome, leagueRates, playerRates, strikerId, 'bat');
          const bowlRate = getOutcomeRate(phase, wicketBucket, outcome, leagueRates, playerRates, bowlerId, 'bowl');
          rates[outcome] = (batRate + bowlRate) / 2;
        }
      }

      // Normalize
      const totalRate = Object.values(rates).reduce((a, b) => a + b, 0);
      if (totalRate > 0) {
        for (const k of Object.keys(rates)) {
          rates[k] /= totalRate;
        }
      }

      let outcome: string;
      if (isEditedBall && forcedOutcome) {
        outcome = forcedOutcome;
      } else {
        outcome = sampleOutcome(rates);
      }

      // Apply outcome
      let runsThisBall = 0;
      let isWicket = false;
      let isLegal = true;

      if (outcome === 'wide' || outcome === 'noball') {
        runsThisBall = 1; // Simplified
        isLegal = false;
      } else if (outcome === 'wicket') {
        isWicket = true;
        wickets++;
        batterIdx++;
        if (batterIdx < battingOrder.length) {
          striker = battingOrder[batterIdx];
        }
      } else {
        runsThisBall = parseInt(outcome) || 0;
        runs += runsThisBall;
        if (runsThisBall % 2 === 1) {
          [striker, nonStriker] = [nonStriker, striker];
        }
      }

      if (isLegal) {
        ballsFaced++;
      }

      // Check for over end
      if (isLegal && ballInOver === 6) {
        [striker, nonStriker] = [nonStriker, striker];
        bowlerIdx++;
      }

      if (runs >= target) break;
    }

    if (runs >= target) break;
  }

  return {
    won: runs >= target,
    runs,
    wickets,
    balls: ballsFaced,
  };
}

function runMonteCarlo(
  match: MatchSummary,
  leagueRates: LeagueRates,
  playerRates: Map<string, any>,
  nSims: number = 5000,
  edit?: Edit
): SimResult {
  let wins = 0;
  const runsDist: number[] = [];
  const wicketsDist: number[] = [];
  const ballsDist: number[] = [];
  const trajectories: number[][] = [];

  for (let i = 0; i < nSims; i++) {
    const seededRandom = () => {
      // Simple LCG for reproducibility
      const seed = (i * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const result = runSingleSimulation(match, leagueRates, playerRates, edit, seededRandom);
    if (result.won) wins++;
    runsDist.push(result.runs);
    wicketsDist.push(result.wickets);
    ballsDist.push(result.balls);

    // Store trajectory (win probability over time) - simplified
    const trajectory = new Array(120).fill(0);
    trajectories.push(trajectory);
  }

  return {
    winProb: wins / nSims,
    runsDistribution: runsDist,
    wicketsDistribution: wicketsDist,
    ballsDistribution: ballsDist,
    trajectories,
  };
}

// ─── Narrative Generation ──────────────────────────────────────────────────

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

let aiClient: GoogleGenAI | null = null;
if (GEMINI_API_KEY) {
  aiClient = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
}

const NarrativeSchema = z.object({
  commentator: z.string(),
  hinglish: z.string(),
  plain: z.string(),
  caveat: z.string(),
});

const NarrativeJsonSchema = zodToJsonSchema(NarrativeSchema);

async function callGeminiWithSchema(prompt: string, jsonSchema: any, maxRetries = 2): Promise<any | null> {
  if (!aiClient) return null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await aiClient.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: jsonSchema,
          temperature: 0.3,
          maxOutputTokens: 1000,
        },
      });

      const text = response.text;
      if (!text) return null;

      const parsed = JSON.parse(text);
      return parsed;
    } catch (error) {
      console.error(`Gemini attempt ${attempt + 1} failed:`, error instanceof Error ? error.message : String(error));
      if (attempt === maxRetries - 1) return null;
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  return null;
}

function getFallbackNarrative(
  match: MatchSummary,
  edit: Edit,
  baseline: number,
  counterfactual: number
) {
  const swing = counterfactual - baseline;
  const swingPct = (Math.abs(swing) * 100).toFixed(1);
  const direction = swing > 0 ? 'increased' : 'decreased';
  const battingTeam = match.team2;

  return {
    commentator: `What a turn of events! The edit ${direction} ${battingTeam}'s chances by ${swingPct} percentage points. In the original timeline, ${match.winner} pulled off a stunning chase. But in this alternate reality, the story takes a different path. The crowd holds its breath as every ball rewrites destiny.`,
    hinglish: `Kya baat hai! Edit ne ${battingTeam} ke chances ko ${swingPct}% ${swing > 0 ? 'badha diya' : 'ghata diya'}. Asli match mein ${match.winner} ne jeet liya tha, lekin yeh alternate timeline kuch aur hi kahani bata raha hai. Har ball ke saath match ka hisaab badal raha hai.`,
    plain: `The edit ${direction} ${battingTeam}'s win probability by ${swingPct}%. Originally ${match.winner} won the chase. In this alternate timeline, the outcome shifts. The simulation ran 5,000 times to estimate this change.`,
    caveat: 'Simulations use historical data and are estimates, not predictions.',
  };
}

function guardNumbers(text: string, baseline: number, counterfactual: number, swing: number): string {
  const baselinePct = (baseline * 100).toFixed(1);
  const counterfactualPct = (counterfactual * 100).toFixed(1);
  const swingPct = (Math.abs(swing) * 100).toFixed(1);

  return text
    .replace(/\d+\.?\d*%\s*(?:win|probability|chance)/gi, `${counterfactualPct}% win probability`)
    .replace(/\d+\.?\d*\s*percentage\s*points?/gi, `${swingPct} percentage points`);
}

async function generateNarrativesForMatch(match: MatchSummary): Promise<Record<string, any>> {
  console.log(`\n  Generating narratives for ${match.team1} vs ${match.team2} (${match.match_id})...`);

  // Load data
  const leagueRates = loadLeagueRates();
  const playersData = loadPlayersData();
  const playerRates = getPlayerRatesForMatch(match, leagueRates, playersData);

  // Define common edits to generate narratives for
  const edits: Edit[] = [
    { type: 'reprieve', ballIndex: 0 }, // First ball reprieve
    { type: 'change_ball', ballIndex: 59, newOutcome: '6' }, // 10th over, ball 6
    { type: 'change_ball', ballIndex: 113, newOutcome: '4' }, // 19th over, ball 5
    { type: 'add_wicket', ballIndex: 30 }, // 5th over wicket
    { type: 'swap_player', ballIndex: 40, replacementPlayerId: match.batting_order[2] || '' }, // Middle order swap
  ].filter(e => e.ballIndex < match.balls.length && (e.type !== 'swap_player' || e.replacementPlayerId));

  const narratives: Record<string, any> = {};

  // Run baseline once
  console.log('  Running baseline simulation...');
  const baselineResult = runMonteCarlo(match, leagueRates, playerRates, 5000);

  for (const edit of edits) {
    const editKey = `${edit.type}_${edit.ballIndex}${edit.newOutcome ? `_${edit.newOutcome}` : ''}${edit.replacementPlayerId ? `_${edit.replacementPlayerId}` : ''}`;
    console.log(`  Running simulation for edit: ${editKey}...`);

    const counterfactualResult = runMonteCarlo(match, leagueRates, playerRates, 5000, edit);
    const swing = counterfactualResult.winProb - baselineResult.winProb;

    // Generate narrative
    const prompt = `You are a cricket commentator writing an alternate timeline story.

Match: ${match.team1} vs ${match.team2}
Target: ${match.target}
Original winner: ${match.winner}
Edit: ${edit.type} at ball ${edit.ballIndex + 1}${edit.newOutcome ? ` (${edit.newOutcome})` : ''}${edit.replacementPlayerId ? ` (swapped to ${edit.replacementPlayerId})` : ''}

Simulation results (5,000 runs):
- Baseline win probability: ${(baselineResult.winProb * 100).toFixed(1)}%
- Counterfactual win probability: ${(counterfactualResult.winProb * 100).toFixed(1)}%
- Swing: ${swing > 0 ? '+' : ''}${(swing * 100).toFixed(1)}pp

Write THREE versions (80-120 words each):
1. COMMENTATOR STYLE: Exciting, dramatic, like a TV broadcast
2. HINGLISH STYLE: Mix of Hindi/English, conversational, fan voice
3. PLAIN STYLE: Clear, factual, no fluff

Also add ONE honest caveat sentence (e.g., "This models batting/bowling only; fielding and tactics not simulated.")

Use ONLY the supplied numbers and facts. Never invent events, never claim a catch was dropped unless in data, never predict. Respect real players.`;

    let narrative = await callGeminiWithSchema(prompt, NarrativeJsonSchema);

    if (!narrative) {
      console.log(`    Using fallback narrative for ${editKey}`);
      narrative = getFallbackNarrative(match, edit, baselineResult.winProb, counterfactualResult.winProb);
    } else {
      // Apply number guard
      narrative = {
        commentator: guardNumbers(narrative.commentator, baselineResult.winProb, counterfactualResult.winProb, swing),
        hinglish: guardNumbers(narrative.hinglish, baselineResult.winProb, counterfactualResult.winProb, swing),
        plain: guardNumbers(narrative.plain, baselineResult.winProb, counterfactualResult.winProb, swing),
        caveat: narrative.caveat || 'Simulations use historical data and are estimates, not predictions.',
      };
    }

    narratives[editKey] = {
      edit,
      baseline: baselineResult.winProb,
      counterfactual: counterfactualResult.winProb,
      swing,
      narrative,
    };
  }

  return narratives;
}

// ─── Main ──────────────────────────────────────────────────────────────────

async function main() {
  console.log('=== What-If Machine: Build-time Narrative Generation ===\n');

  if (!fs.existsSync(NARRATIVES_DIR)) {
    fs.mkdirSync(NARRATIVES_DIR, { recursive: true });
  }

  for (const matchId of CURATED_IDS) {
    try {
      const match = loadMatch(matchId);
      const narratives = await generateNarrativesForMatch(match);

      const output = {
        match_id: matchId,
        generated_at: new Date().toISOString(),
        fallback_stories: narratives,
      };

      const outPath = path.join(NARRATIVES_DIR, `${matchId}.json`);
      fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
      console.log(`  ✓ Saved narratives to ${outPath}`);
    } catch (error) {
      console.error(`  ✗ Failed to generate narratives for ${matchId}:`, error);
    }
  }

  console.log('\n=== Narrative Generation Complete ===');
}

main().catch(console.error);