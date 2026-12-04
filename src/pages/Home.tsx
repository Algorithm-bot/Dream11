import { useState, useEffect } from 'react';
import { MatchSummary } from '../types';
import { Header } from '../components/Header';
import { getCuratedMatches, getOtherMatches, loadMatchIndex } from '../lib/data';
import { formatDate } from '../lib/format';
import { getTeamColors } from '../lib/teamColors';

interface HomeProps {
  onMatchSelect: (match: MatchSummary) => void;
  onWhatIfSubmit: (text: string) => void;
}

export function Home({ onMatchSelect, onWhatIfSubmit }: HomeProps) {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [curatedMatches, setCuratedMatches] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [whatIfText, setWhatIfText] = useState('');

  useEffect(() => {
    loadMatches();
  }, []);

  async function loadMatches() {
    try {
      setLoading(true);
      const data = await loadMatchIndex();
      setMatches(data);
      setCuratedMatches(getCuratedMatches(data));
      setLoading(false);
    } catch (e) {
      setError('FAILED TO LOAD MATCHES. PLEASE REFRESH THE PAGE.');
      setLoading(false);
    }
  }

  const handleWhatIfSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (whatIfText.trim()) {
      onWhatIfSubmit(whatIfText.trim());
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-fade-in-down">
          <div className="relative mx-auto mb-6">
            <div className="w-16 h-16 rounded border-4 border-neon-cyan/30 border-t-neon-cyan animate-pixel-spin" />
            <div className="absolute inset-0 w-16 h-16 rounded border-4 border-neon-magenta/30 border-t-neon-magenta animate-pixel-spin" style={{ animationDirection: 'reverse', animationDuration: '2s' }} />
          </div>
          <p className="arcade-title text-sm animate-pixel-pulse">LOADING MATCH DATABASE...</p>
          <p className="sr-only">Loading matches...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="card p-8 max-w-md text-center animate-fade-in-up" style={{ borderColor: '#cc0044' }}>
          <p className="text-neon-magenta mb-4 text-lg">{error}</p>
          <button onClick={loadMatches} className="btn-danger">[RETRY]</button>
        </div>
      </div>
    );
  }

  const otherMatches = getOtherMatches(matches);

  return (
    <div className="min-h-screen relative">
      {/* Cricket background decorations */}
      <div className="cricket-bg" aria-hidden="true" />
      <div className="cricket-bat-bg" aria-hidden="true" />

      <Header onHomeClick={() => {}} />

      <main className="container mx-auto px-4 py-6 max-w-5xl relative z-10">
        {/* Hero Section */}
        <section className="mb-10 md:mb-14 text-center animate-fade-in-down">
          <h1 className="arcade-title mb-3">WHAT-IF MACHINE</h1>
          <p className="text-gray-300 text-lg md:text-xl mb-6 max-w-2xl mx-auto uppercase tracking-wider">
            SETTLE CRICKET'S GREATEST ARGUMENTS. PICK A FAMOUS IPL CHASE, CHANGE ONE MOMENT,
            AND SEE HOW THE STORY REWRITES ITSELF.
          </p>

          {/* Plain-English What-If Input */}
          <form onSubmit={handleWhatIfSubmit} className="max-w-xl mx-auto">
            <label htmlFor="whatif-input" className="sr-only">
              ASK A WHAT-IF QUESTION
            </label>
            <div className="flex gap-2">
              <input
                id="whatif-input"
                type="text"
                value={whatIfText}
                onChange={e => setWhatIfText(e.target.value)}
                placeholder='E.G. "WHAT IF POLLARD SURVIVED THE 16TH OVER?"'
                className="input flex-1 text-base"
                aria-label="Ask a what-if question in plain English"
                maxLength={300}
                style={{
                  background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                  borderColor: '#003322',
                  color: '#00ffcc'
                }}
              />
              <button
                type="submit"
                disabled={!whatIfText.trim()}
                className="btn-primary px-6 whitespace-nowrap"
              >
                [EXPLORE]
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2 uppercase tracking-wider">
              TYPE ANY WHAT-IF. THE AI WILL PARSE IT INTO AN EDIT YOU CAN REVIEW BEFORE SIMULATING.
            </p>
          </form>
        </section>

        {/* Curated Matches */}
        <section className="mb-10 animate-slide-in-right">
          <div className="flex items-center justify-between mb-5">
            <h2 className="arcade-title text-base flex items-center gap-2">
              <span className="badge badge-amber px-3 py-1">FEATURED</span>
              FAMOUS CHASES
            </h2>
          </div>
          <p className="text-gray-400 mb-5 text-sm max-w-2xl">HAND-PICKED DRAMATIC FINISHES WITH BALL-BY-BALL DATA. TAP A MATCH TO EXPLORE.</p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {curatedMatches.map(match => (
              <CuratedMatchCard
                key={match.match_id}
                match={match}
                onSelect={onMatchSelect}
              />
            ))}
          </div>
        </section>

        {/* All Matches */}
        <section className="animate-slide-in-right">
          <div className="flex items-center justify-between mb-5">
            <h2 className="arcade-title text-base">ALL CHASES <span className="text-gray-500 font-normal text-sm">({otherMatches.length})</span></h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {otherMatches.slice(0, 20).map(match => (
              <MatchCard
                key={match.match_id}
                match={match}
                onSelect={onMatchSelect}
              />
            ))}
          </div>

          {otherMatches.length > 20 && (
            <p className="text-center text-sm text-gray-500 mt-5 uppercase tracking-wider">AND {otherMatches.length - 20} MORE MATCHES AVAILABLE...</p>
          )}
        </section>

        {/* Footer */}
        <footer className="mt-14 pt-8 text-center text-sm text-gray-500 animate-fade-in-up" style={{ borderColor: '#003322' }}>
          <p className="mb-1 uppercase tracking-wider">
            DATA SOURCED FROM <a href="https://cricsheet.org/" target="_blank" rel="noopener noreferrer" className="text-neon-cyan hover:text-neon-yellow">CRICSHEET</a> UNDER THEIR OPEN DATA LICENCE.
          </p>
          <p className="uppercase tracking-wider">SIMULATIONS USE HISTORICAL DATA AND ARE ESTIMATES, NOT PREDICTIONS.</p>
        </footer>
      </main>
    </div>
  );
}

