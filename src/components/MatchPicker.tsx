import { useState, useEffect, useMemo } from 'react'
import { MatchSummary } from '../types'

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
        <div className="loader" role="status" aria-label="Loading matches"></div>
        <p className="text-body text-muted mt-4">Loading match database...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card card-elevated text-center p-8">
        <p className="text-error mb-4 text-heading">{error}</p>
        <button onClick={loadMatches} className="btn-danger">Retry</button>
      </div>
    )
  }

  if (curatedFiltered.length === 0 && filteredMatches.length === 0) {
    return (
      <div className="card card-elevated text-center p-8">
        <p className="text-muted mb-4">NO MATCHES FOUND MATCHING YOUR SEARCH.</p>
        <button onClick={() => setSearch('')} className="btn-secondary">Clear Search</button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8 animate-fade-in-down">
        <h1 className="text-heading font-bold text-primary mb-3">SELECT CHASE</h1>
        <p className="text-body text-secondary max-w-2xl">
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
            <label htmlFor="season-filter" className="label">SEASON</label>
            <select
              id="season-filter"
              value={seasonFilter}
              onChange={e => setSeasonFilter(e.target.value)}
              className="input select w-auto min-w-[140px]"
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
            <label htmlFor="team-filter" className="label">TEAM</label>
            <select
              id="team-filter"
              value={teamFilter}
              onChange={e => setTeamFilter(e.target.value)}
              className="input select w-auto min-w-[180px]"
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
            <label htmlFor="result-filter" className="label">RESULT</label>
            <select
              id="result-filter"
              value={resultFilter}
              onChange={e => setResultFilter(e.target.value as 'all' | 'won' | 'failed')}
              className="input select w-auto min-w-[140px]"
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
              className="btn-secondary ml-auto"
            >
              CLEAR FILTERS
            </button>
          )}
        </div>
      </div>

      {/* Intro for new users */}
      <div className="card mb-8 p-5 animate-fade-in-up border-primary">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-[4px] flex items-center justify-center flex-shrink-0" style={{ background: 'var(--color-primary-light)', border: '1px solid var(--color-primary)' }}>
            <svg className="w-7 h-7 text-primary" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <div>
            <p className="font-brand font-semibold text-primary text-xs uppercase tracking-wider">NEW TO THE WHAT-IF MACHINE?</p>
            <p className="text-body text-secondary mt-1 leading-relaxed">
              PICK A MATCH, THEN CHANGE WHAT HAPPENED ON ANY BALL (LIKE TURNING A DOT BALL INTO A SIX).
              WE'LL SIMULATE THE MATCH 5,000 TIMES TO SHOW HOW THAT MOMENT REWROTE HISTORY.
            </p>
          </div>
        </div>
      </div>

      {/* Curated Matches Section */}
      <section className="mb-10 animate-fade-in-up">
        <div className="flex items-center gap-3 mb-5">
          <span className="badge badge-primary">FEATURED</span>
          <h2 className="text-heading font-bold text-primary">FAMOUS CHASES</h2>
        </div>
        <p className="text-body text-secondary mb-5">HAND-PICKED DRAMATIC FINISHES WITH BALL-BY-BALL DATA.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {curatedFiltered.map(match => (
            <MatchCard key={match.match_id} match={match} onSelect={onSelect} featured />
          ))}
        </div>
      </section>

      {/* All Matches Section */}
      <section className="animate-fade-in-up">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-heading font-bold text-primary">ALL CHASES <span className="font-normal text-muted text-sm">({filteredMatches.length})</span></h2>
          <button
            onClick={() => setShowAll(!showAll)}
            className="btn-ghost text-sm"
          >
            {showAll ? 'SHOW FEWER' : `SHOW ${filteredMatches.length > 20 ? '20' : 'ALL'} MORE`}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMatches.slice(0, showAll ? undefined : 20).map(match => (
            <MatchCard key={match.match_id} match={match} onSelect={onSelect} />
          ))}
        </div>
        {filteredMatches.length > 20 && !showAll && (
          <p className="text-center text-caption text-muted mt-6">AND {filteredMatches.length - 20} MORE MATCHES...</p>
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
      className={`card card-interactive p-5 relative overflow-hidden group text-left ${featured ? 'border-primary shadow-primary' : ''}`}
      aria-label={`SELECT ${match.team1} VS ${match.team2}, ${formatDate(match.date)}`}
    >
      <div className="flex items-start justify-between gap-2 mb-3 relative z-10">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-primary text-sm truncate uppercase tracking-wider font-brand">
            {match.team1} <span className="text-muted">VS</span> {match.team2}
          </p>
          <p className="text-caption text-muted mt-1 font-mono">
            {formatDate(match.date)} • {match.venue.split(',')[0]}
          </p>
        </div>
        {featured && (
          <span className="badge badge-primary shrink-0">FEATURED</span>
        )}
      </div>

      <div className="flex items-center justify-between text-xs relative z-10">
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-primary px-3 py-1 rounded-[2px]" style={{ border: '1px solid var(--color-primary)', background: 'var(--color-primary-light)' }}>
            TARGET: {match.target}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge px-3 py-1 flex items-center gap-1 ${isChaseWon ? 'badge-success' : 'badge-error'}`}>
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

      <div className="mt-4 pt-4 border-t relative z-10">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1 text-muted hover:text-primary transition-colors font-mono cursor-help">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {match.second_balls_legal} BALLS
          </span>
          <span className="flex items-center gap-1 text-muted hover:text-primary transition-colors font-mono cursor-help">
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