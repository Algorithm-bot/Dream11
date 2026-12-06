import { SimResult } from '../types'

interface DistributionChartProps {
  baseline: SimResult
  counterfactual: SimResult
}

function toEntries(dist: unknown): Array<[number, number]> {
  if (!dist) return []
  if (Array.isArray(dist)) {
    return dist
      .map((count, idx) => [idx, Number(count) || 0] as [number, number])
      .filter(([, count]) => count > 0)
  }
  if (typeof dist === 'object') {
    return Object.entries(dist as Record<string, unknown>)
      .map(([k, v]) => [Number(k), Number(v) || 0] as [number, number])
      .filter(([k, count]) => !Number.isNaN(k) && count > 0)
      .sort((a, b) => a[0] - b[0])
  }
  return []
}

function calcMean(entries: Array<[number, number]>, fallback?: number): number | null {
  const total = entries.reduce((sum, [, count]) => sum + count, 0)
  if (total > 0) {
    return entries.reduce((sum, [val, count]) => sum + val * count, 0) / total
  }
  return typeof fallback === 'number' && !Number.isNaN(fallback) ? fallback : null
}

export function DistributionChart({ baseline, counterfactual }: DistributionChartProps) {
  const width = 600
  const height = 220
  const margin = { top: 24, right: 24, bottom: 28, left: 36 }
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  const baseAny = baseline as any
  const cfAny = counterfactual as any

  // 1. Final Score Distribution (from SimResult.finalScoreDistribution)
  const baseRunsEntries = toEntries(baseAny.finalScoreDistribution ?? baseAny.runsDist)
  const cfRunsEntries = toEntries(cfAny.finalScoreDistribution ?? cfAny.runsDist)

  const baselineMeanRuns = calcMean(
    baseRunsEntries,
    baseAny.expectedFinalScore ?? baseAny.meanRuns
  )
  const counterfactualMeanRuns = calcMean(
    cfRunsEntries,
    cfAny.expectedFinalScore ?? cfAny.meanRuns
  )

  // 2. Wickets in Hand on Wins (from SimResult.outcomeDistribution.winByWickets)
  const baseWktsInHandEntries = toEntries(baseAny.outcomeDistribution?.winByWickets)
  const cfWktsInHandEntries = toEntries(cfAny.outcomeDistribution?.winByWickets)

  // Convert wickets-in-hand (1..10) to wickets-lost (10 - wktsInHand) for consistency
  const baseWktsLostEntries: Array<[number, number]> = baseWktsInHandEntries
    .map(([wktsInHand, count]) => [Math.max(0, 10 - wktsInHand), count] as [number, number])
    .sort((a, b) => a[0] - b[0])

  const cfWktsLostEntries: Array<[number, number]> = cfWktsInHandEntries
    .map(([wktsInHand, count]) => [Math.max(0, 10 - wktsInHand), count] as [number, number])
    .sort((a, b) => a[0] - b[0])

  const baselineMeanWickets = calcMean(baseWktsLostEntries)
  const counterfactualMeanWickets = calcMean(cfWktsLostEntries)

  // 3. Win Probabilities (supports both 0-1 winProb and 0-100 baselineWinPct/editedWinPct)
  const baseWinPct =
    typeof baseAny.winProb === 'number'
      ? baseAny.winProb * 100
      : typeof baseAny.baselineWinPct === 'number'
        ? baseAny.baselineWinPct
        : 0

  const cfWinPct =
    typeof cfAny.winProb === 'number'
      ? cfAny.winProb * 100
      : typeof cfAny.editedWinPct === 'number'
        ? cfAny.editedWinPct
        : 0

  // 4. Average Balls from sampleTrajectories length (if available)
  const calcAvgTrajectoryBalls = (trajs: unknown): number | null => {
    if (!Array.isArray(trajs) || trajs.length === 0) return null
    const valid = trajs.filter(t => Array.isArray(t) && t.length > 0)
    if (valid.length === 0) return null
    return valid.reduce((sum, t) => sum + t.length, 0) / valid.length
  }

  const baseAvgBalls = calcAvgTrajectoryBalls(baseAny.sampleTrajectories)
  const cfAvgBalls = calcAvgTrajectoryBalls(cfAny.sampleTrajectories)

  // Runs scaling
  const allRunsKeys = [...baseRunsEntries.map(e => e[0]), ...cfRunsEntries.map(e => e[0])]
  const minRuns = allRunsKeys.length > 0 ? Math.max(0, Math.min(...allRunsKeys) - 5) : 0
  const maxRuns = allRunsKeys.length > 0 ? Math.max(...allRunsKeys) + 5 : 200
  const runsSpan = Math.max(1, maxRuns - minRuns)
  const maxRunsCount = Math.max(
    1,
    ...baseRunsEntries.map(e => e[1]),
    ...cfRunsEntries.map(e => e[1])
  )

  const runsX = (runs: number) => margin.left + ((runs - minRuns) / runsSpan) * innerWidth
  const runsY = (count: number) => margin.top + innerHeight - (count / maxRunsCount) * innerHeight

  // Wickets scaling
  const maxWicketsCount = Math.max(
    1,
    ...baseWktsLostEntries.map(e => e[1]),
    ...cfWktsLostEntries.map(e => e[1])
  )
  const wicketsX = (w: number) => margin.left + (w / 10) * innerWidth
  const wicketsY = (count: number) => margin.top + innerHeight - (count / maxWicketsCount) * innerHeight

  return (
    <div className="card-elevated p-5 space-y-8 hover-lift animate-fade-in-up overflow-hidden">
      <h3 className="text-subheading font-bold text-primary">Outcome Distributions</h3>

      {/* Runs Distribution */}
      <div>
        <h4 className="font-semibold text-primary mb-3 flex items-center gap-2 text-sm">
          <span className="w-3 h-3 rounded-[2px]" style={{ background: 'var(--color-primary)' }} />
          Final Score Distribution
        </h4>
        <div className="w-full overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block"
            role="img"
            aria-labelledby="runs-chart-title runs-chart-desc"
          >
            <title id="runs-chart-title">Final Score Distribution</title>
            <desc id="runs-chart-desc">
              Histogram comparing baseline and counterfactual final score distributions.
            </desc>

            {/* Grid */}
            <g stroke="var(--color-border)" strokeWidth="1" aria-hidden="true">
              {[0, 0.25, 0.5, 0.75, 1].map(p => (
                <line
                  key={p}
                  x1={margin.left}
                  x2={width - margin.right}
                  y1={margin.top + innerHeight * (1 - p)}
                  y2={margin.top + innerHeight * (1 - p)}
                />
              ))}
            </g>

            {/* Baseline bars */}
            <g>
              {baseRunsEntries.map(([runs, count]) => {
                const x = runsX(runs)
                const barWidth = Math.max(3, (innerWidth / runsSpan) * 0.85)
                const y = runsY(count)
                const h = Math.max(0, margin.top + innerHeight - y)
                return (
                  <rect
                    key={`base-${runs}`}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="var(--color-primary)"
                    fillOpacity="0.35"
                    stroke="var(--color-primary)"
                    strokeWidth="0.75"
                  />
                )
              })}
            </g>

            {/* Counterfactual bars */}
            <g>
              {cfRunsEntries.map(([runs, count]) => {
                const x = runsX(runs)
                const barWidth = Math.max(3, (innerWidth / runsSpan) * 0.85)
                const y = runsY(count)
                const h = Math.max(0, margin.top + innerHeight - y)
                return (
                  <rect
                    key={`cf-${runs}`}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="var(--color-info)"
                    fillOpacity="0.35"
                    stroke="var(--color-info)"
                    strokeWidth="0.75"
                  />
                )
              })}
            </g>

            {/* Mean lines */}
            {baselineMeanRuns !== null && (
              <>
                <line
                  x1={runsX(baselineMeanRuns)}
                  x2={runsX(baselineMeanRuns)}
                  y1={margin.top}
                  y2={margin.top + innerHeight}
                  stroke="var(--color-primary)"
                  strokeWidth="2"
                  strokeDasharray="4,4"
                />
                <text
                  x={runsX(baselineMeanRuns)}
                  y={margin.top - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--color-primary)"
                  fontWeight="bold"
                  fontFamily="var(--font-mono)"
                >
                  μ={baselineMeanRuns.toFixed(0)}
                </text>
              </>
            )}

            {counterfactualMeanRuns !== null && (
              <>
                <line
                  x1={runsX(counterfactualMeanRuns)}
                  x2={runsX(counterfactualMeanRuns)}
                  y1={margin.top}
                  y2={margin.top + innerHeight}
                  stroke="var(--color-info)"
                  strokeWidth="2"
                  strokeDasharray="4,4"
                />
                <text
                  x={runsX(counterfactualMeanRuns)}
                  y={margin.top - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fill="var(--color-info)"
                  fontWeight="bold"
                  fontFamily="var(--font-mono)"
                >
                  μ={counterfactualMeanRuns.toFixed(0)}
                </text>
              </>
            )}
          </svg>

          <div className="flex justify-between px-4 text-caption text-muted font-mono mt-1">
            <span>{Math.round(minRuns)}</span>
            <span>{Math.round((minRuns + maxRuns) / 2)}</span>
            <span>{Math.round(maxRuns)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6 mt-3 text-caption font-mono">
          <div className="flex items-center gap-2">
            <div className="w-6 h-3 rounded-[2px]" style={{ background: 'var(--color-primary)' }} />
            <span className="text-muted">
              Baseline (Avg: {baselineMeanRuns !== null ? baselineMeanRuns.toFixed(1) : 'N/A'})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-3 rounded-[2px]" style={{ background: 'var(--color-info)' }} />
            <span className="text-muted">
              Counterfactual (Avg: {counterfactualMeanRuns !== null ? counterfactualMeanRuns.toFixed(1) : 'N/A'})
            </span>
          </div>
        </div>
      </div>

      {/* Wickets Distribution */}
      <div>
        <h4 className="font-semibold text-primary mb-3 flex items-center gap-2 text-sm">
          <span className="w-3 h-3 rounded-[2px]" style={{ background: 'var(--color-error)' }} />
          Wickets Lost Distribution (Winning Chases)
        </h4>
        <div className="w-full overflow-hidden rounded-[2px] border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto block"
            role="img"
            aria-labelledby="wickets-chart-title wickets-chart-desc"
          >
            <title id="wickets-chart-title">Wickets Lost Distribution</title>
            <desc id="wickets-chart-desc">
              Histogram comparing baseline and counterfactual wickets lost on successful chases.
            </desc>

            {/* Grid */}
            <g stroke="var(--color-border)" strokeWidth="1" aria-hidden="true">
              {[0, 0.25, 0.5, 0.75, 1].map(p => (
                <line
                  key={p}
                  x1={margin.left}
                  x2={width - margin.right}
                  y1={margin.top + innerHeight * (1 - p)}
                  y2={margin.top + innerHeight * (1 - p)}
                />
              ))}
            </g>

            {/* Baseline bars */}
            <g>
              {baseWktsLostEntries.map(([w, count]) => {
                const x = wicketsX(w)
                const barWidth = Math.max(12, (innerWidth / 11) * 0.75)
                const y = wicketsY(count)
                const h = Math.max(0, margin.top + innerHeight - y)
                return (
                  <rect
                    key={`base-w-${w}`}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="var(--color-primary)"
                    fillOpacity="0.35"
                    stroke="var(--color-primary)"
                    strokeWidth="0.75"
                  />
                )
              })}
            </g>

            {/* Counterfactual bars */}
            <g>
              {cfWktsLostEntries.map(([w, count]) => {
                const x = wicketsX(w)
                const barWidth = Math.max(12, (innerWidth / 11) * 0.75)
                const y = wicketsY(count)
                const h = Math.max(0, margin.top + innerHeight - y)
                return (
                  <rect
                    key={`cf-w-${w}`}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="var(--color-info)"
                    fillOpacity="0.35"
                    stroke="var(--color-info)"
                    strokeWidth="0.75"
                  />
                )
              })}
            </g>

            {/* Mean lines */}
            {baselineMeanWickets !== null && (
              <line
                x1={wicketsX(baselineMeanWickets)}
                x2={wicketsX(baselineMeanWickets)}
                y1={margin.top}
                y2={margin.top + innerHeight}
                stroke="var(--color-primary)"
                strokeWidth="2"
                strokeDasharray="4,4"
              />
            )}
            {counterfactualMeanWickets !== null && (
              <line
                x1={wicketsX(counterfactualMeanWickets)}
                x2={wicketsX(counterfactualMeanWickets)}
                y1={margin.top}
                y2={margin.top + innerHeight}
                stroke="var(--color-info)"
                strokeWidth="2"
                strokeDasharray="4,4"
              />
            )}
          </svg>

          <div className="flex justify-between px-4 text-caption text-muted font-mono mt-1">
            {[0, 2, 4, 6, 8, 10].map(w => <span key={w}>{w}</span>)}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6 mt-3 text-caption font-mono">
          <div className="flex items-center gap-2">
            <div className="w-6 h-3 rounded-[2px]" style={{ background: 'var(--color-primary)' }} />
            <span className="text-muted">
              Baseline (Avg: {baselineMeanWickets !== null ? `${baselineMeanWickets.toFixed(1)} wkts` : 'N/A'})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-3 rounded-[2px]" style={{ background: 'var(--color-info)' }} />
            <span className="text-muted">
              Counterfactual (Avg: {counterfactualMeanWickets !== null ? `${counterfactualMeanWickets.toFixed(1)} wkts` : 'N/A'})
            </span>
          </div>
        </div>
      </div>

      {/* Summary Stats - 2x2 Grid so cards stay cleanly inside container */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 animate-fade-in-up">
        <StatCard
          label="Avg Runs"
          baseline={baselineMeanRuns !== null ? baselineMeanRuns.toFixed(1) : 'N/A'}
          counterfactual={counterfactualMeanRuns !== null ? counterfactualMeanRuns.toFixed(1) : 'N/A'}
          unit="runs"
        />
        <StatCard
          label="Avg Wickets"
          baseline={baselineMeanWickets !== null ? baselineMeanWickets.toFixed(1) : 'N/A'}
          counterfactual={counterfactualMeanWickets !== null ? counterfactualMeanWickets.toFixed(1) : 'N/A'}
          unit="wkts"
        />
        <StatCard
          label="Win %"
          baseline={baseWinPct.toFixed(1)}
          counterfactual={cfWinPct.toFixed(1)}
          unit="%"
        />
        <StatCard
          label="Avg Balls"
          baseline={baseAvgBalls !== null ? baseAvgBalls.toFixed(0) : '120'}
          counterfactual={cfAvgBalls !== null ? cfAvgBalls.toFixed(0) : '120'}
          unit="balls"
        />
      </div>
    </div>
  )
}

interface StatCardProps {
  label: string
  baseline: string
  counterfactual: string
  unit: string
}

function StatCard({ label, baseline, counterfactual, unit }: StatCardProps) {
  const baseNum = parseFloat(baseline)
  const cfNum = parseFloat(counterfactual)
  const hasDiff = !Number.isNaN(baseNum) && !Number.isNaN(cfNum)
  const diff = hasDiff ? cfNum - baseNum : 0
  const isPositive = diff > 0

  return (
    <div className="stat-card p-4 flex flex-col justify-between text-center hover-lift">
      <div className="stat-label mb-1.5">{label}</div>

      <div className="flex items-baseline justify-center gap-1.5 whitespace-nowrap my-1">
        <span className="stat-value font-mono font-bold leading-none">
          {counterfactual}
        </span>
        {counterfactual !== 'N/A' && unit && (
          <span className="text-sm font-mono font-semibold text-muted">
            {unit}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-col items-center gap-0.5 font-mono">
        {hasDiff && (
          <span
            className={`text-xs font-bold ${
              isPositive ? 'text-success' : diff < 0 ? 'text-error' : 'text-muted'
            }`}
          >
            {isPositive ? '+' : ''}
            {diff.toFixed(1)} {unit}
          </span>
        )}
        <span className="text-caption text-muted">
          Was {baseline}{baseline !== 'N/A' && unit ? ` ${unit}` : ''}
        </span>
      </div>
    </div>
  )
}