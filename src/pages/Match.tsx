import { useState, useEffect, useCallback, useRef } from 'react';
import { FullMatchData, Edit, EditType, SimResult } from '../types';
import { OverRibbon } from '../components/OverRibbon';
import { RewriteSheet } from '../components/RewriteSheet';
import { SwapPlayerSheet } from '../components/SwapPlayerSheet';
import { RunAnimation } from '../components/RunAnimation';
import { ResultCard } from '../components/ResultCard';
import { WelcomeOverlay, useWelcomeOverlay } from '../components/WelcomeOverlay';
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
        setError('Failed to load match data. Please try again.');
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
      setError('Simulation failed. Please try again.');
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
        return `Ball ${overBall}: Change outcome to ${(edit as any).newOutcome?.toUpperCase()}`;
      case 'reprieve':
        return `Ball ${overBall}: Reprieve - scored ${(edit as any).runsInstead} run${(edit as any).runsInstead !== 1 ? 's' : ''} instead of wicket`;
      case 'add_wicket':
        return `Ball ${overBall}: Add wicket`;
      case 'swap_player': {
        const role = (edit as any).role === 'bat' ? 'Batter' : 'Bowler';
        const fromBall = (edit as any).fromBall;
        const from = fromBall === 'start' ? 'Start of innings' :
          (fromBall && typeof fromBall === 'object') ? `Ball ${fromBall.over}.${fromBall.ball}` : '?';
        return `Swap ${role}: ${(edit as any).outPlayerId} → ${(edit as any).inPlayerId} from ${from}`;
      }
      default:
        return 'Unknown edit';
    }
  }, []);

  // Add edit to pending list - replace existing edit for same ball
 const addPendingEdit = useCallback((edit: Edit) => {
    if (!matchData) return;
    const engineEdit = convertEditForEngine(edit, matchData);
    const newPendingEdit: PendingEdit = {
      id: `edit_${Date.now()}_${editIdCounter}`,
      description: getEditDescription(engineEdit, matchData),
      edit: engineEdit,
    };

    setPendingEdits(prev => {
      const filtered = prev.filter(item => {
        const existing = item.edit as any;
        if (existing.over !== undefined && engineEdit.over !== undefined) {
          return !(existing.over === engineEdit.over && existing.ball === engineEdit.ball);
        }
        if (existing.ballIndex !== undefined && (edit as any).ballIndex !== undefined) {
          return existing.ballIndex !== (edit as any).ballIndex;
        }
        return true;
      });
      return [...filtered, newPendingEdit];
    });

    setEditIdCounter(prev => prev + 1);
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
            <div className="w-16 h-16 rounded-full border-4 border-[var(--color-primary-light)] border-t-primary animate-spin" />
          </div>
          <p className="text-heading font-bold text-primary animate-pulse">Loading match data…</p>
          <p className="sr-only">Loading match data...</p>
        </div>
      </div>
    );
  }

  if (error || !matchData) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="card-elevated p-8 max-w-md text-center animate-fade-in-up" style={{ borderColor: 'var(--color-error)' }}>
          <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'var(--gradient-error)' }}>
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <p className="text-error mb-4 text-lg">{error || 'Match not found'}</p>
          <button onClick={onBack} className="btn-danger">Back to Matches</button>
        </div>
      </div>
    );
  }

  const battingTeam = matchData.team2; // Second innings batting team
  const bowlingTeam = matchData.team1;

  return (
    <div className="min-h-screen" style={matchData ? generateTeamCSSVars(matchData.team1, matchData.team2) as React.CSSProperties : {}}>

      <main className="container-main py-8 md:py-12 relative z-10">
        {/* Match Header */}
        <MatchHeader
          matchData={matchData}
          battingTeam={battingTeam}
          bowlingTeam={bowlingTeam}
          onBack={onBack}
        />

        {/* Over Ribbon - Ball by ball timeline */}
        <section className="mb-8 animate-fade-in-up" aria-label="Ball by ball timeline">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-heading font-bold flex items-center gap-3">
              <span className="badge-primary px-3 py-1">Timeline</span>
              Chase Timeline
            </h2>
            <div className="flex items-center gap-2 text-caption text-muted font-mono">
              <span className="flex items-center gap-1 px-2 py-1 rounded border badge-warning">
                <span className="w-2 h-2 rounded bg-[var(--color-warning)] animate-pulse" />
                <span>Key moments highlighted</span>
              </span>
            </div>
          </div>
          <OverRibbon
  balls={matchData.balls}
  battingTeam={battingTeam}
  swingMarkers={swingMarkers}
  onBallClick={handleBallClick}
  selectedBallIndex={selectedBallIndex ?? undefined}
  pendingEdits={pendingEdits}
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
          <div className="card-elevated mb-8 animate-fade-in-up hover-lift">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="text-subheading font-bold flex items-center gap-2">
                <svg className="w-4 h-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                Pending Changes ({pendingEdits.length})
              </h3>
              <button
                onClick={clearPendingEdits}
                className="btn-ghost text-sm"
                aria-label="Clear all pending edits"
              >
                Clear All
              </button>
            </div>
            <div className="divide-y divide-[var(--color-border)]">
              {pendingEdits.map((pendingEdit) => (
                <div key={pendingEdit.id} className="p-4 flex items-center justify-between gap-4 hover-lift animate-fade-in-up">
                  <div className="flex-1 min-w-0">
                    <p className="text-body font-semibold font-mono truncate">{pendingEdit.description}</p>
                    <p className="text-caption text-muted mt-0.5">
                      Type: {pendingEdit.edit.type.replace('_', ' ')}
                      {pendingEdit.edit.ballIndex !== undefined && ` • Ball index: ${pendingEdit.edit.ballIndex}`}
                    </p>
                  </div>
                  <button
                    onClick={() => removePendingEdit(pendingEdit.id)}
                    className="btn-ghost p-2 text-muted hover:text-error hover:bg-[var(--color-error-light)] rounded-lg flex-shrink-0 transition-colors"
                    aria-label={`Remove edit: ${pendingEdit.description}`}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-[var(--color-border)] bg-[var(--color-bg-hover)]">
              <button
                onClick={runAllSimulations}
                disabled={simulating}
                className="btn-primary w-full px-8 py-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {simulating ? 'Simulating…' : 'Run Simulation with All Changes (5,000 iterations)'}
              </button>
              <p className="text-caption text-muted mt-2 text-center font-mono">Takes ~10-15 seconds. Runs in the What-If Machine.</p>
            </div>
          </div>
        )}

        {/* Start simulation prompt when not simulating and no results, and no pending edits */}
        {!simulating && !baselineResult && pendingEdits.length === 0 && selectedBallIndex !== null && !showResultCard && (
          <div className="card p-6 text-center animate-fade-in-up hover-lift">
            <div className="w-12 h-12 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'var(--gradient-primary-light)' }}>
              <svg className="w-7 h-7 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-body text-secondary mb-2 font-mono">Click a ball in the timeline to add an edit, or select multiple balls to build a scenario.</p>
            <p className="text-sm text-muted">Your edits will appear above before you activate the What-If Machine.</p>
          </div>
        )}

        {/* Show prompt when no ball selected and no pending edits */}
        {!simulating && !baselineResult && pendingEdits.length === 0 && selectedBallIndex === null && !showResultCard && (
          <div className="card p-8 text-center animate-fade-in-up hover-lift">
            <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ background: 'var(--gradient-warning-light)' }}>
              <svg className="w-8 h-8 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-body text-secondary mb-2 font-mono">Select a moment in the timeline to begin your journey.</p>
            <p className="text-sm text-muted">Click any ball above to rewrite history.</p>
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
    <div className="mb-8 animate-fade-in-down">
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="btn-ghost p-2" aria-label="Back to matches">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="flex-1 text-center px-4">
          <p className="text-caption text-muted font-mono">{formatDate(matchData.date)} • {matchData.venue.split(',')[0]}</p>
        </div>
        <div className="w-10" />
      </div>

      <div className="card-elevated overflow-hidden relative hover-lift">
        <div className="grid grid-cols-3 gap-0 relative">
          {/* Team 1 (bowling) */}
          <div className="p-5 text-center relative overflow-hidden border-r border-[var(--color-border)]" style={{ background: `linear-gradient(180deg, ${bowlingColors.primary}15 0%, ${bowlingColors.primary}08 100%)` }}>
            <p className="text-caption font-semibold uppercase tracking-wider text-muted mb-1">Bowling</p>
            <p className="font-bold text-lg text-primary mb-2" style={{ color: `var(--team1-primary)` }}>{bowlingTeam}</p>
            <div className="mt-2 flex justify-center">
              <span className="text-caption px-2 py-0.5 rounded-full font-medium" style={{ background: `${bowlingColors.primary}20`, color: bowlingColors.primary }}>
                Fielding First
              </span>
            </div>
          </div>

          {/* Score */}
          <div className="p-5 text-center border-x border-[var(--color-border)] relative">
            <p className="text-caption font-semibold uppercase tracking-wider text-muted mb-1">Target</p>
            <p className="text-hero font-bold text-primary mb-2">{matchData.target}</p>
            <div className="flex items-center justify-center gap-2">
              <span className={`badge ${isChaseWon ? 'badge-success' : 'badge-error'} px-3 py-1.5 flex items-center gap-1`}>
                {isChaseWon ? (
                  <>
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Chase Success
                  </>
                ) : (
                  <>
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    Chase Failed
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Team 2 (batting) */}
          <div className="p-5 text-center relative overflow-hidden" style={{ background: `linear-gradient(180deg, ${battingColors.primary}15 0%, ${battingColors.primary}08 100%)` }}>
            <p className="text-caption font-semibold uppercase tracking-wider text-muted mb-1">Batting</p>
            <p className="font-bold text-lg text-primary mb-2" style={{ color: `var(--team2-primary)` }}>{battingTeam}</p>
            <div className="mt-2 flex justify-center">
              <span className="text-caption px-2 py-0.5 rounded-full font-medium" style={{ background: `${battingColors.primary}20`, color: battingColors.primary }}>
                Chasing
              </span>
            </div>
          </div>
        </div>

        {/* Current score */}
        <div className="px-5 py-4 border-t border-[var(--color-border)] bg-[var(--color-bg-hover)]">
          <div className="flex items-center justify-center gap-8 text-sm flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-caption font-semibold uppercase tracking-wider text-muted">Runs</span>
              <span className="text-heading font-bold text-primary">
                {matchData.balls.reduce((sum, b) => sum + b.total_runs, 0)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-caption font-semibold uppercase tracking-wider text-muted">Wickets</span>
              <span className="text-heading font-bold text-error">
                {matchData.balls.filter(b => b.wicket).length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-caption font-semibold uppercase tracking-wider text-muted">Balls</span>
              <span className="text-heading font-bold text-warning">
                {matchData.balls.filter(b => b.outcome !== 'wide' && b.outcome !== 'noball').length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}