interface CuratedMatchCardProps {
  match: MatchSummary;
  onSelect: (match: MatchSummary) => void;
}

function CuratedMatchCard({ match, onSelect }: CuratedMatchCardProps) {
  const team1Colors = getTeamColors(match.team1);
  const team2Colors = getTeamColors(match.team2);

  return (
    <button
      onClick={() => onSelect(match)}
      className="card p-5 relative overflow-hidden hover-lift transition-all group animate-fade-in-up"
      style={{
        background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
        borderColor: '#00ffcc',
        borderWidth: '4px',
        boxShadow: '6px 6px 0 rgba(0,0,0,0.5)'
      }}
      aria-label={`SELECT ${match.team1} VS ${match.team2}, ${formatDate(match.date)}`}
    >
      {/* Featured glow effect */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
           style={{
             background: 'linear-gradient(90deg, transparent, rgba(255,204,0,0.1), transparent)',
             animation: 'neon-gradient 2s linear infinite'
           }} />

      {/* Team color accent bar at top */}
      <div className="absolute top-0 left-0 right-0 h-1"
           style={{
             background: `linear-gradient(90deg, ${team1Colors.primary}, ${team2Colors.primary})`
           }} />

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-bold text-white text-sm truncate uppercase tracking-wider">
              {match.team1} <span className="text-gray-500">VS</span> {match.team2}
            </p>
            <p className="text-xs text-gray-400 mt-1 font-mono">
              {formatDate(match.date)} • {match.venue.split(',')[0]}
            </p>
          </div>
          <span className="badge badge-amber shrink-0">FEATURED</span>
        </div>

        <div className="flex items-center justify-between text-xs font-mono mb-3">
          <div className="flex items-center gap-2">
            <span className="text-neon-cyan font-bold">TARGET: {match.target}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${match.winner === match.team2 ? 'badge-green' : 'badge-red'} px-3 py-1 flex items-center gap-1`}>
              {match.winner === match.team2 ? (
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

        <div className="flex items-center justify-between text-[10px] text-gray-500 font-mono pt-3 uppercase tracking-wider" style={{ borderColor: '#003322' }}>
          <span>{match.second_balls_legal} BALLS</span>
          <span>
            {match.margin_wickets !== undefined
              ? `BY ${match.margin_wickets} WKTS`
              : `BY ${match.margin_runs} RUNS`}
          </span>
        </div>

        {/* Hook line */}
        <p className="mt-3 text-[10px] text-gray-400 italic line-clamp-2 uppercase tracking-wider">
          {getHookLine(match)}
        </p>
      </div>
    </button>
  );
}

interface MatchCardProps {
  match: MatchSummary;
  onSelect: (match: MatchSummary) => void;
}

function MatchCard({ match, onSelect }: MatchCardProps) {
  const team2Colors = getTeamColors(match.team2);

  return (
    <button
      onClick={() => onSelect(match)}
      className="card p-4 hover-lift transition-all animate-fade-in-up text-left"
      style={{
        background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
        borderColor: '#003322',
        borderLeft: `3px solid ${team2Colors.primary}`
      } as React.CSSProperties}
      aria-label={`SELECT ${match.team1} VS ${match.team2}, ${formatDate(match.date)}`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white text-sm truncate uppercase tracking-wider">
            {match.team1} <span className="text-gray-500">VS</span> {match.team2}
          </p>
          <p className="text-xs text-gray-400 font-mono">
            {formatDate(match.date)} • {match.venue.split(',')[0]}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs font-mono mb-2">
        <div className="flex items-center gap-2">
          <span className="text-neon-cyan font-bold">TARGET: {match.target}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${match.winner === match.team2 ? 'badge-green' : 'badge-red'} px-2 py-1 flex items-center gap-1`}>
            {match.winner === match.team2 ? (
              <>
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                CHASE SUCCESS
              </>
            ) : (
              <>
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414-1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                CHASE FAILED
              </>
            )}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-gray-500 font-mono pt-2 uppercase tracking-wider" style={{ borderColor: '#003322' }}>
        <span>{match.second_balls_legal} BALLS</span>
        <span>
          {match.margin_wickets !== undefined
            ? `BY ${match.margin_wickets} WKTS`
            : `BY ${match.margin_runs} RUNS`}
        </span>
      </div>
    </button>
  );
}

function getHookLine(match: MatchSummary): string {
  const balls = match.second_balls_legal;
  const margin = match.margin_wickets !== undefined
    ? `${match.margin_wickets} WICKETS`
    : `${match.margin_runs} RUNS`;

  if (balls >= 118) {
    return `WENT DOWN TO THE LAST ${120 - balls + 1} BALLS — WAS THERE A TURNING POINT EARLIER?`;
  }
  if (match.margin_wickets !== undefined && match.margin_wickets <= 2) {
    return `A NAIL-BITER WON BY ${margin}. WHICH OVER REALLY DECIDED IT?`;
  }
  if (match.target >= 200) {
    return `A MASSIVE ${match.target} CHASE. COULD A SINGLE MOMENT HAVE CHANGED THE OUTCOME?`;
  }
  return `A DRAMATIC CHASE WON BY ${margin}. EXPLORE THE WHAT-IFS.`;
}