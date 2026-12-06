import { useState, useEffect, useMemo } from 'react'
import { MatchSummary } from '../types'
import { loadMatchIndex } from '../lib/data'

interface MatchPickerProps {
  onSelect: (match: MatchSummary) => void
}

export function MatchPicker({ onSelect }: MatchPickerProps) {
  const [matches, setMatches] = useState<MatchSummary[]>([])
  const [curatedMatches, setCuratedMatches] = useState<MatchSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [seasonFilter, setSeasonFilter] = useState<string>('all')
  const [teamFilter, setTeamFilter] = useState<string>('all')
  const [resultFilter, setResultFilter] = useState<'all' | 'won' | 'failed'>('all')

  useEffect(() => {
  loadMatches()
}, [])

  async function loadMatches() {
    try {
      const response = await fetch('/data/matches/index.json')
      if (!response.ok) throw new Error('FAILED TO LOAD MATCHES')
      const data = await response.json()
      const curated = data.filter((m: MatchSummary) => m.is_curated)
      const others = data.filter((m: MatchSummary) => !m.is_curated && m.second_balls_legal > 30)
      setCuratedMatches(curated)
      setMatches(others)
      setLoading(false)
    } catch (e) {
      setError('FAILED TO LOAD MATCHES. PLEASE REFRESH.')
      setLoading(false)
    }
  }

  // Extract unique seasons and teams for filter dropdowns
  const allSeasons = useMemo(() => {
    const seasons = new Set(matches.map(m => m.season.toString()))
    return Array.from(seasons).sort((a, b) => parseInt(b) - parseInt(a)) // Descending order
  }, [matches])

  const allTeams = useMemo(() => {
    const teams = new Set<string>()
    matches.forEach(m => {
      teams.add(m.team1)
      teams.add(m.team2)
    })
    return Array.from(teams).sort()
  }, [matches])

  const applyFilters = (matchList: MatchSummary[]) => {
    return matchList.filter(m => {
      const matchesSearch = !search ||
        m.team1.toLowerCase().includes(search.toLowerCase()) ||
        m.team2.toLowerCase().includes(search.toLowerCase()) ||
        m.venue.toLowerCase().includes(search.toLowerCase()) ||
        m.season.toString().includes(search)

      const matchesSeason = seasonFilter === 'all' || m.season.toString() === seasonFilter
      const matchesTeam = teamFilter === 'all' || m.team1 === teamFilter || m.team2 === teamFilter
      const matchesResult = resultFilter === 'all' ||
        (resultFilter === 'won' && m.winner === m.team2) ||
        (resultFilter === 'failed' && m.winner !== m.team2)

      return matchesSearch && matchesSeason && matchesTeam && matchesResult
    })
  }

  const filteredMatches = useMemo(() => applyFilters(matches), [matches, search, seasonFilter, teamFilter, resultFilter])
  const curatedFiltered = useMemo(() => applyFilters(curatedMatches), [curatedMatches, search, seasonFilter, teamFilter, resultFilter])

  const hasActiveFilters = seasonFilter !== 'all' || teamFilter !== 'all' || resultFilter !== 'all' || search !== ''

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="relative mb-6">
          <div className="w-16 h-16 rounded border-4 border-neon-cyan/30 border-t-neon-cyan animate-pixel-spin"
               style={{ animation: 'pixel-spin 1s linear infinite' }} />
          <div className="absolute inset-0 w-16 h-16 rounded border-4 border-neon-magenta/30 border-t-neon-magenta"
               style={{ animation: 'pixel-spin 2s linear infinite reverse' }} />
        </div>
        <p className="arcade-title text-sm animate-pixel-pulse">LOADING MATCH DATABASE...</p>
        <p className="sr-only">Loading matches...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-12 card">
        <p className="text-neon-magenta mb-4 text-lg">{error}</p>
        <button onClick={loadMatches} className="btn-danger">[RETRY]</button>
      </div>
    )
  }

  if (curatedFiltered.length === 0 && filteredMatches.length === 0) {
    return (
      <div className="text-center py-12 card">
        <p className="text-gray-400 mb-4">NO MATCHES FOUND MATCHING YOUR SEARCH.</p>
        <button onClick={() => setSearch('')} className="btn-secondary">[CLEAR SEARCH]</button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8 animate-fade-in-down">
        <h1 className="arcade-title mb-3 flex items-center gap-3">
          <span>SELECT CHASE</span>
        </h1>
        <p className="text-gray-300 text-lg max-w-2xl">
          SELECT A FAMOUS IPL SECOND-INNINGS CHASE TO EXPLORE WHAT-IF SCENARIOS.
        </p>
      </div>

      <div className="mb-6">
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <label htmlFor="match-search" className="sr-only">SEARCH MATCHES</label>
          <input
            id="match-search"
            type="text"
            placeholder="SEARCH BY TEAM, VENUE, SEASON..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="input flex-1 sm:max-w-xs"
            aria-label="SEARCH MATCHES"
          />
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Season/Year Filter */}
          <div className="flex items-center gap-2">
            <label htmlFor="season-filter" className="text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">SEASON</label>
            <select
              id="season-filter"
              value={seasonFilter}
              onChange={e => setSeasonFilter(e.target.value)}
              className="input w-auto min-w-[140px] text-sm"
              aria-label="FILTER BY SEASON"
            >
              <option value="all">ALL SEASONS</option>
              {allSeasons.map(season => (
                <option key={season} value={season}>{season}</option>
              ))}
            </select>
          </div>

          {/* Team Filter */}
          <div className="flex items-center gap-2">
            <label htmlFor="team-filter" className="text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">TEAM</label>
            <select
              id="team-filter"
              value={teamFilter}
              onChange={e => setTeamFilter(e.target.value)}
              className="input w-auto min-w-[180px] text-sm"
              aria-label="FILTER BY TEAM"
            >
              <option value="all">ALL TEAMS</option>
              {allTeams.map(team => (
                <option key={team} value={team}>{team}</option>
              ))}
            </select>
          </div>

          {/* Result Filter */}
          <div className="flex items-center gap-2">
            <label htmlFor="result-filter" className="text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">RESULT</label>
            <select
              id="result-filter"
              value={resultFilter}
              onChange={e => setResultFilter(e.target.value as 'all' | 'won' | 'failed')}
              className="input w-auto min-w-[140px] text-sm"
              aria-label="FILTER BY RESULT"
            >
              <option value="all">ALL RESULTS</option>
              <option value="won">CHASE WON</option>
              <option value="failed">CHASE FAILED</option>
            </select>
          </div>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              onClick={() => {
                setSearch('')
                setSeasonFilter('all')
                setTeamFilter('all')
                setResultFilter('all')
              }}
              className="btn-secondary text-sm ml-auto"
            >
              CLEAR FILTERS
            </button>
          )}
        </div>
      </div>

      {/* Intro for new users */}
      <div className="mb-8 p-5 rounded border-4 animate-fade-in-up"
           style={{
             background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
             borderColor: '#00ffcc'
           }}>
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded border-3 flex items-center justify-center flex-shrink-0 animate-pixel-bounce"
               style={{
                 background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                 borderColor: '#00ffcc'
               }}>
            <svg className="w-7 h-7 text-neon-cyan" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-neon-cyan text-sm uppercase tracking-wider">NEW TO THE ARCADE?</p>
            <p className="text-gray-300 mt-1 leading-relaxed text-sm">
              PICK A MATCH, THEN CHANGE WHAT HAPPENED ON ANY BALL (LIKE TURNING A DOT BALL INTO A SIX).
              WE'LL SIMULATE THE MATCH 5,000 TIMES TO SHOW HOW THAT MOMENT REWROTE HISTORY.
            </p>
          </div>
        </div>
      </div>

      {/* Curated Matches Section */}
      <section className="mb-10 animate-slide-in-right">
        <div className="flex items-center gap-3 mb-5">
          <span className="badge badge-amber px-3 py-1.5">FEATURED</span>
          <h2 className="arcade-title text-base">FAMOUS CHASES</h2>
        </div>
        <p className="text-gray-400 mb-5 text-sm">HAND-PICKED DRAMATIC FINISHES WITH BALL-BY-BALL DATA.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {curatedFiltered.map(match => (
            <MatchCard key={match.match_id} match={match} onSelect={onSelect} featured />
          ))}
        </div>
      </section>

      {/* All Matches Section */}
      <section className="animate-slide-in-right">
        <div className="flex items-center justify-between mb-5">
          <h2 className="arcade-title text-base">ALL CHASES <span className="text-gray-500 font-normal text-sm">({filteredMatches.length})</span></h2>
          <button
            onClick={() => setShowAll(!showAll)}
            className="text-sm text-neon-cyan hover:text-neon-yellow font-bold uppercase tracking-wider transition-colors bg-transparent border-none px-0"
          >
            {showAll ? '[SHOW FEWER]' : `[SHOW ${filteredMatches.length > 20 ? '20' : 'ALL'} MORE]`}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMatches.slice(0, showAll ? undefined : 20).map(match => (
            <MatchCard key={match.match_id} match={match} onSelect={onSelect} />
          ))}
        </div>
        {filteredMatches.length > 20 && !showAll && (
          <p className="text-center text-sm text-gray-500 mt-6">AND {filteredMatches.length - 20} MORE MATCHES...</p>
        )}
      </section>
    </div>
  )
}

