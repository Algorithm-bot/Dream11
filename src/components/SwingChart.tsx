import { Edit } from '../types'

interface SwingChartProps {
  swingPoints: Array<{ ball: number; baseline: number; counterfactual: number; swing: number }>
  edit: Edit
}

export function SwingChart({ swingPoints, edit }: SwingChartProps) {
  const width = typeof window !== 'undefined' ? window.innerWidth - 32 : 360
  const height = 300
  const margin = { top: 20, right: 30, bottom: 40, left: 50 }
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  const xScale = (ball: number) => margin.left + (ball / 120) * innerWidth
  const yScale = (prob: number) => margin.top + innerHeight - prob * innerHeight

  // Find max swing for markers
  const maxSwingPoint = swingPoints.reduce((max, p) =>
    Math.abs(p.swing) > Math.abs(max.swing) ? p : max
  , swingPoints[0])

  const editBallX = xScale(edit.ballIndex)

  return (
    <div className="card-elevated p-4 hover-lift animate-fade-in-up chart-container">
      <h3 className="text-subheading font-bold text-primary mb-4 flex items-center gap-2">
        <span className="badge-primary px-2 py-1">Timeline</span>
        Win Probability Swing Timeline
      </h3>

      <div className="relative" style={{ width: '100%', height: `${height}px` }}>
        <svg width={width} height={height} className="w-full h-full" role="img" aria-labelledby="swing-chart-title swing-chart-desc">
          <title id="swing-chart-title">Win Probability Swing Timeline</title>
          <desc id="swing-chart-desc">Chart showing baseline and counterfactual win probability over the course of the innings. The edit point is marked with a dashed amber line at ball {edit.ballIndex + 1}. The maximum swing of {(maxSwingPoint?.swing * 100 || 0).toFixed(1)}pp occurs at ball {maxSwingPoint?.ball || 0}.</desc>
          <defs>
            <linearGradient id="baselineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="counterfactualGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--color-success)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--color-success)" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <g stroke="var(--color-border)" strokeWidth="0.5" aria-hidden="true">
            {[0.2, 0.4, 0.6, 0.8].map(p => (
              <line
                key={p}
                x1={margin.left}
                x2={width - margin.right}
                y1={yScale(p)}
                y2={yScale(p)}
              />
            ))}
            {[30, 60, 90].map(b => (
              <line
                key={b}
                x1={xScale(b)}
                x2={xScale(b)}
                y1={margin.top}
                y2={height - margin.bottom}
              />
            ))}
          </g>

          {/* Baseline area */}
          <path
            d={[
              `M ${margin.left} ${height - margin.bottom}`,
              ...swingPoints.map((p, i) =>
                `${i === 0 ? 'L' : 'L'} ${xScale(p.ball)} ${yScale(p.baseline)}`
              ),
              `L ${width - margin.right} ${height - margin.bottom} Z`
            ].join(' ')}
            fill="url(#baselineGradient)"
            stroke="var(--color-primary)"
            strokeWidth="2"
            fillOpacity={0.3}
          />

          {/* Counterfactual area */}
          <path
            d={[
              `M ${margin.left} ${height - margin.bottom}`,
              ...swingPoints.map((p, i) =>
                `${i === 0 ? 'L' : 'L'} ${xScale(p.ball)} ${yScale(p.counterfactual)}`
              ),
              `L ${width - margin.right} ${height - margin.bottom} Z`
            ].join(' ')}
            fill="url(#counterfactualGradient)"
            stroke="var(--color-success)"
            strokeWidth="2"
            fillOpacity={0.3}
          />

          {/* Baseline line */}
          <path
            d={swingPoints.map((p, i) =>
              `${i === 0 ? 'M' : 'L'} ${xScale(p.ball)} ${yScale(p.baseline)}`
            ).join(' ')}
            stroke="var(--color-primary)"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Counterfactual line */}
          <path
            d={swingPoints.map((p, i) =>
              `${i === 0 ? 'M' : 'L'} ${xScale(p.ball)} ${yScale(p.counterfactual)}`
            ).join(' ')}
            stroke="var(--color-success)"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Edit marker line */}
          <line
            x1={editBallX}
            x2={editBallX}
            y1={margin.top}
            y2={height - margin.bottom}
            stroke="var(--color-warning)"
            strokeWidth="2"
            strokeDasharray="8,4"
          />

          {/* Edit marker label */}
          <text
            x={editBallX}
            y={margin.top - 5}
            textAnchor="middle"
            fontSize="10"
            fill="var(--color-warning)"
            fontWeight="bold"
            fontFamily="var(--font-mono)"
          >
            Edit: Ball {edit.ballIndex + 1}
          </text>

          {/* Max swing marker */}
          {maxSwingPoint && (
            <g>
              <circle
                cx={xScale(maxSwingPoint.ball)}
                cy={yScale(maxSwingPoint.counterfactual)}
                r={10}
                fill="none"
                stroke="var(--color-error)"
                strokeWidth="3"
                className="animate-pulse"
              />
              <text
                x={xScale(maxSwingPoint.ball)}
                y={yScale(maxSwingPoint.counterfactual) - 18}
                textAnchor="middle"
                fontSize="9"
                fill="var(--color-error)"
                fontWeight="bold"
                fontFamily="var(--font-mono)"
              >
                Max Swing: {(maxSwingPoint.swing * 100).toFixed(1)}pp
              </text>
            </g>
          )}

          {/* Axis labels */}
          <text
            x={width / 2}
            y={height - 5}
            textAnchor="middle"
            fontSize="9"
            fill="var(--color-muted)"
            fontFamily="var(--font-mono)"
          >
            Legal Balls
          </text>
          <text
            x={15}
            y={height / 2}
            textAnchor="middle"
            fontSize="9"
            fill="var(--color-muted)"
            fontFamily="var(--font-mono)"
            transform={`rotate(-90, 15, ${height / 2})`}
          >
            Win Probability
          </text>
        </svg>

        {/* X-axis labels */}
        <div className="flex justify-between px-2 text-caption text-muted font-mono mt-2">
          <span>Start</span>
          <span>6 Overs</span>
          <span>10 Overs</span>
          <span>15 Overs</span>
          <span>End</span>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-4 text-sm flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'var(--gradient-primary)' }} />
            <span className="text-muted">Baseline</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'var(--gradient-success)' }} />
            <span className="text-muted">Counterfactual</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-0 border-t-2 border-dashed" style={{ borderColor: 'var(--color-warning)' }} />
            <span className="text-muted">Edit Point</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full border-2" style={{ borderColor: 'var(--color-error)', background: 'transparent' }} />
            <span className="text-muted">Max Swing</span>
          </div>
        </div>
      </div>

      {/* Key Moments */}
      <div className="mt-6 animate-fade-in-up">
        <h4 className="font-semibold text-primary text-sm mb-3">Key Moments</h4>
        <div className="space-y-2">
          <MomentRow
            ball={edit.ballIndex + 1}
            label="Your Edit"
            description={getEditDescription(edit)}
            color="warning"
          />
          <MomentRow
            ball={maxSwingPoint?.ball || 0}
            label="Max Swing"
            description={`Swing of ${(maxSwingPoint?.swing * 100 || 0).toFixed(1)}pp at ball ${maxSwingPoint?.ball || 0}`}
            color="error"
          />
        </div>
      </div>
    </div>
  )
}

