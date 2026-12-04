import { useState, useEffect, useCallback, useRef } from 'react';
import { FullMatchData, Edit, EditType, SimResult } from '../types';
import { Header } from '../components/Header';
import { OverRibbon } from '../components/OverRibbon';
import { RewriteSheet } from '../components/RewriteSheet';
import { SwapPlayerSheet } from '../components/SwapPlayerSheet';
import { RunAnimation } from '../components/RunAnimation';
import { ResultCard } from '../components/ResultCard';
import { WelcomeOverlay, useWelcomeOverlay } from '../components/WelcomeOverlay';
import { GlossaryTooltip, HelpIcon } from '../components/GlossaryTooltip';
import { loadMatchData, loadLeagueRates, loadPlayersData } from '../lib/data';
import { getTeamColors, generateTeamCSSVars } from '../lib/teamColors';
import { formatDate } from '../lib/format';

interface MatchPageProps {
  matchId: string;
  onBack: () => void;
  onSimulationComplete: (results: {
    baseline: any;
    counterfactual: any;
    swing: number;
    pValue: number;
    matchId: string;
    edit: Edit;
  }) => void;
}

// Extended Edit type with UI-friendly fields
interface PendingEdit {
  id: string; // unique identifier for UI
  description: string; // human-readable description
  edit: Edit; // the actual edit
}

