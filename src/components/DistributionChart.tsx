import { SimResult } from '../types'

interface DistributionChartProps {
  baseline: SimResult
  counterfactual: SimResult
}

export function DistributionChart({ baseline, counterfactual }: DistributionChartProps) {
  const width = typeof window !== 'undefined' ? window.innerWidth - 32 : 360
  const height = 250
  const margin = { top: 20, right: 30, bottom: 40, left: 50 }
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  // Runs distribution - find max for scaling
  const maxRuns = Math.max(
    baseline.runsDist.length - 1,
    counterfactual.runsDist.length - 1
  )
  const maxRunsCount = Math.max(
    ...baseline.runsDist,
    ...counterfactual.runsDist
  )

  // Wickets distribution
  const maxWicketsCount = Math.max(
    ...baseline.wicketsDist,
    ...counterfactual.wicketsDist
  )

  const runsX = (runs: number) => margin.left + (runs / maxRuns) * innerWidth
  const runsY = (count: number) => margin.top + innerHeight - (count / maxRunsCount) * innerHeight

  const wicketsX = (w: number) => margin.left + (w / 10) * innerWidth
  const wicketsY = (count: number) => margin.top + innerHeight - (count / maxWicketsCount) * innerHeight

  // Mean lines
  const baselineMeanRuns = baseline.runsDist.reduce((sum, count, runs) => sum + count * runs, 0) / baseline.runsDist.reduce((a, b) => a + b, 0)
  const counterfactualMeanRuns = counterfactual.runsDist.reduce((sum, count, runs) => sum + count * runs, 0) / counterfactual.runsDist.reduce((a, b) => a + b, 0)

  const baselineMeanWickets = baseline.wicketsDist.reduce((sum, count, w) => sum + count * w, 0) / baseline.wicketsDist.reduce((a, b) => a + b, 0)
  const counterfactualMeanWickets = counterfactual.wicketsDist.reduce((sum, count, w) => sum + count * w, 0) / counterfactual.wicketsDist.reduce((a, b) => a + b, 0)

  return (
    <div className="card p-4 space-y-8 hover-lift animate-fade-in-up" style={{ borderColor: '#003322' }}>
      <h3 className="arcade-title text-sm text-neon-cyan">OUTCOME DISTRIBUTIONS</h3>

      {/* Runs Distribution */}
      <div>
        <h4 className="font-bold text-white mb-3 flex items-center gap-2 text-sm uppercase tracking-wider">
          <span className="w-3 h-3 rounded" style={{ background: 'linear-gradient(90deg, #00ffcc, #00ccff)' }} />
          RUNS SCORED DISTRIBUTION
        </h4>
        <div className="relative" style={{ width: '100%', height: `${height}px` }}>
          <svg width={width} height={height} className="w-full h-full" role="img" aria-labelledby="runs-chart-title runs-chart-desc" style={{ imageRendering: 'pixelated' }}>
            <title id="runs-chart-title">Runs Scored Distribution</title>
            <desc id="runs-chart-desc">Histogram comparing baseline and counterfactual runs scored distributions. Baseline average: {baselineMeanRuns.toFixed(1)} runs. Counterfactual average: {counterfactualMeanRuns.toFixed(1)} runs. Vertical dashed lines show the mean for each distribution.</desc>
            <defs>
              <linearGradient id="baselineRunsGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#00ffcc" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#00ffcc" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="counterRunsGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#00ccff" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#00ccff" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            {/* Grid */}
            <g stroke="#003322" strokeWidth="0.5" aria-hidden="true">
              {[0.25, 0.5, 0.75].map(p => (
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
              {baseline.runsDist.map((count, runs) => {
                if (count === 0) return null
                const x = runsX(runs)
                const barWidth = Math.max(2, innerWidth / maxRuns * 0.8)
                const y = runsY(count)
                const h = innerHeight - (y - margin.top)
                return (
                  <rect
                    key={runs}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="url(#baselineRunsGrad)"
                    stroke="#00ffcc"
                    strokeWidth="0.5"
                    rx={1}
                  />
                )
              })}
            </g>

            {/* Counterfactual bars */}
            <g>
              {counterfactual.runsDist.map((count, runs) => {
                if (count === 0) return null
                const x = runsX(runs)
                const barWidth = Math.max(2, innerWidth / maxRuns * 0.8)
                const y = runsY(count)
                const h = innerHeight - (y - margin.top)
                return (
                  <rect
                    key={runs}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="url(#counterRunsGrad)"
                    stroke="#00ccff"
                    strokeWidth="0.5"
                    rx={1}
                  />
                )
              })}
            </g>

            {/* Mean lines */}
            <line
              x1={runsX(baselineMeanRuns)}
              x2={runsX(baselineMeanRuns)}
              y1={margin.top}
              y2={height - margin.bottom}
              stroke="#00ffcc"
              strokeWidth="2"
              strokeDasharray="4,4"
            />
            <line
              x1={runsX(counterfactualMeanRuns)}
              x2={runsX(counterfactualMeanRuns)}
              y1={margin.top}
              y2={height - margin.bottom}
              stroke="#00ccff"
              strokeWidth="2"
              strokeDasharray="4,4"
            />

            {/* Mean labels */}
            <text
              x={runsX(baselineMeanRuns)}
              y={margin.top - 5}
              textAnchor="middle"
              fontSize="9"
              fill="#00ffcc"
              fontWeight="bold"
              fontFamily="VT323, monospace"
            >
              μ={baselineMeanRuns.toFixed(0)}
            </text>
            <text
              x={runsX(counterfactualMeanRuns)}
              y={margin.top - 5}
              textAnchor="middle"
              fontSize="9"
              fill="#00ccff"
              fontWeight="bold"
              fontFamily="VT323, monospace"
            >
              μ={counterfactualMeanRuns.toFixed(0)}
            </text>
          </svg>

          <div className="flex justify-between px-2 text-[9px] text-gray-500 font-mono mt-2">
            <span>0</span>
            <span>{Math.round(maxRuns / 2)}</span>
            <span>{maxRuns}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 mt-3 text-xs font-mono uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(90deg, #00ffcc, #00ccff)' }} />
            <span className="text-gray-400">BASELINE (AVG: {baselineMeanRuns.toFixed(1)})</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(90deg, #00ccff, #00ffff)' }} />
            <span className="text-gray-400">COUNTERFACTUAL (AVG: {counterfactualMeanRuns.toFixed(1)})</span>
          </div>
        </div>
      </div>

      {/* Wickets Distribution */}
      <div>
        <h4 className="font-bold text-white mb-3 flex items-center gap-2 text-sm uppercase tracking-wider">
          <span className="w-3 h-3 rounded" style={{ background: 'linear-gradient(90deg, #ff0066, #ff3388)' }} />
          WICKETS LOST DISTRIBUTION
        </h4>
        <div className="relative" style={{ width: '100%', height: `${height}px` }}>
          <svg width={width} height={height} className="w-full h-full" role="img" aria-labelledby="wickets-chart-title wickets-chart-desc" style={{ imageRendering: 'pixelated' }}>
            <title id="wickets-chart-title">Wickets Lost Distribution</title>
            <desc id="wickets-chart-desc">Histogram comparing baseline and counterfactual wickets lost distributions. Baseline average: {baselineMeanWickets.toFixed(1)} wickets. Counterfactual average: {counterfactualMeanWickets.toFixed(1)} wickets. Vertical dashed lines show the mean for each distribution.</desc>
            <defs>
              <linearGradient id="baselineWktsGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#00ffcc" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#00ffcc" stopOpacity="0.4" />
              </linearGradient>
              <linearGradient id="counterWktsGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#00ccff" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#00ccff" stopOpacity="0.4" />
              </linearGradient>
            </defs>

            {/* Grid */}
            <g stroke="#003322" strokeWidth="0.5" aria-hidden="true">
              {[0.25, 0.5, 0.75].map(p => (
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
              {baseline.wicketsDist.map((count, w) => {
                if (count === 0) return null
                const x = wicketsX(w)
                const barWidth = Math.max(8, innerWidth / 11 * 0.8)
                const y = wicketsY(count)
                const h = innerHeight - (y - margin.top)
                return (
                  <rect
                    key={w}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="url(#baselineWktsGrad)"
                    stroke="#00ffcc"
                    strokeWidth="0.5"
                    rx={1}
                  />
                )
              })}
            </g>

            {/* Counterfactual bars */}
            <g>
              {counterfactual.wicketsDist.map((count, w) => {
                if (count === 0) return null
                const x = wicketsX(w)
                const barWidth = Math.max(8, innerWidth / 11 * 0.8)
                const y = wicketsY(count)
                const h = innerHeight - (y - margin.top)
                return (
                  <rect
                    key={w}
                    x={x - barWidth / 2}
                    y={y}
                    width={barWidth}
                    height={h}
                    fill="url(#counterWktsGrad)"
                    stroke="#00ccff"
                    strokeWidth="0.5"
                    rx={1}
                  />
                )
              })}
            </g>

            {/* Mean lines */}
            <line
              x1={wicketsX(baselineMeanWickets)}
              x2={wicketsX(baselineMeanWickets)}
              y1={margin.top}
              y2={height - margin.bottom}
              stroke="#00ffcc"
              strokeWidth="2"
              strokeDasharray="4,4"
            />
            <line
              x1={wicketsX(counterfactualMeanWickets)}
              x2={wicketsX(counterfactualMeanWickets)}
              y1={margin.top}
              y2={height - margin.bottom}
              stroke="#00ccff"
              strokeWidth="2"
              strokeDasharray="4,4"
            />
          </svg>

          <div className="flex justify-between px-2 text-[9px] text-gray-500 font-mono mt-2">
            {[0, 2, 4, 6, 8, 10].map(w => <span key={w}>{w}</span>)}
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 mt-3 text-xs font-mono uppercase tracking-wider">
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(90deg, #00ffcc, #00ccff)' }} />
            <span className="text-gray-400">BASELINE (AVG: {baselineMeanWickets.toFixed(1)} WKTS)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(90deg, #00ccff, #00ffff)' }} />
            <span className="text-gray-400">COUNTERFACTUAL (AVG: {counterfactualMeanWickets.toFixed(1)} WKTS)</span>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 animate-fade-in-up" style={{ borderColor: '#003322' }}>
        <StatCard
          label="AVG RUNS"
          baseline={baselineMeanRuns.toFixed(1)}
          counterfactual={counterfactualMeanRuns.toFixed(1)}
          unit="RUNS"
        />
        <StatCard
          label="AVG WICKETS"
          baseline={baselineMeanWickets.toFixed(1)}
          counterfactual={counterfactualMeanWickets.toFixed(1)}
          unit="WKTS"
        />
        <StatCard
          label="WIN %"
          baseline={(baseline.winProb * 100).toFixed(1)}
          counterfactual={(counterfactual.winProb * 100).toFixed(1)}
          unit="%"
        />
        <StatCard
          label="BALLS USED"
          baseline={(baseline.ballsDist.reduce((sum, count, b) => sum + count * b, 0) / baseline.ballsDist.reduce((a, b) => a + b, 0)).toFixed(0)}
          counterfactual={(counterfactual.ballsDist.reduce((sum, count, b) => sum + count * b, 0) / counterfactual.ballsDist.reduce((a, b) => a + b, 0)).toFixed(0)}
          unit="BALLS"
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
  const diff = parseFloat(counterfactual) - parseFloat(baseline)
  const isPositive = diff > 0

  return (
    <div className="p-4 rounded border-3 hover-lift"
         style={{
           background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
           borderColor: '#003322'
         }}>
      <div className="text-[9px] text-gray-500 mb-1 font-mono uppercase tracking-wider">{label}</div>
      <div className="flex items-baseline justify-between">
        <div className="font-bold text-white font-mono">
          {counterfactual} <span className="text-sm font-normal text-gray-500">{unit}</span>
        </div>
        <div className={`text-xs font-bold font-mono ${isPositive ? 'text-neon-green' : diff < 0 ? 'text-neon-magenta' : 'text-gray-500'}`}>
          {diff > 0 ? '+' : ''}{diff.toFixed(1)}{unit}
        </div>
      </div>
      <div className="text-[8px] text-gray-500 mt-1 font-mono uppercase tracking-wider">
        WAS {baseline} {unit}
      </div>
    </div>
  )
}