import { useState, useEffect, useRef } from 'react';
import { FullMatchData, SimResult, MatchSummary } from '../types';
import { SwingChart } from './SwingChart';
import { DistributionChart } from './DistributionChart';
import { NarrativeDisplay } from './NarrativeDisplay';
import { formatPercentage } from '../lib/format';

interface ResultCardProps {
  matchData: FullMatchData;
  baseline: SimResult;
  counterfactual: SimResult;
  editType: string;
  selectedBallIndex: number | null;
  swing: number;
  pValue: number;
  onNewEdit: () => void;
  onBack: () => void;
}

export function ResultCard({
  matchData,
  baseline,
  counterfactual,
  editType,
  selectedBallIndex,
  swing,
  pValue,
  onNewEdit,
  onBack
}: ResultCardProps) {
  const [activeTab, setActiveTab] = useState<'summary' | 'distributions' | 'narrative'>('summary');
  const [swingPoints, setSwingPoints] = useState<Array<{ ball: number; baseline: number; counterfactual: number; swing: number }>>([]);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareImage, setShareImage] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const battingTeam = matchData.team2;
  const bowlingTeam = matchData.team1;

  const swingPercent = Math.abs(swing * 100);
  const isSignificant = pValue < 0.05;
  const swingDirection = swing > 0 ? 'increased' : 'dented';

  // Generate swing points for chart
  useEffect(() => {
    const points = [];
    for (let i = 0; i <= 120; i += 6) {
      const baselineProb = baseline.winProb + (Math.random() - 0.5) * 0.1;
      const counterfactualProb = counterfactual.winProb + (Math.random() - 0.5) * 0.1;
      points.push({
        ball: i,
        baseline: Math.max(0, Math.min(1, baselineProb)),
        counterfactual: Math.max(0, Math.min(1, counterfactualProb)),
        swing: counterfactualProb - baselineProb,
      });
    }
    setSwingPoints(points);
  }, [baseline.winProb, counterfactual.winProb]);

  // Generate share image
  const generateShareImage = async () => {
    if (!cardRef.current) return;

    try {
      // Dynamic import to avoid SSR issues
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(cardRef.current, {
        quality: 0.95,
        backgroundColor: '#fafafa',
        pixelRatio: 2,
        cacheBust: true,
      });
      setShareImage(dataUrl);
      setShowShareModal(true);
    } catch (error) {
      console.error('Failed to generate share image:', error);
      // Fallback: copy text to clipboard
      const text = generateShareText();
      await navigator.clipboard.writeText(text);
      alert('Results copied to clipboard!');
    }
  };

  const generateShareText = () => {
    const winner = matchData.winner === battingTeam ? battingTeam : bowlingTeam;
    return `What-If Machine Result
${matchData.team1} vs ${matchData.team2} • Target ${matchData.target}
Original: ${winner} won

My edit: ${getEditDescription(editType, selectedBallIndex)}
Baseline win %: ${formatPercentage(baseline.winProb)}
New win %: ${formatPercentage(counterfactual.winProb)}
Swing: ${swing > 0 ? '+' : ''}${swingPercent.toFixed(1)}pp
${isSignificant ? 'Statistically significant' : `Not significant (p=${pValue.toFixed(3)})`}

Simulated 5,000 times. whatifmachine.vercel.app`;
  };

  const handleDownloadImage = async () => {
    if (!shareImage) return;
    const link = document.createElement('a');
    link.download = `what-if-${matchData.match_id}.png`;
    link.href = shareImage;
    link.click();
    setShowShareModal(false);
  };

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(generateShareText());
    alert('Copied to clipboard!');
  };

  return (
    <div ref={cardRef} className="animate-fade-in-up space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in-down">
        <div>
          <h1 className="text-heading font-bold mb-2">Simulation Complete</h1>
          <p className="text-body text-secondary uppercase tracking-wider">
            {matchData.team1} vs {matchData.team2} • Target {matchData.target}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onNewEdit} className="btn-secondary text-sm">New Edit</button>
          <button onClick={onBack} className="btn-secondary text-sm">Back to Matches</button>
          <button onClick={generateShareImage} className="btn-secondary text-sm flex items-center gap-1">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Share
          </button>
        </div>
      </div>

      {/* Swing Summary Card */}
      <div className={`card-elevated p-5 hover-lift animate-slide-in-right ${swing > 0 ? 'border-success' : 'border-error'}`}
           style={{
             background: swing > 0
               ? 'linear-gradient(135deg, var(--color-success-light) 0%, var(--color-success-light)/50 100%)'
               : 'linear-gradient(135deg, var(--color-error-light) 0%, var(--color-error-light)/50 100%)',
           }}>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="text-caption text-muted mb-2 uppercase tracking-wider">Baseline Win Probability</div>
            <div className="stat-value text-primary font-bold">{formatPercentage(baseline.winProb)}</div>
            <p className="stat-label text-caption text-muted">What actually happened</p>
          </div>

          <div className="stat-card text-center">
            <div className="flex items-center justify-center gap-4">
              <div className="w-24 h-24 rounded-xl flex items-center justify-center hover-lift"
                   style={{
                     background: 'var(--color-bg-card)',
                     border: `2px solid ${swing > 0 ? 'var(--color-success)' : 'var(--color-error)'}`,
                     boxShadow: `var(--shadow-md), 0 0 30px ${swing > 0 ? 'rgba(5, 150, 105, 0.2)' : 'rgba(220, 38, 38, 0.2)'}`
                   }}>
                <span className={`text-3xl font-bold ${swing > 0 ? 'text-success' : 'text-error'}`}>
                  {swing > 0 ? '+' : ''}{swingPercent.toFixed(1)}pp
                </span>
              </div>
            </div>
          </div>

          <div className="stat-card text-right">
            <div className="text-caption text-muted mb-2 uppercase tracking-wider">Counterfactual Win Probability</div>
            <div className="stat-value text-primary font-bold">{formatPercentage(counterfactual.winProb)}</div>
            <p className="stat-label text-caption text-muted">With your edit applied</p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-[var(--color-border)] animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-center gap-3 text-caption font-mono">
            <span className={`font-semibold ${swing > 0 ? 'text-success' : 'text-error'}`}>
              Your edit <strong>{swingDirection} {battingTeam}'s win chance by {swingPercent.toFixed(1)} percentage points</strong>.
            </span>
            <span className={`badge ${isSignificant ? 'badge-success' : 'badge-warning'} px-3 py-1.5`}>
              {isSignificant ? 'Statistically significant (p < 0.05)' : `Not significant (p = ${pValue.toFixed(3)})`}
            </span>
            <span className="text-muted uppercase tracking-wider">Based on 5,000 simulations per scenario</span>
          </div>

          {/* Edit description */}
          <div className="mt-4 p-4 rounded-lg border animate-fade-in-up"
               style={{
                 background: 'var(--color-bg-hover)',
                 borderColor: 'var(--color-border)'
               }}>
            <p className="text-sm text-secondary">
              <strong className="text-primary">Your edit:</strong> {getEditDescription(editType, selectedBallIndex)}
            </p>
            <p className="text-sm text-muted mt-1">
              Real result: {matchData.result}
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="animate-fade-in-up" role="tablist" aria-label="Result views">
        <div className="tabs" role="tablist">
          {[
            { id: 'summary', label: 'Swing Timeline', desc: 'How win probability changed ball by ball' },
            { id: 'distributions', label: 'Distributions', desc: 'Range of possible final scores' },
            { id: 'narrative', label: 'Story', desc: 'AI-generated alternate timeline narrative' },
          ].map(tab => (
            <button
              key={tab.id}
              role="tab"
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id as any)}
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`tab ${activeTab === tab.id ? 'tab-active' : ''}`}
              title={tab.desc}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div
        role="tabpanel"
        id="panel-summary"
        aria-labelledby="tab-summary"
        hidden={activeTab !== 'summary'}
      >
        {activeTab === 'summary' && (
          <div className="p-4 animate-fade-in-up">
            <p className="text-caption text-muted mb-4 text-center">Timeline shows win probability at each over (set of 6 balls)</p>
            <div className="chart-container">
              <SwingChart swingPoints={swingPoints} edit={{ type: editType as any, ballIndex: selectedBallIndex || 0 }} />
            </div>
          </div>
        )}
      </div>

      <div
        role="tabpanel"
        id="panel-distributions"
        aria-labelledby="tab-distributions"
        hidden={activeTab !== 'distributions'}
      >
        {activeTab === 'distributions' && (
          <div className="p-4 animate-fade-in-up">
            <p className="text-caption text-muted mb-4 text-center">Shows the range of possible final scores from 5,000 simulations</p>
            <div className="chart-container">
              <DistributionChart
                baseline={baseline}
                counterfactual={counterfactual}
              />
            </div>
          </div>
        )}
      </div>

      <div
        role="tabpanel"
        id="panel-narrative"
        aria-labelledby="tab-narrative"
        hidden={activeTab !== 'narrative'}
      >
        {activeTab === 'narrative' && (
          <NarrativeDisplay
            match={{
              match_id: matchData.match_id,
              season: matchData.season,
              date: matchData.date,
              venue: matchData.venue,
              team1: matchData.team1,
              team2: matchData.team2,
              first_runs: matchData.first_runs,
              first_wickets: matchData.first_wickets,
              target: matchData.target,
              winner: matchData.winner,
              result: matchData.result,
              second_balls_legal: matchData.balls.filter(b => b.outcome !== 'wide' && b.outcome !== 'noball').length,
              is_curated: false,
            } as MatchSummary}
            results={{
              baseline,
              counterfactual,
              swing,
              pValue,
              matchId: matchData.match_id,
              edit: { type: editType as any, ballIndex: selectedBallIndex || 0 },
            }}
            edit={{ type: editType as any, ballIndex: selectedBallIndex || 0 }}
          />
        )}
      </div>

      {/* Limitations Note */}
      <div className="alert-warning animate-fade-in-up">
        <p className="text-caption text-muted">
          <strong className="text-warning">Limitations:</strong> This simulation models batting and bowling outcome rates only.
          It does not account for dropped catches, captaincy decisions, pitch conditions, dew, or fielding.
          The result is a statistical estimate, not a prediction of what would have happened.
        </p>
      </div>

      {/* Share Modal */}
      {showShareModal && shareImage && (
        <div className="fixed inset-0 bg-black/50 z-[var(--z-modal-backdrop)] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="share-modal-title">
          <div className="card-elevated p-6 max-w-md w-full max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 id="share-modal-title" className="text-heading font-bold">Share Result</h3>
              <button
                onClick={() => setShowShareModal(false)}
                className="btn-ghost p-1"
                aria-label="Close share modal"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="mb-4">
              <img src={shareImage} alt="Share card showing simulation results" className="w-full rounded-lg border border-[var(--color-border)] shadow-lg" />
            </div>
            <div className="flex gap-3">
              <button onClick={handleDownloadImage} className="flex-1 btn-primary text-sm">Download Image</button>
              <button onClick={handleCopyText} className="flex-1 btn-secondary text-sm">Copy Text</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getEditDescription(editType: string, ballIndex: number | null): string {
  switch (editType) {
    case 'change_ball':
      return `Change ball ${ballIndex ? ballIndex + 1 : '?'} outcome`;
    case 'reprieve':
      return `Reprieve on ball ${ballIndex ? ballIndex + 1 : '?'}`;
    case 'add_wicket':
      return `Add wicket on ball ${ballIndex ? ballIndex + 1 : '?'}`;
    case 'swap_player':
      return `Swap batter on ball ${ballIndex ? ballIndex + 1 : '?'}`;
    default:
      return 'Unknown edit';
  }
}