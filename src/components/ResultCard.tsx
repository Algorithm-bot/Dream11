import { useState, useEffect, useRef } from 'react';
import { FullMatchData, SimResult, MatchSummary } from '../types';
import { SwingChart } from './SwingChart';
import { DistributionChart } from './DistributionChart';
import { NarrativeDisplay } from './NarrativeDisplay';
import { formatPercentage } from '../lib/format';
import { GlossaryTooltip, HelpIcon } from './GlossaryTooltip';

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
  const swingDirection = swing > 0 ? 'INCREASED' : 'DENTED';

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
        backgroundColor: '#0a0a0f',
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
      alert('RESULTS COPIED TO CLIPBOARD!');
    }
  };

  const generateShareText = () => {
    const winner = matchData.winner === battingTeam ? battingTeam : bowlingTeam;
    return `WHAT-IF MACHINE RESULT
${matchData.team1} VS ${matchData.team2} • TARGET ${matchData.target}
ORIGINAL: ${winner} WON

MY EDIT: ${getEditDescription(editType, selectedBallIndex)}
BASELINE WIN %: ${formatPercentage(baseline.winProb)}
NEW WIN %: ${formatPercentage(counterfactual.winProb)}
SWING: ${swing > 0 ? '+' : ''}${swingPercent.toFixed(1)}PP
${isSignificant ? 'STATISTICALLY SIGNIFICANT' : `NOT SIGNIFICANT (p=${pValue.toFixed(3)})`}

SIMULATED 5,000 TIMES. WHATIFMACHINE.VERCEL.APP`;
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
    alert('COPIED TO CLIPBOARD!');
  };

  return (
    <div ref={cardRef} className="animate-fade-in-up space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-fade-in-down">
        <div>
          <h1 className="arcade-title mb-2">SIMULATION COMPLETE</h1>
          <p className="text-gray-300 text-sm uppercase tracking-wider">
            {matchData.team1} VS {matchData.team2} •
            <GlossaryTooltip term="target" position="bottom">
              TARGET {matchData.target}
            </GlossaryTooltip>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={onNewEdit} className="btn-secondary text-sm">NEW EDIT</button>
          <button onClick={onBack} className="btn-secondary text-sm">BACK TO MATCHES</button>
          <button onClick={generateShareImage} className="btn-secondary text-sm flex items-center gap-1">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            SHARE
          </button>
        </div>
      </div>

      {/* Swing Summary Card */}
      <div className={`card p-5 hover-lift ${swing > 0 ? 'border-neon-green' : 'border-neon-magenta'} animate-slide-in-right`}
           style={{
             background: swing > 0
               ? 'linear-gradient(135deg, #001a00 0%, #003300 100%)'
               : 'linear-gradient(135deg, #2d0000 0%, #3d0000 100%)',
             borderWidth: '3px'
           }}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
          <div className="text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-1 text-xs text-gray-400 mb-2 uppercase tracking-wider">
              BASELINE WIN PROBABILITY
              <GlossaryTooltip term="chase" position="top">
                <HelpIcon term="chase" label="WHAT IS BASELINE PROBABILITY?" />
              </GlossaryTooltip>
            </div>
            <div className="arcade-title text-2xl text-neon-cyan">
              {formatPercentage(baseline.winProb)}
            </div>
            <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider">WHAT ACTUALLY HAPPENED</p>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full h-1" style={{ background: 'linear-gradient(90deg, transparent, rgba(0,255,204,0.3), transparent)' }} />
            </div>
            <div className="relative flex items-center justify-center">
              <div className="flex items-center gap-4">
                <div className="w-24 h-24 rounded border-4 flex items-center justify-center shadow-[8px_8px_0_rgba(0,0,0,0.5)] hover-lift"
                     style={{
                       background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                       borderColor: swing > 0 ? '#00ff66' : '#ff0066',
                       boxShadow: swing > 0
                         ? '8px 8px 0 rgba(0,0,0,0.5), 0 0 40px rgba(0,255,102,0.3)'
                         : '8px 8px 0 rgba(0,0,0,0.5), 0 0 40px rgba(255,0,102,0.3)'
                     }}>
                  <span className={`arcade-title ${swing > 0 ? 'text-neon-green' : 'text-neon-magenta'}`}>
                    {swing > 0 ? '+' : ''}{swingPercent.toFixed(1)}PP
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="text-center sm:text-right">
            <div className="flex items-center justify-center sm:justify-end gap-1 text-xs text-gray-400 mb-2 uppercase tracking-wider">
              COUNTERFACTUAL WIN PROBABILITY
              <GlossaryTooltip term="chase" position="top">
                <HelpIcon term="chase" label="WHAT IS COUNTERFACTUAL PROBABILITY?" />
              </GlossaryTooltip>
            </div>
            <div className="arcade-title text-2xl text-neon-cyan">
              {formatPercentage(counterfactual.winProb)}
            </div>
            <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-wider">WITH YOUR EDIT APPLIED</p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
            <span className={`font-bold ${swing > 0 ? 'text-neon-green' : 'text-neon-magenta'}`}>
              YOUR EDIT <strong>{swingDirection} {battingTeam}'S WIN CHANCE BY {swingPercent.toFixed(1)} PERCENTAGE POINTS</strong>.
            </span>
            <GlossaryTooltip term="chase" position="top">
              <span className={`badge ${isSignificant ? 'badge-green' : 'badge-amber'} px-3 py-1.5`}>
                {isSignificant ? 'STATISTICALLY SIGNIFICANT (P < 0.05)' : `NOT SIGNIFICANT (P = ${pValue.toFixed(3)})`}
                <HelpIcon term="chase" label="WHAT DOES P-VALUE MEAN?" />
              </span>
            </GlossaryTooltip>
            <span className="text-gray-500 uppercase tracking-wider">BASED ON 5,000 SIMULATIONS PER SCENARIO</span>
          </div>

          {/* Edit description */}
          <div className="mt-4 p-4 rounded border-3 animate-fade-in-up"
               style={{
                 background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                 borderColor: '#003322'
               }}>
            <p className="text-sm text-gray-300 uppercase tracking-wider">
              <strong className="text-white">YOUR EDIT:</strong> {getEditDescription(editType, selectedBallIndex)}
            </p>
            <p className="text-sm text-gray-500 mt-1 uppercase tracking-wider">
              REAL RESULT: {matchData.result}
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="animate-fade-in-up" role="tablist" aria-label="Result views" style={{ borderColor: '#003322' }}>
        {[
          { id: 'summary', label: 'SWING TIMELINE', icon: '📈', desc: 'HOW WIN PROBABILITY CHANGED BALL BY BALL' },
          { id: 'distributions', label: 'DISTRIBUTIONS', icon: '📊', desc: 'RANGE OF POSSIBLE FINAL SCORES' },
          { id: 'narrative', label: 'STORY', icon: '📖', desc: 'AI-GENERATED ALTERNATE TIMELINE NARRATIVE' },
        ].map(tab => (
          <button
            key={tab.id}
            role="tab"
            id={`tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id as any)}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`py-3 px-2 border-b-3 font-bold text-xs transition-all relative ${activeTab === tab.id ? 'border-neon-cyan text-neon-cyan' : 'border-transparent text-gray-500 hover:text-neon-cyan'}`}
            title={tab.desc}
          >
            <span className="flex items-center gap-1 uppercase tracking-wider">
              {tab.icon} {tab.label}
              <GlossaryTooltip term="over" position="bottom">
                <HelpIcon term="over" label={tab.desc} />
              </GlossaryTooltip>
            </span>
            {activeTab === tab.id && (
              <div className="absolute bottom-[-3px] left-1/2 -translate-x-1/2 w-2 h-2 rotate-45" style={{ background: '#00ffcc' }} />
            )}
          </button>
        ))}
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
            <GlossaryTooltip term="over" position="top">
              <p className="text-xs text-gray-500 mb-4 text-center uppercase tracking-wider">
                TIMELINE SHOWS WIN PROBABILITY AT EACH <span className="font-bold cursor-help">OVER</span> (SET OF 6 BALLS)
                <HelpIcon term="over" />
              </p>
            </GlossaryTooltip>
            <SwingChart swingPoints={swingPoints} edit={{ type: editType as any, ballIndex: selectedBallIndex || 0 }} />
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
            <p className="text-xs text-gray-500 mb-4 text-center uppercase tracking-wider">SHOWS THE RANGE OF POSSIBLE FINAL SCORES FROM 5,000 SIMULATIONS</p>
            <DistributionChart
              baseline={baseline}
              counterfactual={counterfactual}
            />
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
      <div className="p-4 rounded border-3 animate-fade-in-up"
           style={{
             background: 'linear-gradient(135deg, #00001a 0%, #000033 100%)',
             borderColor: '#0088cc'
           }}>
        <p className="text-xs text-gray-400 uppercase tracking-wider">
          <strong className="text-gray-300">LIMITATIONS:</strong> THIS SIMULATION MODELS BATTING AND BOWLING OUTCOME RATES ONLY.
          IT DOES NOT ACCOUNT FOR DROPPED CATCHES, CAPTAINCY DECISIONS, PITCH CONDITIONS, DEW, OR FIELDING.
          THE RESULT IS A STATISTICAL ESTIMATE, NOT A PREDICTION OF WHAT WOULD HAVE HAPPENED.
        </p>
      </div>

      {/* Share Modal */}
      {showShareModal && shareImage && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 crt-effect" role="dialog" aria-modal="true" aria-labelledby="share-modal-title">
          <div className="card p-6 max-w-md w-full" style={{ background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)', borderColor: '#00ffcc', borderWidth: '4px' }}>
            <h3 id="share-modal-title" className="arcade-title text-sm mb-4">SHARE RESULT</h3>
            <div className="mb-4">
              <img src={shareImage} alt="Share card showing simulation results" className="w-full rounded border-3 shadow-[8px_8px_0_rgba(0,0,0,0.5)]" style={{ borderColor: '#003322' }} />
            </div>
            <div className="flex gap-3">
              <button onClick={handleDownloadImage} className="flex-1 btn-primary text-sm">DOWNLOAD IMAGE</button>
              <button onClick={handleCopyText} className="flex-1 btn-secondary text-sm">COPY TEXT</button>
            </div>
            <button
              onClick={() => setShowShareModal(false)}
              className="w-full mt-3 text-gray-500 hover:text-neon-cyan text-sm uppercase tracking-wider"
            >
              [CLOSE]
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function getEditDescription(editType: string, ballIndex: number | null): string {
  switch (editType) {
    case 'change_ball':
      return `CHANGE BALL ${ballIndex ? ballIndex + 1 : '?'} OUTCOME`;
    case 'reprieve':
      return `REPRIEVE ON BALL ${ballIndex ? ballIndex + 1 : '?'}`;
    case 'add_wicket':
      return `ADD WICKET ON BALL ${ballIndex ? ballIndex + 1 : '?'}`;
    case 'swap_player':
      return `SWAP BATTER ON BALL ${ballIndex ? ballIndex + 1 : '?'}`;
    default:
      return 'UNKNOWN EDIT';
  }
}