function getEditDescription(edit: Edit): string {
  switch (edit.type) {
    case 'change_ball':
      return `Changed outcome to ${edit.newOutcome?.toUpperCase()}`
    case 'reprieve':
      return 'Turned wicket into dot ball'
    case 'add_wicket':
      return 'Added wicket'
    case 'swap_player':
      return 'Swapped batter'
    default:
      return 'Unknown edit'
  }
}

interface MomentRowProps {
  ball: number
  label: string
  description: string
  color: 'warning' | 'error' | 'success' | 'info'
}

function MomentRow({ ball, label, description, color }: MomentRowProps) {
  const colors = {
    warning: { bg: 'var(--color-warning-light)', text: 'var(--color-warning)', border: 'var(--color-warning)' },
    error: { bg: 'var(--color-error-light)', text: 'var(--color-error)', border: 'var(--color-error)' },
    success: { bg: 'var(--color-success-light)', text: 'var(--color-success)', border: 'var(--color-success)' },
    info: { bg: 'var(--color-info-light)', text: 'var(--color-info)', border: 'var(--color-info)' },
  }

  const c = colors[color]

  return (
    <div className="card p-3 hover-lift animate-fade-in-up border-l-4" style={{ background: c.bg, borderColor: c.border }}>
      <div className="w-20 flex-shrink-0">
        <span className="text-caption font-semibold text-muted">Ball {ball}</span>
        <span className="font-semibold text-primary text-sm">{label}</span>
      </div>
      <div className="flex-1 text-sm font-mono" style={{ color: c.text }}>{description}</div>
    </div>
  )
}