export function MatchPage({ matchId, onBack, onSimulationComplete }: MatchPageProps) {
  const [matchData, setMatchData] = useState<FullMatchData | null>(null);
  const [leagueRates, setLeagueRates] = useState<any>(null);
  const [playerRates, setPlayerRates] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Welcome overlay
  const { showWelcome, dismiss, dismissForever } = useWelcomeOverlay();

  // UI State
  const [selectedBallIndex, setSelectedBallIndex] = useState<number | null>(null);
  const [showRewriteSheet, setShowRewriteSheet] = useState(false);
  const [showSwapSheet, setShowSwapSheet] = useState(false);
  const [editType, setEditType] = useState<EditType>('change_ball');
  const [simulating, setSimulating] = useState(false);
  const [simulationPhase, setSimulationPhase] = useState<'baseline' | 'counterfactual' | 'done'>('baseline');
  const [baselineResult, setBaselineResult] = useState<any>(null);
  const [counterfactualResult, setCounterfactualResult] = useState<any>(null);
  const [trajectories, setTrajectories] = useState<number[][]>([]);
  const [showResultCard, setShowResultCard] = useState(false);
  const [swingMarkers, _setSwingMarkers] = useState<number[]>([]);

  // Multiple edits state
  const [pendingEdits, setPendingEdits] = useState<PendingEdit[]>([]);
  const [editIdCounter, setEditIdCounter] = useState(0);

  // Apply team colors to document
  useEffect(() => {
    if (matchData) {
      const vars = generateTeamCSSVars(matchData.team1, matchData.team2);
      Object.entries(vars).forEach(([key, value]) => {
        document.documentElement.style.setProperty(key, value);
      });
    }
    return () => {
      // Clean up CSS vars
      ['--team1-primary', '--team1-secondary', '--team1-light', '--team1-dark',
       '--team2-primary', '--team2-secondary', '--team2-light', '--team2-dark'].forEach(key => {
        document.documentElement.style.removeProperty(key);
      });
    };
  }, [matchData]);

  // Load data
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [matchRes, leagueRes, playersRes] = await Promise.all([
          loadMatchData(matchId),
          loadLeagueRates(),
          loadPlayersData(),
        ]);
        setMatchData(matchRes);
        setLeagueRates(leagueRes);

        const playerMap = new Map<string, any>();
        for (const [id, data] of Object.entries(playersRes)) {
          playerMap.set(id, data);
        }
        setPlayerRates(playerMap);
        setLoading(false);
      } catch (e) {
        setError('FAILED TO LOAD MATCH DATA. PLEASE TRY AGAIN.');
        setLoading(false);
      }
    }
    loadData();
  }, [matchId]);

  // Refs for values accessed in async worker callbacks
  const baselineResultRef = useRef<SimResult | null>(null);
  const simulationPhaseRef = useRef<'baseline' | 'counterfactual' | 'done'>('baseline');

  // Transform matchData to engine format
  const transformMatchDataForEngine = useCallback((data: FullMatchData) => {
    // Determine batting/bowling teams (second innings chase)
    const battingTeam = data.team2;
    const bowlingTeam = data.team1;

    // Get unique bowlers from bowling_order
    const bowlerNames = Object.values(data.bowling_order);
    const availableBowlers = [...new Set(bowlerNames)];

    // Transform ball log from snake_case (UI) to camelCase (engine)
    const transformBall = (ball: any) => ({
      over: ball.over,
      ball: ball.ball,
      actualDelivery: ball.actualDelivery || `${ball.over}.${ball.ball}`,
      batter: ball.batter,
      bowler: ball.bowler,
      nonStriker: ball.non_striker,
      outcome: ball.outcome,
      batterRuns: ball.batter_runs,
      extras: ball.extras,
      totalRuns: ball.total_runs,
      wicket: ball.wicket,
      wicketKind: ball.wicket_kind,
      playerOut: ball.player_out,
      fielders: ball.fielders,
      isFreeHit: ball.isFreeHit || false,
    });

    return {
      target: data.target,
      battingTeam,
      bowlingTeam,
      battingOrder: data.batting_order,
      bowlingOrder: data.bowling_order,
      availableBowlers,
      playerIds: data.player_ids,
      ballLog: data.balls.map(transformBall),
      season: data.season,
    };
  }, []);

  // Run simulation with Web Worker - accepts multiple edits
  const runSimulation = useCallback(async (edits: Edit[]) => {
    if (!matchData || !leagueRates || !edits || edits.length === 0) return;

    setSimulating(true);
    setSimulationPhase('baseline');
    setBaselineResult(null);
    setCounterfactualResult(null);
    setTrajectories([]);
    setShowResultCard(false);

    // Initialize refs
    baselineResultRef.current = null;
    simulationPhaseRef.current = 'baseline';

    // Transform matchData for engine
    const engineMatchData = transformMatchDataForEngine(matchData);

    // Initialize Web Worker
    const worker = new Worker(new URL('../workers/simWorker.ts', import.meta.url), { type: 'module' });

    // Single call - engine runs both baseline and counterfactual with common random numbers
    worker.postMessage({
      type: 'simulate',
      payload: {
        matchData: engineMatchData,
        leagueRates,
        playerRates: Object.fromEntries(playerRates),
        pressureAdjustment: { enabled: false, multipliers: { powerplay: {}, middle: {}, death: {} } },
        config: { nSims: 5000, seed: Date.now(), calibrationShrinkage: 0.15 },
        edits,
      },
    });

    worker.onmessage = (event) => {
      const { type, payload } = event.data;
      if (type === 'progress') {
        // Progress updates handled by RunAnimation
      } else if (type === 'result') {
        // Worker now sends single response with both baseline and counterfactual
        const { baseline, counterfactual, deltaPct, sampleTrajectories } = payload;

        setBaselineResult(baseline);
        setCounterfactualResult(counterfactual);
        setTrajectories(sampleTrajectories || []);
        simulationPhaseRef.current = 'done';
        setSimulationPhase('done');
        setSimulating(false);

        // Calculate swing and p-value (deltaPct is already in percentage points)
        const swing = deltaPct / 100; // Convert to 0-1 range
        const n = 5000;
        const p1 = baseline.winProb;
        const p2 = counterfactual.winProb;
        const se = Math.sqrt(p1 * (1 - p1) / n + p2 * (1 - p2) / n);
        const z = Math.abs(swing) / se;
        const erf = (x: number) => {
          const sign = x < 0 ? -1 : 1;
          x = Math.abs(x);
          const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
          const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
          const t = 1 / (1 + p * x);
          const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
          return sign * y;
        };
        const pValue = 2 * (1 - 0.5 * (1 + erf(z / Math.sqrt(2))));

        // For backward compatibility, pass the first edit to onSimulationComplete
        onSimulationComplete({
          baseline,
          counterfactual,
          swing,
          pValue,
          matchId,
          edit: edits[0],
        });
        setShowResultCard(true);
      } else if (type === 'trajectories') {
        setTrajectories(payload);
      } else if (type === 'error') {
        setError(payload.message);
        setSimulating(false);
      }
    };

    worker.onerror = () => {
      setError('SIMULATION FAILED. PLEASE TRY AGAIN.');
      setSimulating(false);
    };
  }, [matchData, leagueRates, playerRates, matchId, onSimulationComplete]);

  // Helper to convert ballIndex to over/ball for engine
  const convertEditForEngine = useCallback((edit: Edit, matchData: FullMatchData) => {
    const ball = matchData.balls[edit.ballIndex];
    if (!ball) return edit;

    const engineEdit: any = { ...edit };
    delete engineEdit.ballIndex;
    engineEdit.over = ball.over;
    engineEdit.ball = ball.ball;

    // Handle type-specific conversions
    if (edit.type === 'reprieve') {
      // reprieve needs runsInstead - default to 0 (dot ball)
      engineEdit.runsInstead = 0;
    }
    if (edit.type === 'swap_player') {
      // swap_player needs role, outPlayerId, inPlayerId, fromBall
      engineEdit.role = 'bat';
      engineEdit.outPlayerId = matchData.player_ids[ball.batter] || ball.batter;
      engineEdit.inPlayerId = edit.replacementPlayerId || '';
      engineEdit.fromBall = { over: ball.over, ball: ball.ball };
    }
    return engineEdit;
  }, []);

  // Generate human-readable description for an edit
  const getEditDescription = useCallback((edit: Edit, matchData: FullMatchData): string => {
    // Find ball info for display
    let overBall = '?';
    if (edit.ballIndex !== undefined && matchData.balls[edit.ballIndex]) {
      const ball = matchData.balls[edit.ballIndex];
      overBall = `${ball.over}.${ball.ball}`;
    } else if ('over' in edit && 'ball' in edit && edit.over && edit.ball) {
      overBall = `${edit.over}.${edit.ball}`;
    }

    switch (edit.type) {
      case 'change_ball':
        return `BALL ${overBall}: CHANGE OUTCOME TO ${(edit as any).newOutcome?.toUpperCase()}`;
      case 'reprieve':
        return `BALL ${overBall}: REPRIEVE - SCORED ${(edit as any).runsInstead} RUN${(edit as any).runsInstead !== 1 ? 'S' : ''} INSTEAD OF WICKET`;
      case 'add_wicket':
        return `BALL ${overBall}: ADD WICKET`;
      case 'swap_player': {
        const role = (edit as any).role === 'bat' ? 'BATTER' : 'BOWLER';
        const fromBall = (edit as any).fromBall;
        const from = fromBall === 'start' ? 'START OF INNINGS' :
          (fromBall && typeof fromBall === 'object') ? `BALL ${fromBall.over}.${fromBall.ball}` : '?';
        return `SWAP ${role}: ${(edit as any).outPlayerId} → ${(edit as any).inPlayerId} FROM ${from}`;
      }
      default:
        return 'UNKNOWN EDIT';
    }
  }, []);

  // Add edit to pending list
  const addPendingEdit = useCallback((edit: Edit) => {
    if (!matchData) return;
    const engineEdit = convertEditForEngine(edit, matchData);
    const newPendingEdit: PendingEdit = {
      id: `edit_${Date.now()}_${editIdCounter}`,
      description: getEditDescription(engineEdit, matchData),
      edit: engineEdit,
    };
    setPendingEdits(prev => [...prev, newPendingEdit]);
    setEditIdCounter(prev => prev + 1);
    // Close sheets
    setShowRewriteSheet(false);
    setShowSwapSheet(false);
    setSelectedBallIndex(null);
  }, [matchData, convertEditForEngine, getEditDescription, editIdCounter]);

  // Remove a pending edit
  const removePendingEdit = useCallback((editId: string) => {
    setPendingEdits(prev => prev.filter(e => e.id !== editId));
  }, []);

  // Clear all pending edits
  const clearPendingEdits = useCallback(() => {
    setPendingEdits([]);
  }, []);

  // Run simulation with all pending edits
  const runAllSimulations = useCallback(async () => {
    if (!matchData || pendingEdits.length === 0) return;
    // Convert PendingEdit[] to Edit[] for engine
    const engineEdits = pendingEdits.map((p) => p.edit);
    await runSimulation(engineEdits);
  }, [matchData, pendingEdits, runSimulation]);

  // Handle edit submission from rewrite sheet - now adds to pending list
  const handleEditSubmit = useCallback(async (edit: Edit) => {
    addPendingEdit(edit);
  }, [addPendingEdit]);

  // Handle ball click - open rewrite sheet
  const handleBallClick = useCallback((ballIndex: number) => {
    setSelectedBallIndex(ballIndex);
    setEditType('change_ball');
    setShowRewriteSheet(true);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-fade-in-down">
          <div className="relative mx-auto mb-6">
            <div className="w-16 h-16 rounded border-4 border-neon-cyan/30 border-t-neon-cyan animate-pixel-spin" />
            <div className="absolute inset-0 w-16 h-16 rounded border-4 border-neon-magenta/30 border-t-neon-magenta animate-pixel-spin" style={{ animationDirection: 'reverse', animationDuration: '2s' }} />
          </div>
          <p className="arcade-title text-sm animate-pixel-pulse">LOADING MATCH DATA...</p>
          <p className="sr-only">Loading match data...</p>
        </div>
      </div>
    );
  }

  if (error || !matchData) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="card p-8 max-w-md text-center animate-fade-in-up" style={{ borderColor: '#cc0044' }}>
          <div className="w-16 h-16 rounded mx-auto mb-4 flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #cc0044, #ff0066)' }}>
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p className="text-neon-magenta mb-4 text-lg">{error || 'MATCH NOT FOUND'}</p>
          <button onClick={onBack} className="btn-danger">[BACK TO MATCHES]</button>
        </div>
      </div>
    );
  }

  const battingTeam = matchData.team2; // Second innings batting team
  const bowlingTeam = matchData.team1;

  return (
    <div className="min-h-screen relative" style={matchData ? generateTeamCSSVars(matchData.team1, matchData.team2) as React.CSSProperties : {}}>
      {/* Cricket background decorations */}
      <div className="cricket-bg" aria-hidden="true" />
      <div className="cricket-bat-bg" aria-hidden="true" />

      <Header onHomeClick={onBack} />

      <main className="container mx-auto px-4 py-6 max-w-4xl relative z-10">
        {/* Match Header */}
        <MatchHeader
          matchData={matchData}
          battingTeam={battingTeam}
          bowlingTeam={bowlingTeam}
          onBack={onBack}
        />

        {/* Over Ribbon - Ball by ball timeline */}
        <section className="mb-6 animate-fade-in-up" aria-label="Ball by ball timeline">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="arcade-title text-sm flex items-center gap-2">
              <span className="badge badge-cyan px-3 py-1">TIMELINE</span>
              CHASE TIMELINE
              <GlossaryTooltip term="chase" position="top">
                <HelpIcon term="chase" label="WHAT IS A RUN CHASE?" />
              </GlossaryTooltip>
            </h2>
            <div className="flex items-center gap-2 text-xs text-gray-400 font-mono uppercase tracking-wider">
              <span className="flex items-center gap-1 px-2 py-1 rounded border-2" style={{ background: 'rgba(255,204,0,0.1)', borderColor: '#cc9900' }}>
                <span className="w-2 h-2 rounded bg-amber-400 animate-pixel-pulse" />
                <span className="text-amber-300">KEY MOMENTS HIGHLIGHTED</span>
              </span>
            </div>
          </div>
          <OverRibbon
            balls={matchData.balls}
            battingTeam={battingTeam}
            swingMarkers={swingMarkers}
            onBallClick={handleBallClick}
            selectedBallIndex={selectedBallIndex ?? undefined}
          />
        </section>

        {/* Run Animation during simulation */}
        {(simulating || simulationPhase === 'counterfactual') && (
          <RunAnimation
            trajectories={trajectories}
            target={matchData.target}
            phase={simulationPhase}
            baselineWinProb={baselineResult?.winProb}
            counterfactualWinProb={counterfactualResult?.winProb}
            isComplete={simulationPhase === 'done'}
          />
        )}

        {/* Result Card */}
        {showResultCard && baselineResult && counterfactualResult && (
          <ResultCard
            matchData={matchData}
            baseline={baselineResult}
            counterfactual={counterfactualResult}
            editType={editType}
            selectedBallIndex={selectedBallIndex}
            swing={counterfactualResult.winProb - baselineResult.winProb}
            pValue={0.05} // Will be calculated properly
            onNewEdit={() => {
              setShowResultCard(false);
              setSelectedBallIndex(null);
              setBaselineResult(null);
              setCounterfactualResult(null);
              clearPendingEdits();
            }}
            onBack={onBack}
          />
        )}

        {/* Pending Edits List - shown when there are pending edits */}
        {!simulating && !baselineResult && pendingEdits.length > 0 && !showResultCard && (
          <div className="card mb-6 animate-fade-in-up hover-lift" style={{ borderColor: 'rgba(0,255,204,0.3)' }}>
            <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: '#003322' }}>
              <h3 className="arcade-title text-xs flex items-center gap-2">
                <svg className="w-4 h-4 text-neon-yellow" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                PENDING CHANGES ({pendingEdits.length})
              </h3>
              <button
                onClick={clearPendingEdits}
                className="btn-secondary text-xs"
                aria-label="Clear all pending edits"
              >
                [CLEAR ALL]
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: '#003322' }}>
              {pendingEdits.map((pendingEdit) => (
                <div key={pendingEdit.id} className="p-4 flex items-center justify-between gap-4 hover-lift animate-fade-in-up"
                     style={{ background: 'linear-gradient(135deg, rgba(0,255,204,0.05) 0%, rgba(0,204,255,0.02) 100%)' }}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-bold font-mono truncate uppercase tracking-wider">{pendingEdit.description}</p>
                    <p className="text-[10px] text-gray-500 mt-0.5 uppercase tracking-wider">
                      TYPE: {pendingEdit.edit.type.replace('_', ' ').toUpperCase()}
                      {pendingEdit.edit.ballIndex !== undefined && ` • BALL INDEX: ${pendingEdit.edit.ballIndex}`}
                    </p>
                  </div>
                  <button
                    onClick={() => removePendingEdit(pendingEdit.id)}
                    className="p-2 text-gray-500 hover:text-neon-magenta hover:bg-red-500/10 rounded border-2 transition-all duration-200 flex-shrink-0"
                    style={{ borderColor: '#333333' }}
                    aria-label={`REMOVE EDIT: ${pendingEdit.description}`}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
            <div className="p-4 border-t" style={{ borderColor: '#003322', background: 'linear-gradient(135deg, rgba(0,255,204,0.05) 0%, rgba(0,204,255,0.02) 100%)' }}>
              <button
                onClick={runAllSimulations}
                disabled={simulating}
                className="btn-primary w-full px-8 py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {simulating ? 'SIMULATING...' : 'RUN SIMULATION WITH ALL CHANGES (5,000 ITERATIONS)'}
              </button>
              <p className="text-[10px] text-gray-500 mt-2 text-center font-mono uppercase tracking-wider">TAKES ~10-15 SECONDS. RUNS IN THE WHAT-IF MACHINE.</p>
            </div>
          </div>
        )}

        {/* Start simulation prompt when not simulating and no results, and no pending edits */}
        {!simulating && !baselineResult && pendingEdits.length === 0 && selectedBallIndex !== null && !showResultCard && (
          <div className="card p-6 text-center animate-fade-in-up hover-lift" style={{ borderColor: 'rgba(0,255,204,0.2)' }}>
            <div className="w-12 h-12 rounded mx-auto mb-4 flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg, rgba(0,255,204,0.2) 0%, rgba(0,204,255,0.1) 100%)', border: '3px solid #00ffcc' }}>
              <svg className="w-7 h-7 text-neon-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-gray-300 mb-2 text-lg font-mono uppercase tracking-wider">CLICK A BALL IN THE TIMELINE TO ADD AN EDIT, OR SELECT MULTIPLE BALLS TO BUILD A SCENARIO.</p>
            <p className="text-sm text-gray-500 uppercase tracking-wider">YOUR EDITS WILL APPEAR ABOVE BEFORE YOU ACTIVATE THE WHAT-IF MACHINE.</p>
          </div>
        )}

        {/* Show prompt when no ball selected and no pending edits */}
        {!simulating && !baselineResult && pendingEdits.length === 0 && selectedBallIndex === null && !showResultCard && (
          <div className="card p-8 text-center animate-fade-in-up hover-lift" style={{ borderColor: 'rgba(0,255,204,0.15)' }}>
            <div className="w-16 h-16 rounded mx-auto mb-4 flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg, rgba(255,204,0,0.15) 0%, rgba(255,255,0,0.1) 100%)', border: '3px solid #ffcc00' }}>
              <svg className="w-8 h-8 text-neon-yellow" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-gray-300 mb-2 text-lg font-mono uppercase tracking-wider">SELECT A MOMENT IN THE TIMELINE TO BEGIN YOUR JOURNEY.</p>
            <p className="text-sm text-gray-500 uppercase tracking-wider">CLICK ANY BALL ABOVE TO REWRITE HISTORY.</p>
          </div>
        )}
      </main>

      {/* Rewrite Sheet - Mobile bottom sheet / Desktop side panel */}
      {showRewriteSheet && selectedBallIndex !== null && (
        <RewriteSheet
          matchData={matchData}
          ballIndex={selectedBallIndex}
          editType={editType}
          onEditTypeChange={setEditType}
          onSubmit={handleEditSubmit}
          onCancel={() => { setShowRewriteSheet(false); setSelectedBallIndex(null); }}
          onSwapPlayer={() => { setShowRewriteSheet(false); setShowSwapSheet(true); }}
        />
      )}

      {/* Swap Player Sheet */}
      {showSwapSheet && selectedBallIndex !== null && (
        <SwapPlayerSheet
          matchData={matchData}
          ballIndex={selectedBallIndex}
          playerRates={playerRates}
          onSubmit={(edit) => handleEditSubmit(edit)}
          onCancel={() => { setShowSwapSheet(false); setSelectedBallIndex(null); }}
        />
      )}

      {/* Welcome Overlay for first-time users */}
      <WelcomeOverlay
        isOpen={showWelcome}
        onClose={dismiss}
        onDontShowAgain={dismissForever}
      />
    </div>
  );
}

