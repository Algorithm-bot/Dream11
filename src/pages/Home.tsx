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
      setError('Failed to load matches. Please refresh the page.');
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
            <div className="w-16 h-16 rounded-full border-4 border-[var(--color-primary-light)] border-t-primary animate-spin" />
          </div>
          <p className="text-heading font-bold text-primary animate-pulse">Loading matches…</p>
          <p className="sr-only">Loading matches...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="card-elevated p-8 max-w-md text-center animate-fade-in-up" style={{ borderColor: 'var(--color-error)' }}>
          <p className="text-error mb-4 text-lg">{error}</p>
          <button onClick={loadMatches} className="btn-danger">Retry</button>
        </div>
      </div>
    );
  }

  const otherMatches = getOtherMatches(matches);

  return (
    <div className="min-h-screen">
      <Header onHomeClick={() => {}} />

      <main className="container-main py-8 md:py-12 relative z-10">
        {/* Hero Section */}
        <section className="mb-12 md:mb-16 text-center animate-fade-in-down">
          <h1 className="text-hero font-bold text-gradient-primary mb-4">What-If Machine</h1>
          <p className="text-body-lg text-secondary mb-8 max-w-2xl mx-auto leading-relaxed">
            Settle cricket's greatest arguments. Pick a famous IPL chase, change one moment,
            and see how the story rewrites itself.
          </p>

          {/* Plain-English What-If Input */}
          <form onSubmit={handleWhatIfSubmit} className="max-w-xl mx-auto">
            <label htmlFor="whatif-input" className="sr-only">
              Ask a what-if question
            </label>
            <div className="flex gap-3">
              <input
                id="whatif-input"
                type="text"
                value={whatIfText}
                onChange={e => setWhatIfText(e.target.value)}
                placeholder='e.g. "What if Pollard survived the 16th over?"'
                className="input flex-1 text-base"
                aria-label="Ask a what-if question in plain English"
                maxLength={300}
              />
              <button
                type="submit"
                disabled={!whatIfText.trim()}
                className="btn-primary px-6 whitespace-nowrap"
              >
                Explore
              </button>
            </div>
            <p className="text-caption text-muted mt-2">
              Type any what-if. The AI will parse it into an edit you can review before simulating.
            </p>
          </form>
        </section>

        {/* Curated Matches */}
        <section className="mb-12 animate-fade-in-up">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-heading font-bold flex items-center gap-3">
              <span className="badge-primary px-3 py-1">Featured</span>
              Famous Chases
            </h2>
          </div>
          <p className="text-body text-secondary mb-6 max-w-2xl">Hand-picked dramatic finishes with ball-by-ball data. Tap a match to explore.</p>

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
        <section className="animate-fade-in-up">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-heading font-bold">All Chases <span className="text-muted font-normal text-subheading">({otherMatches.length})</span></h2>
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
            <p className="text-center text-body text-muted mt-6">And {otherMatches.length - 20} more matches available…</p>
          )}
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 text-center text-body text-muted animate-fade-in-up border-t border-[var(--color-border)]">
          <p className="mb-1">
            Data sourced from <a href="https://cricsheet.org/" target="_blank" rel="noopener noreferrer" className="text-primary hover:text-primary-hover underline">Cricsheet</a> under their open data licence.
          </p>
          <p>Simulations use historical data and are estimates, not predictions.</p>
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
      className="card-elevated p-5 relative overflow-hidden hover-lift transition-all group animate-fade-in-up"
      style={{
        '--team1-primary': team1Colors.primary,
        '--team2-primary': team2Colors.primary,
      } as React.CSSProperties}
      aria-label={`${match.team1} vs ${match.team2}, ${formatDate(match.date)}`}
    >
      {/* Team color accent bar at top */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r" style={{ background: `linear-gradient(90deg, ${team1Colors.primary}, ${team2Colors.primary})` }} />

      <div className="relative z-10">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-primary text-sm truncate">
              {match.team1} <span className="text-muted">vs</span> {match.team2}
            </p>
            <p className="text-caption text-muted mt-1 font-mono">
              {formatDate(match.date)} • {match.venue.split(',')[0]}
            </p>
          </div>
          <span className="badge-primary shrink-0">Featured</span>
        </div>

        <div className="flex items-center justify-between text-caption font-mono mb-3">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-primary">Target: {match.target}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`badge ${match.winner === match.team2 ? 'badge-success' : 'badge-error'} px-3 py-1 flex items-center gap-1`}>
              {match.winner === match.team2 ? (
                <>
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  Chase Success
                </>
              ) : (
                <>
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 001.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  Chase Failed
                </>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-caption text-muted font-mono pt-3 border-t border-[var(--color-border)]">
          <span>{match.second_balls_legal} balls</span>
          <span>
            {match.margin_wickets !== undefined
              ? `by ${match.margin_wickets} wkts`
              : `by ${match.margin_runs} runs`}
          </span>
        </div>

        {/* Hook line */}
        <p className="mt-3 text-caption text-muted italic line-clamp-2">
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
        borderLeft: `3px solid ${team2Colors.primary}`,
      } as React.CSSProperties}
      aria-label={`${match.team1} vs {match.team2}, ${formatDate(match.date)}`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-primary text-sm truncate">
            {match.team1} <span className="text-muted">vs</span> {match.team2}
          </p>
          <p className="text-caption text-muted font-mono">
            {formatDate(match.date)} • {match.venue.split(',')[0]}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between text-caption font-mono mb-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-primary">Target: {match.target}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${match.winner === match.team2 ? 'badge-success' : 'badge-error'} px-2 py-1 flex items-center gap-1`}>
            {match.winner === match.team2 ? (
              <>
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Chase Success
              </>
            ) : (
              <>
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 001.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                Chase Failed
              </>
            )}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between text-caption text-muted font-mono pt-2 border-t border-[var(--color-border)]">
        <span>{match.second_balls_legal} balls</span>
        <span>
          {match.margin_wickets !== undefined
            ? `by ${match.margin_wickets} wkts`
            : `by ${match.margin_runs} runs`}
        </span>
      </div>
    </button>
  );
}

function getHookLine(match: MatchSummary): string {
  const balls = match.second_balls_legal;
  const margin = match.margin_wickets !== undefined
    ? `${match.margin_wickets} wickets`
    : `${match.margin_runs} runs`;

  if (balls >= 118) {
    return `Went down to the last ${120 - balls + 1} balls — was there a turning point earlier?`;
  }
  if (match.margin_wickets !== undefined && match.margin_wickets <= 2) {
    return `A nail-biter won by ${margin}. Which over really decided it?`;
  }
  if (match.target >= 200) {
    return `A massive ${match.target} chase. Could a single moment have changed the outcome?`;
  }
  return `A dramatic chase won by ${margin}. Explore the what-ifs.`;
}