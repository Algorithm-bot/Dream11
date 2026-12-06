import { useState, useEffect, useMemo } from 'react';
import { FullMatchData, Edit, PlayerData } from '../types';
import { getTeamColors } from '../lib/teamColors';

interface SwapPlayerSheetProps {
  matchData: FullMatchData;
  ballIndex: number;
  playerRates: Map<string, PlayerData>;
  onSubmit: (edit: Edit) => void;
  onCancel: () => void;
}

export function SwapPlayerSheet({ matchData, ballIndex, playerRates, onSubmit, onCancel }: SwapPlayerSheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [replacementPlayerId, setReplacementPlayerId] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerData | null>(null);

  const ball = matchData.balls[ballIndex];
  const currentBatter = ball?.batter || '';
  const battingTeam = matchData.team2;
  const battingColors = getTeamColors(battingTeam);

  // Get available batters from batting order (excluding current batter)
  const availableBatters = useMemo(() => {
    return matchData.batting_order
      .filter(p => p !== currentBatter)
      .map(name => {
        // Find player ID by name
        for (const [id, data] of playerRates) {
          if (data.name === name) return { id, name, data };
        }
        return { id: name, name, data: null };
      })
      .filter(p => p.data !== null) as Array<{ id: string; name: string; data: PlayerData }>;
  }, [matchData.batting_order, currentBatter, playerRates]);

  // Filter by search
  const filteredBatters = useMemo(() => {
    if (!search.trim()) return availableBatters;
    return availableBatters.filter(p =>
      p.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [availableBatters, search]);

  useEffect(() => {
    setIsOpen(true);
    // Auto-select first available if none selected
    if (!replacementPlayerId && availableBatters.length > 0) {
      setReplacementPlayerId(availableBatters[0].id);
      setSelectedPlayer(availableBatters[0].data);
    }
  }, []);

  const handleSubmit = () => {
    if (!replacementPlayerId) return;
    const edit: Edit = {
      type: 'swap_player',
      ballIndex,
      replacementPlayerId,
    };
    onSubmit(edit);
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[var(--z-modal-backdrop)] transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        style={{ background: 'rgba(0,0,0,0.5)' }}
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Sheet - Bottom on mobile, Side on desktop */}
      <div
        className={`fixed z-[var(--z-modal)] transition-all duration-200 ease-out ${
          isOpen ? 'opacity-100 translate-y-0 translate-x-0' : 'opacity-0 translate-y-full translate-x-full'
        } md:translate-y-0 md:right-0 md:top-0 md:h-full md:w-96 max-w-full`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="swap-sheet-title"
      >
        <div className="side-drawer flex flex-col max-h-[90vh] md:max-h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[var(--color-border)] sticky top-0 z-10 bg-[var(--color-bg-card)]">
            <h2 id="swap-sheet-title" className="text-heading font-bold">Swap Batter</h2>
            <button
              onClick={onCancel}
              className="btn-ghost p-2"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {/* Current Batter */}
            <div className="card card-interactive p-4 animate-fade-in-up" style={{ borderLeft: `3px solid ${battingColors.primary}` }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-caption font-semibold text-muted uppercase tracking-wider font-brand">Current Batter</span>
                <span className="badge badge-primary px-2 py-1 text-caption">Ball {ballIndex + 1}</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-[4px] flex items-center justify-center text-white font-bold text-xl" style={{ background: `linear-gradient(135deg, ${battingColors.primary}, ${battingColors.secondary})` }}>
                  {currentBatter.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <p className="font-semibold text-primary text-lg">{currentBatter}</p>
                  <p className="text-sm text-muted">{battingTeam}</p>
                </div>
              </div>
            </div>

            {/* Search */}
            <div className="animate-fade-in-up">
              <label htmlFor="player-search" className="block text-caption font-semibold text-muted mb-2 uppercase tracking-wider font-brand">
                Select Replacement
              </label>
              <input
                id="player-search"
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name..."
                className="input"
                autoFocus
              />
            </div>

            {/* Player List */}
            <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin animate-fade-in-up">
              {filteredBatters.length === 0 ? (
                <p className="text-center text-muted py-8 text-sm">No players found</p>
              ) : (
                filteredBatters.map(player => (
                  <PlayerOption
                    key={player.id}
                    player={player}
                    isSelected={replacementPlayerId === player.id}
                    onSelect={() => {
                      setReplacementPlayerId(player.id);
                      setSelectedPlayer(player.data);
                    }}
                    battingColors={battingColors}
                  />
                ))
              )}
            </div>

            {/* Selected Player Details */}
            {selectedPlayer && (
              <div className="card p-4 card-interactive animate-fade-in-up" style={{ borderLeft: '4px solid var(--color-primary)' }}>
                <h3 className="font-semibold text-primary text-sm uppercase tracking-wider mb-3 font-brand">Replacement Stats</h3>
                <PlayerStatsDisplay player={selectedPlayer} />
              </div>
            )}

            {/* Note */}
            <div className="alert-warning animate-fade-in-up">
              <p className="text-caption text-muted">
                <strong className="text-warning">Note:</strong> This models batting numbers only. Captaincy, fielding, and match-ups are not simulated.
              </p>
            </div>
          </div>

          {/* Submit Button */}
          <div className="p-4 border-t border-[var(--color-border)] sticky bottom-0 animate-fade-in-up bg-[var(--color-bg-hover)]">
            <button
              onClick={handleSubmit}
              disabled={!replacementPlayerId}
              className="w-full btn-primary py-3 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Apply &amp; Add to List
            </button>
            <button
              onClick={onCancel}
              className="w-full btn-secondary py-3 mt-2"
            >
              Back to Rewrite
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

interface PlayerOptionProps {
  player: { id: string; name: string; data: PlayerData };
  isSelected: boolean;
  onSelect: () => void;
  battingColors: ReturnType<typeof getTeamColors>;
}

function PlayerOption({ player, isSelected, onSelect, battingColors }: PlayerOptionProps) {
  const { data } = player;

  // Calculate total balls faced across all seasons
  let totalBallsFaced = 0;
  let totalRuns = 0;
  let totalDismissals = 0;

  for (const season of Object.values(data.seasons)) {
    for (const phase of ['powerplay', 'middle', 'death'] as const) {
      totalBallsFaced += season[phase].bat.balls_faced;
      for (const [outcome, count] of Object.entries(season[phase].bat.counts)) {
        const runs = parseInt(outcome) || 0;
        if (outcome === 'wicket') {
          totalDismissals += count;
        } else {
          totalRuns += runs * count;
        }
      }
    }
  }

  const avg = totalDismissals > 0 ? totalRuns / totalDismissals : totalRuns;
  const sr = totalBallsFaced > 0 ? (totalRuns / totalBallsFaced) * 100 : 0;
  const hasEnoughData = totalBallsFaced >= 60;

  return (
    <button
      onClick={onSelect}
      className={`card card-interactive w-full p-3 text-left transition-all ${isSelected ? 'border-primary shadow-primary' : ''}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-[4px] flex items-center justify-center text-white font-bold" style={{ background: `linear-gradient(135deg, ${battingColors.primary}, ${battingColors.secondary})` }}>
          {player.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-primary truncate">{player.name}</p>
          <div className="flex items-center gap-2 text-caption text-muted font-mono">
            <span>Avg: {avg.toFixed(1)}</span>
            <span className="text-muted">|</span>
            <span>SR: {sr.toFixed(0)}</span>
            <span className="text-muted">|</span>
            <span>{totalBallsFaced} balls</span>
            {!hasEnoughData && (
              <span className="badge badge-warning text-xs">Limited Data</span>
            )}
          </div>
        </div>
        {isSelected && (
          <svg className="w-6 h-6 flex-shrink-0 text-primary" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
        )}
      </div>
    </button>
  );
}

interface PlayerStatsDisplayProps {
  player: PlayerData;
}

function PlayerStatsDisplay({ player }: PlayerStatsDisplayProps) {
  // Aggregate by phase
  const phaseStats = {
    powerplay: { runs: 0, balls: 0, dismissals: 0, boundaries: 0 },
    middle: { runs: 0, balls: 0, dismissals: 0, boundaries: 0 },
    death: { runs: 0, balls: 0, dismissals: 0, boundaries: 0 },
  };

  for (const [, season] of Object.entries(player.seasons)) {
    for (const phase of ['powerplay', 'middle', 'death'] as const) {
      const s = season[phase].bat;
      phaseStats[phase].balls += s.balls_faced;
      for (const [outcome, count] of Object.entries(s.counts)) {
        if (outcome === 'wicket') {
          phaseStats[phase].dismissals += count;
        } else {
          const runs = parseInt(outcome) || 0;
          phaseStats[phase].runs += runs * count;
          if (runs >= 4) phaseStats[phase].boundaries += count;
        }
      }
    }
  }

  return (
    <div className="stats-grid">
      {(['powerplay', 'middle', 'death'] as const).map(phase => {
        const stats = phaseStats[phase];
        const avg = stats.dismissals > 0 ? stats.runs / stats.dismissals : stats.runs;
        const sr = stats.balls > 0 ? (stats.runs / stats.balls) * 100 : 0;
        const bpb = stats.balls > 0 ? stats.boundaries / stats.balls : 0;

        const phaseColors = {
          powerplay: { color: 'var(--color-success)', label: 'Powerplay (1-6)' },
          middle: { color: 'var(--color-info)', label: 'Middle (7-15)' },
          death: { color: 'var(--color-error)', label: 'Death (16-20)' },
        };
        const pColor = phaseColors[phase];

        return (
          <div key={phase} className="stat-card text-center p-3 card" style={{ borderColor: pColor.color }}>
            <p className="stat-label" style={{ color: pColor.color }}>{pColor.label}</p>
            <p className="stat-value font-mono">{stats.balls} balls</p>
            <div className="grid grid-cols-3 gap-1 mt-2 text-caption">
              <div>
                <p className="text-muted">Avg</p>
                <p className="font-semibold text-primary font-mono">{avg.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-muted">SR</p>
                <p className="font-semibold text-primary font-mono">{sr.toFixed(0)}</p>
              </div>
              <div>
                <p className="text-muted">B/B</p>
                <p className="font-semibold text-primary font-mono">{(bpb * 100).toFixed(1)}%</p>
              </div>
            </div>
            {stats.balls < 60 && (
              <p className="text-xs text-warning mt-1">Limited data</p>
            )}
          </div>
        );
      })}
    </div>
  );
}