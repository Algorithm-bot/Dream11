import { loadMatchData, loadLeagueRates, loadPlayersData } from './src/lib/data.ts';
import { simulateMatch, LeagueRates } from './src/engine/simulate.ts';

// Copy transformLeagueRates from simWorker
interface UIPhaseBucketRates {
  rates: Record<string, number>;
  total_balls: number;
}

interface UILegueRates {
  powerplay: Record<string, UIPhaseBucketRates>;
  middle: Record<string, UIPhaseBucketRates>;
  death: Record<string, UIPhaseBucketRates>;
}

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

async function test() {
  const matchData = await loadMatchData('1');
  const leagueRatesUI = await loadLeagueRates();
  const playersData = await loadPlayersData();

  console.log('Match data loaded:', matchData.team1, 'vs', matchData.team2);
  console.log('Target:', matchData.target);
  console.log('Balls:', matchData.balls.length);
  console.log('Sample ball:', JSON.stringify(matchData.balls[0], null, 2));

  // Transform league rates
  const leagueRates = transformLeagueRates(leagueRatesUI);
  console.log('\nLeague rates transformed');
  console.log('Sample powerplay 9-10:', JSON.stringify(leagueRates.powerplay['9-10'], null, 2));

  // Transform player rates (just use the raw data as Map)
  const playerRatesMap = new Map();
  for (const [id, data] of Object.entries(playersData)) {
    playerRatesMap.set(id, data);
  }
  console.log('\nPlayer rates count:', playerRatesMap.size);

  // Build engine match data
  const battingTeam = matchData.team2;
  const bowlingTeam = matchData.team1;
  const bowlerNames = Object.values(matchData.bowling_order);
  const availableBowlers = [...new Set(bowlerNames)];

  const engineMatchData = {
    target: matchData.target,
    battingTeam,
    bowlingTeam,
    battingOrder: matchData.batting_order,
    bowlingOrder: matchData.bowling_order,
    availableBowlers,
    playerIds: matchData.player_ids,
    ballLog: matchData.balls,
    season: matchData.season,
  };

  console.log('\nRunning simulation...');

  // Test with a simple edit - change first ball from whatever to 6
  const edit = {
    type: 'change_ball' as const,
    over: matchData.balls[0].over,
    ball: matchData.balls[0].ball,
    newOutcome: '6' as const,
  };

  const result = simulateMatch({
    matchData: engineMatchData,
    leagueRates,
    playerRates: playerRatesMap,
    pressureAdjustment: { enabled: false, multipliers: { powerplay: {}, middle: {}, death: {} } },
    config: { nSims: 100, seed: 12345, calibrationShrinkage: 0.15 },
    edit,
    onProgress: (p) => console.log('Progress:', p.completed, '/', p.total, 'baselineWins:', p.baselineWins, 'editedWins:', p.editedWins),
  });

  console.log('\n=== RESULT ===');
  console.log('Baseline win %:', result.baselineWinPct);
  console.log('Edited win %:', result.editedWinPct);
  console.log('Delta:', result.deltaPct);
}

test().catch(console.error);
