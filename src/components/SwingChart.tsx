import { Edit } from '../types'

interface SwingChartProps {
  swingPoints: Array<{ ball: number; baseline: number; counterfactual: number; swing: number }>
  edit: Edit & { ballIndex?: number; description?: string }
}

export function SwingChart({ swingPoints, edit }: SwingChartProps) {
  const width = 640
  const height = 270
  const margin = { top: 28, right: 28, bottom: 32, left: 46 }
  const innerWidth = width - margin.left - margin.right
  const innerHeight = height - margin.top - margin.bottom

  const safePoints =
    swingPoints.length > 0
      ? swingPoints
      : [{ ball: 0, baseline: 0.5, counterfactual: 0.5, swing: 0 }]

  const maxBall = Math.max(120, ...safePoints.map(p => p.ball))
  const xScale = (ball: number) => margin.left + (Math.min(maxBall, Math.max(0, ball)) / maxBall) * innerWidth
  const yScale = (prob: number) => margin.top + innerHeight - Math.min(1, Math.max(0, prob)) * innerHeight

  // Find max swing point
  const maxSwingPoint = safePoints.reduce(
    (max, p) => (Math.abs(p.swing) > Math.abs(max.swing) ? p : max),
    safePoints[0]
  )

  // Resolve ball number whether edit uses ballIndex (0-based) or over/ball
  const editAny = edit as any
  const resolvedBallNumber =
    typeof editAny.ballIndex === 'number' && editAny.ballIndex >= 0
      ? editAny.ballIndex + 1
      : typeof editAny.over === 'number' && typeof editAny.ball === 'number'
        ? (editAny.over - 1) * 6 + editAny.ball
        : 1

  const editBallX = xScale(resolvedBallNumber)
  // Clamp label X so it never clips on the left or right edge
  const clampedEditLabelX = Math.min(width - margin.right - 36, Math.max(margin.left + 36, editBallX))

  return (
    <div className="card-elevated p-5 hover-lift animate-fade-in-up overflow-hidden">
      <h3 className="text-subheading font-bold text-primary mb-4 flex items-center gap-3">
        <span className="badge badge-primary px-3 py-1">Timeline</span>
        Win Probability Swing Timeline
      </h3>

      {/* Chart SVG Container */}
      <div className="w-full rounded-[2px] border border-[var(--color-border)] bg-[var(--color-bg-card)] p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block"
          role="img"
          aria-labelledby="swing-chart-title swing-chart-desc"
        >
          <title id="swing-chart-title">Win Probability Swing Timeline</title>
          <desc id="swing-chart-desc">
            Chart showing baseline and counterfactual win probability over the course of the innings.
            The edit point is marked at ball {resolvedBallNumber}.
          </desc>

          <defs>
            <linearGradient id="baselineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="counterfactualGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--color-success)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--color-success)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal & Vertical Grid Lines + Y-Axis Percentage Labels */}
          <g stroke="var(--color-border)" strokeWidth="1" aria-hidden="true">
            {[0, 0.25, 0.5, 0.75, 1].map(p => (
              <g key={p}>
                <line
                  x1={margin.left}
                  x2={width - margin.right}
                  y1={yScale(p)}
                  y2={yScale(p)}
                />
                <text
                  x={margin.left - 8}
                  y={yScale(p) + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--color-text-muted)"
                  fontFamily="var(--font-mono)"
                  stroke="none"
                >
                  {Math.round(p * 100)}%
                </text>
              </g>
            ))}
            {[36, 60, 90].map(b => (
              <line
                key={b}
                x1={xScale(b)}
                x2={xScale(b)}
                y1={margin.top}
                y2={height - margin.bottom}
              />
            ))}
          </g>

          {/* Baseline Area */}
          {safePoints.length > 1 && (
            <path
              d={[
                `M ${xScale(safePoints[0].ball)} ${height - margin.bottom}`,
                ...safePoints.map(p => `L ${xScale(p.ball)} ${yScale(p.baseline)}`),
                `L ${xScale(safePoints[safePoints.length - 1].ball)} ${height - margin.bottom} Z`,
              ].join(' ')}
              fill="url(#baselineGradient)"
            />
          )}

          {/* Counterfactual Area */}
          {safePoints.length > 1 && (
            <path
              d={[
                `M ${xScale(safePoints[0].ball)} ${height - margin.bottom}`,
                ...safePoints.map(p => `L ${xScale(p.ball)} ${yScale(p.counterfactual)}`),
                `L ${xScale(safePoints[safePoints.length - 1].ball)} ${height - margin.bottom} Z`,
              ].join(' ')}
              fill="url(#counterfactualGradient)"
            />
          )}

          {/* Baseline Line */}
          <path
            d={safePoints
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.ball)} ${yScale(p.baseline)}`)
              .join(' ')}
            stroke="var(--color-primary)"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Counterfactual Line */}
          <path
            d={safePoints
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.ball)} ${yScale(p.counterfactual)}`)
              .join(' ')}
            stroke="var(--color-success)"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Edit Marker Line & Label */}
          <line
            x1={editBallX}
            x2={editBallX}
            y1={margin.top}
            y2={height - margin.bottom}
            stroke="var(--color-warning)"
            strokeWidth="2"
            strokeDasharray="6,4"
          />
          <text
            x={clampedEditLabelX}
            y={margin.top - 8}
            textAnchor="middle"
            fontSize="11"
            fill="var(--color-warning)"
            fontWeight="bold"
            fontFamily="var(--font-mono)"
          >
            Edit: Ball {resolvedBallNumber}
          </text>

          {/* Max Swing Marker */}
          {maxSwingPoint && (
            <g>
              <circle
                cx={xScale(maxSwingPoint.ball)}
                cy={yScale(maxSwingPoint.counterfactual)}
                r={7}
                fill="var(--color-bg-card)"
                stroke="var(--color-error)"
                strokeWidth="2.5"
              />
              <text
                x={Math.min(width - margin.right - 45, Math.max(margin.left + 45, xScale(maxSwingPoint.ball)))}
                y={Math.max(margin.top + 12, yScale(maxSwingPoint.counterfactual) - 12)}
                textAnchor="middle"
                fontSize="10"
                fill="var(--color-error)"
                fontWeight="bold"
                fontFamily="var(--font-mono)"
              >
                Max Swing: {(maxSwingPoint.swing * 100).toFixed(1)}pp
              </text>
            </g>
          )}

          {/* X-Axis Title */}
          <text
            x={margin.left + innerWidth / 2}
            y={height - 6}
            textAnchor="middle"
            fontSize="10"
            fill="var(--color-text-muted)"
            fontFamily="var(--font-mono)"
          >
            Legal Balls
          </text>
        </svg>

        {/* X-Axis Over Markers */}
        <div className="flex justify-between pl-10 pr-4 text-caption text-muted font-mono mt-1">
          <span>Start</span>
          <span>6 Overs</span>
          <span>10 Overs</span>
          <span>15 Overs</span>
          <span>End</span>
        </div>
      </div>

      {/* Legend (placed outside fixed height so it never overlaps Key Moments) */}
      <div className="flex items-center justify-center gap-6 mt-4 text-xs font-mono flex-wrap">
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-3 rounded-[2px] inline-block"
            style={{ backgroundColor: 'var(--color-primary)' }}
          />
          <span className="text-muted">Baseline</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-3 rounded-[2px] inline-block"
            style={{ backgroundColor: 'var(--color-success)' }}
          />
          <span className="text-muted">Counterfactual</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-0 border-t-2 border-dashed inline-block"
            style={{ borderColor: 'var(--color-warning)' }}
          />
          <span className="text-muted">Edit Point</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full border-2 inline-block"
            style={{ borderColor: 'var(--color-error)' }}
          />
          <span className="text-muted">Max Swing</span>
        </div>
      </div>

      {/* Key Moments */}
      <div className="mt-6 pt-5 border-t border-[var(--color-border)] animate-fade-in-up">
        <h4 className="font-semibold text-primary text-sm mb-3">Key Moments</h4>
        <div className="space-y-3">
          <MomentRow
            ball={resolvedBallNumber}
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

function getEditDescription(edit: Edit & { description?: string }): string {
  const editAny = edit as any
  if (editAny.description) return editAny.description

  switch (edit.type) {
    case 'change_ball':
      return editAny.newOutcome
        ? `Changed outcome to ${String(editAny.newOutcome).toUpperCase()}`
        : 'Modified ball outcome'
    case 'reprieve':
      return `Reprieve (${editAny.runsInstead ?? 0} runs instead of wicket)`
    case 'add_wicket':
      return 'Added wicket'
    case 'swap_player':
      return 'Swapped player'
    default:
      return 'Modified match scenario'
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
    <div
      className="card p-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 hover-lift animate-fade-in-up border-l-4"
      style={{ background: c.bg, borderColor: c.border }}
    >
      <div className="sm:w-28 flex-shrink-0 flex sm:flex-col items-center sm:items-start gap-2 sm:gap-0.5">
        <span className="text-caption font-mono font-semibold text-muted uppercase">
          Ball {ball}
        </span>
        <span className="font-bold text-primary text-sm">
          {label}
        </span>
      </div>
      <div className="flex-1 text-sm font-mono" style={{ color: c.text }}>
        {description}
      </div>
    </div>
  )
}