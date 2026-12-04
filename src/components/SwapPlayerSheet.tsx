import { useState, useEffect, useMemo } from 'react';
import { FullMatchData, Edit, PlayerData } from '../types';
import { getTeamColors } from '../lib/teamColors';
import { GlossaryTooltip, HelpIcon } from './GlossaryTooltip';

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
        className={`fixed inset-0 bg-black/80 z-40 transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'} crt-effect`}
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* Sheet - Bottom on mobile, Side on desktop */}
      <div
        className={`fixed z-50 transition-all duration-200 ease-out ${
          isOpen ? 'opacity-100 translate-y-0 translate-x-0' : 'opacity-0 translate-y-full translate-x-full'
        } md:translate-y-0 md:right-0 md:top-0 md:h-full md:w-96 max-w-full`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="swap-sheet-title"
      >
        <div className="card rounded-t-none md:rounded-t-none md:rounded-l-none shadow-[12px_12px_0_rgba(0,0,0,0.5)] max-h-[90vh] md:max-h-full flex flex-col"
             style={{
               background: 'linear-gradient(135deg, #0a0a0f 0%, #0d0d1a 50%, #0a0a0f 100%)',
               borderColor: '#00ffcc',
               borderWidth: '4px'
             }}>
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b sticky top-0 z-10"
               style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
            <h2 id="swap-sheet-title" className="arcade-title text-sm flex items-center gap-2">
              SWAP BATTER
              <GlossaryTooltip term="batter" position="bottom">
                <HelpIcon term="batter" label="WHAT IS A BATTER?" />
              </GlossaryTooltip>
            </h2>
            <button
              onClick={onCancel}
              className="btn-secondary px-3 py-2 text-sm"
              aria-label="CLOSE"
            >
              [X]
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Current Batter */}
            <div className="p-4 rounded border-3 hover-lift animate-fade-in-up"
                 style={{
                   background: `linear-gradient(135deg, ${battingColors.primary}22 0%, ${battingColors.primary}00 100%)`,
                   borderColor: battingColors.primary
                 }}>
              <div className="flex items-center justify-between mb-2">
                <GlossaryTooltip term="batter" position="top">
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-wider cursor-help">CURRENT BATTER</span>
                </GlossaryTooltip>
                <span className="badge badge-cyan px-2 py-1 text-xs">
                  BALL {ballIndex + 1}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded border-3 flex items-center justify-center text-white font-bold text-xl"
                     style={{
                       background: `linear-gradient(135deg, ${battingColors.primary}, ${battingColors.secondary})`,
                       borderColor: battingColors.dark
                     }}>
                  {currentBatter.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <p className="font-bold text-white text-lg">{currentBatter}</p>
                  <p className="text-sm text-gray-400 uppercase tracking-wider">{battingTeam}</p>
                </div>
              </div>
            </div>

            {/* Search */}
            <div className="animate-fade-in-up">
              <GlossaryTooltip term="innings" position="top">
                <label htmlFor="player-search" className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider cursor-help flex items-center gap-2">
                  SELECT REPLACEMENT
                  <HelpIcon term="innings" label="WHAT IS A BATTING ORDER?" />
                </label>
              </GlossaryTooltip>
              <input
                id="player-search"
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="SEARCH BY NAME..."
                className="input"
                autoFocus
                style={{
                  background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                  borderColor: '#003322',
                  color: '#00ffcc'
                }}
              />
            </div>

            {/* Player List */}
            <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-thin animate-fade-in-up">
              {filteredBatters.length === 0 ? (
                <p className="text-center text-gray-500 py-8 text-sm uppercase tracking-wider">NO PLAYERS FOUND</p>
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
              <div className="p-4 rounded border-3 hover-lift animate-fade-in-up"
                   style={{
                     background: 'linear-gradient(135deg, #00001a 0%, #000033 100%)',
                     borderColor: '#0088cc'
                   }}>
                <h3 className="font-bold text-neon-cyan text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                  REPLACEMENT STATS
                  <GlossaryTooltip term="chase" position="top">
                    <HelpIcon term="chase" label="WHAT DO THESE STATS MEAN?" />
                  </GlossaryTooltip>
                </h3>
                <PlayerStatsDisplay player={selectedPlayer} />
              </div>
            )}

            {/* Note */}
            <div className="p-4 rounded border-3 animate-fade-in-up"
                 style={{
                   background: 'linear-gradient(135deg, #1a1a00 0%, #2d2d00 100%)',
                   borderColor: '#cc9900'
                 }}>
              <p className="text-yellow-300 text-xs uppercase tracking-wider">
                <strong className="text-neon-yellow">NOTE:</strong> THIS MODELS BATTING NUMBERS ONLY. CAPTAINCY, FIELDING, AND MATCH-UPS ARE NOT SIMULATED.
              </p>
            </div>
          </div>

          {/* Submit Button */}
          <div className="p-4 border-t sticky bottom-0 animate-fade-in-up"
               style={{ borderColor: '#003322', background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)' }}>
            <button
              onClick={handleSubmit}
              disabled={!replacementPlayerId}
              className="w-full btn-primary py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider"
            >
              APPLY & ADD TO LIST
            </button>
            <button
              onClick={onCancel}
              className="w-full btn-secondary py-3 mt-2 uppercase tracking-wider"
            >
              BACK TO REWRITE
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
      className={`w-full p-3 rounded border-3 transition-all text-left hover-lift ${isSelected ? 'scale-105' : ''}`}
      style={{
        background: isSelected
          ? 'linear-gradient(135deg, rgba(0,255,204,0.2) 0%, rgba(0,204,255,0.1) 100%)'
          : 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
        borderColor: isSelected ? '#00ffcc' : '#333333',
        boxShadow: isSelected ? '4px 4px 0 rgba(0,0,0,0.3), 0 0 20px rgba(0,255,204,0.2)' : '3px 3px 0 rgba(0,0,0,0.3)',
      }}
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded border-3 flex items-center justify-center text-white font-bold"
             style={{
               background: `linear-gradient(135deg, ${battingColors.primary}, ${battingColors.secondary})`,
               borderColor: battingColors.dark
             }}>
          {player.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white truncate">{player.name}</p>
          <div className="flex items-center gap-2 text-[10px] text-gray-500 font-mono uppercase tracking-wider">
            <span>AVG: {avg.toFixed(1)}</span>
            <span className="text-gray-600">|</span>
            <span>SR: {sr.toFixed(0)}</span>
            <span className="text-gray-600">|</span>
            <span>{totalBallsFaced} BALLS</span>
            {!hasEnoughData && (
              <span className="badge badge-amber text-[9px]">LIMITED DATA</span>
            )}
          </div>
        </div>
        {isSelected && (
          <svg className="w-6 h-6 flex-shrink-0 text-neon-cyan" fill="currentColor" viewBox="0 0 20 20">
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
    <div className="grid grid-cols-3 gap-3">
      {(['powerplay', 'middle', 'death'] as const).map(phase => {
        const stats = phaseStats[phase];
        const avg = stats.dismissals > 0 ? stats.runs / stats.dismissals : stats.runs;
        const sr = stats.balls > 0 ? (stats.runs / stats.balls) * 100 : 0;
        const bpb = stats.balls > 0 ? stats.boundaries / stats.balls : 0;

        const phaseColors = {
          powerplay: { border: '#00ff66', label: 'POWERPLAY (1-6)' },
          middle: { border: '#00ccff', label: 'MIDDLE (7-15)' },
          death: { border: '#ff0066', label: 'DEATH (16-20)' },
        };
        const pColor = phaseColors[phase];

        return (
          <div key={phase} className="text-center p-3 rounded border-3"
               style={{
                 background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                 borderColor: pColor.border
               }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: pColor.border }}>{pColor.label}</p>
            <p className="font-bold text-white text-lg font-mono">{stats.balls} BALLS</p>
            <div className="grid grid-cols-3 gap-1 mt-2 text-[9px]">
              <div>
                <p className="text-gray-500 uppercase tracking-wider">AVG</p>
                <p className="font-bold text-white font-mono">{avg.toFixed(1)}</p>
              </div>
              <div>
                <p className="text-gray-500 uppercase tracking-wider">SR</p>
                <p className="font-bold text-white font-mono">{sr.toFixed(0)}</p>
              </div>
              <div>
                <p className="text-gray-500 uppercase tracking-wider">B/B</p>
                <p className="font-bold text-white font-mono">{(bpb * 100).toFixed(1)}%</p>
              </div>
            </div>
            {stats.balls < 60 && (
              <p className="text-[8px] text-yellow-400 mt-1 uppercase tracking-wider">LIMITED DATA</p>
            )}
          </div>
        );
      })}
    </div>
  );
}