function MatchHeader({
  matchData,
  battingTeam,
  bowlingTeam,
  onBack
}: {
  matchData: FullMatchData;
  battingTeam: string;
  bowlingTeam: string;
  onBack: () => void;
}) {
  const battingColors = getTeamColors(battingTeam);
  const bowlingColors = getTeamColors(bowlingTeam);
  const isChaseWon = matchData.winner === battingTeam;

  return (
    <div className="mb-6 animate-fade-in-down">
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="btn-secondary p-2 text-xs" aria-label="BACK TO MATCHES" style={{ minWidth: 'auto', padding: '8px' }}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex-1 text-center px-4">
          <p className="text-xs text-gray-400 font-mono uppercase tracking-wider">{formatDate(matchData.date)} • {matchData.venue.split(',')[0]}</p>
        </div>
        <div className="w-10" />
      </div>

      <div className="card overflow-hidden relative hover-lift" style={{ borderColor: '#003322' }}>
        {/* Animated background */}
        <div className="absolute inset-0 opacity-10" style={{ background: `linear-gradient(135deg, ${bowlingColors.primary}33 0%, ${battingColors.primary}33 100%)` }} />

        <div className="grid grid-cols-3 gap-0 relative z-10">
          {/* Team 1 (bowling) */}
          <div className="p-5 text-center relative overflow-hidden"
               style={{ background: `linear-gradient(180deg, ${bowlingColors.primary}22 0%, ${bowlingColors.primary}11 100%)`, borderRight: '3px solid', borderColor: bowlingColors.primary }}>
            <div className="absolute inset-0 opacity-10" style={{ background: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='50' cy='50' r='40' fill='none' stroke='%23fff' stroke-width='0.5'/%3E%3C/svg%3E")` }} />
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">BOWLING</p>
            <p className="font-bold text-lg text-white mb-2" style={{ textShadow: `0 0 10px ${bowlingColors.primary}` }}>{bowlingTeam}</p>
            <div className="mt-2 flex justify-center">
              <span className="text-[9px] px-2 py-0.5 rounded border-2 font-bold" style={{ background: `${bowlingColors.primary}40`, color: bowlingColors.light, borderColor: bowlingColors.primary }}>
                FIELDING FIRST
              </span>
            </div>
          </div>

          {/* Score */}
          <div className="p-5 text-center border-x relative" style={{ borderColor: '#003322' }}>
            <div className="absolute inset-0 opacity-5" style={{ background: 'linear-gradient(180deg, #0088cc 0%, #00ccff 100%)' }} />
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">TARGET</p>
            <p className="arcade-title text-2xl text-neon-cyan mb-2">{matchData.target}</p>
            <div className="flex items-center justify-center gap-2">
              <span className={`badge ${isChaseWon ? 'badge-green' : 'badge-red'} px-3 py-1.5 flex items-center gap-1`}>
                {isChaseWon ? (
                  <>
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    CHASE SUCCESS
                  </>
                ) : (
                  <>
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    CHASE FAILED
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Team 2 (batting) */}
          <div className="p-5 text-center relative overflow-hidden"
               style={{ background: `linear-gradient(180deg, ${battingColors.primary}22 0%, ${battingColors.primary}11 100%)` }}>
            <div className="absolute inset-0 opacity-10" style={{ background: `url("data:image/svg+xml,%3Csvg viewBox='0 0 100 100' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='50' cy='50' r='40' fill='none' stroke='%23fff' stroke-width='0.5'/%3E%3C/svg%3E")` }} />
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">BATTING</p>
            <p className="font-bold text-lg text-white mb-2" style={{ textShadow: `0 0 10px ${battingColors.primary}` }}>{battingTeam}</p>
            <div className="mt-2 flex justify-center">
              <span className="text-[9px] px-2 py-0.5 rounded border-2 font-bold" style={{ background: `${battingColors.primary}40`, color: battingColors.light, borderColor: battingColors.primary }}>
                CHASING
              </span>
            </div>
          </div>
        </div>

        {/* Current score */}
        <div className="px-5 py-4 border-t relative" style={{ borderColor: '#003322', background: 'linear-gradient(135deg, rgba(0,255,204,0.05) 0%, rgba(0,204,255,0.02) 100%)' }}>
          <div className="flex items-center justify-center gap-8 text-sm flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-[10px] font-bold uppercase tracking-wider">RUNS</span>
              <span className="arcade-title text-xl text-neon-cyan" style={{ textShadow: '0 0 10px rgba(0,204,255,0.5)' }}>
                {matchData.balls.reduce((sum, b) => sum + b.total_runs, 0)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-[10px] font-bold uppercase tracking-wider">WICKETS</span>
              <span className="arcade-title text-xl text-neon-magenta" style={{ textShadow: '0 0 10px rgba(255,0,102,0.5)' }}>
                {matchData.balls.filter(b => b.wicket).length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-[10px] font-bold uppercase tracking-wider">BALLS</span>
              <span className="arcade-title text-xl text-neon-yellow" style={{ textShadow: '0 0 10px rgba(255,204,0,0.5)' }}>
                {matchData.balls.filter(b => b.outcome !== 'wide' && b.outcome !== 'noball').length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}