interface MatchCardProps {
  match: MatchSummary
  onSelect: (match: MatchSummary) => void
  featured?: boolean
}

function MatchCard({ match, onSelect, featured }: MatchCardProps) {
  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    } catch {
      return dateStr
    }
  }

  const isChaseWon = match.winner === match.team2;

  return (
    <button
      onClick={() => onSelect(match)}
      className={`card p-5 hover-lift transition-all duration-100 relative overflow-hidden group text-left ${featured ? 'border-neon-yellow' : ''}`}
      style={{
        boxShadow: '6px 6px 0 rgba(0,0,0,0.5), inset 0 0 0 1px rgba(0,255,204,0.1)',
        borderWidth: featured ? '4px' : '3px'
      }}
      aria-label={`SELECT ${match.team1} VS ${match.team2}, ${formatDate(match.date)}`}
    >
      {/* Featured glow effect */}
      {featured && (
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
             style={{
               background: 'linear-gradient(90deg, transparent, rgba(255,204,0,0.1), transparent)',
               animation: 'neon-gradient 2s linear infinite'
             }} />
      )}

      <div className="flex items-start justify-between gap-2 mb-3 relative z-10">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-white text-sm truncate uppercase tracking-wider">
            {match.team1} <span className="text-gray-500">VS</span> {match.team2}
          </p>
          <p className="text-xs text-gray-400 mt-1 font-mono">
            {formatDate(match.date)} • {match.venue.split(',')[0]}
          </p>
        </div>
        {featured && (
          <span className="badge badge-amber shrink-0">FEATURED</span>
        )}
      </div>

      <div className="flex items-center justify-between text-xs relative z-10">
        <div className="flex items-center gap-2">
          <span className="font-mono text-neon-cyan font-bold cursor-help px-3 py-1 rounded border-2"
                style={{
                  background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                  borderColor: '#003322'
                }}>
            TARGET: {match.target}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${isChaseWon ? 'badge-green' : 'badge-red'} px-3 py-1 flex items-center gap-1`}>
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

      <div className="mt-4 pt-4 border-t relative z-10" style={{ borderColor: '#003322' }}>
        <div className="flex items-center justify-between text-xs">
          <span className="cursor-help flex items-center gap-1 text-gray-400 hover:text-neon-cyan transition-colors font-mono">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {match.second_balls_legal} BALLS
          </span>
          <span className="cursor-help flex items-center gap-1 text-gray-400 hover:text-neon-magenta transition-colors font-mono">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {match.margin_wickets !== undefined
              ? `BY ${match.margin_wickets} WKTS`
              : `BY ${match.margin_runs} RUNS`}
          </span>
        </div>
      </div>
    </button>
  )
}

// Add pixel spin animation
const style = document.createElement('style');
style.textContent = `
  @keyframes pixel-spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  .animate-pixel-spin { animation: pixel-spin 1s linear infinite; }
`;
if (typeof document !== 'undefined') {
  document.head.appendChild(style);
}