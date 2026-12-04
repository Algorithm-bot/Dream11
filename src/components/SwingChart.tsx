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
    <div className="card p-4 hover-lift animate-fade-in-up" style={{ borderColor: '#003322' }}>
      <h3 className="arcade-title text-xs mb-4 flex items-center gap-2">
        <span className="badge badge-cyan px-2 py-1">TIMELINE</span>
        WIN PROBABILITY SWING TIMELINE
      </h3>

      <div className="relative" style={{ width: '100%', height: `${height}px` }}>
        <svg width={width} height={height} className="w-full h-full" role="img" aria-labelledby="swing-chart-title swing-chart-desc">
          <title id="swing-chart-title">Win Probability Swing Timeline</title>
          <desc id="swing-chart-desc">Chart showing baseline and counterfactual win probability over the course of the innings. The edit point is marked with a dashed amber line at ball {edit.ballIndex + 1}. The maximum swing of {(maxSwingPoint?.swing * 100 || 0).toFixed(1)}pp occurs at ball {maxSwingPoint?.ball || 0}.</desc>
          <defs>
            <linearGradient id="baselineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00ccff" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#00ccff" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="counterfactualGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#00ff66" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#00ff66" stopOpacity="0.05" />
            </linearGradient>
            <pattern id="scanlines" patternUnits="userSpaceOnUse" width="4" height="4">
              <line x1="0" y1="0" x2="4" y2="0" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
            </pattern>
          </defs>

          {/* Scanlines overlay */}
          <rect x="0" y="0" width={width} height={height} fill="url(#scanlines)" pointerEvents="none" />

          {/* Grid lines */}
          <g stroke="#003322" strokeWidth="0.5" aria-hidden="true">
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
            stroke="#00ccff"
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
            stroke="#00ff66"
            strokeWidth="2"
            fillOpacity={0.3}
          />

          {/* Baseline line */}
          <path
            d={swingPoints.map((p, i) =>
              `${i === 0 ? 'M' : 'L'} ${xScale(p.ball)} ${yScale(p.baseline)}`
            ).join(' ')}
            stroke="#00ccff"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#glow)"
          />

          {/* Counterfactual line */}
          <path
            d={swingPoints.map((p, i) =>
              `${i === 0 ? 'M' : 'L'} ${xScale(p.ball)} ${yScale(p.counterfactual)}`
            ).join(' ')}
            stroke="#00ff66"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#glow)"
          />

          {/* Edit marker line */}
          <line
            x1={editBallX}
            x2={editBallX}
            y1={margin.top}
            y2={height - margin.bottom}
            stroke="#ffcc00"
            strokeWidth="2"
            strokeDasharray="8,4"
          />

          {/* Edit marker label */}
          <text
            x={editBallX}
            y={margin.top - 5}
            textAnchor="middle"
            fontSize="10"
            fill="#ffcc00"
            fontWeight="bold"
            fontFamily='"Press Start 2P", cursive'
          >
            EDIT: BALL {edit.ballIndex + 1}
          </text>

          {/* Max swing marker */}
          {maxSwingPoint && (
            <g>
              <circle
                cx={xScale(maxSwingPoint.ball)}
                cy={yScale(maxSwingPoint.counterfactual)}
                r={10}
                fill="none"
                stroke="#ff0066"
                strokeWidth="3"
                className="swing-marker animate-pixel-pulse"
              />
              <text
                x={xScale(maxSwingPoint.ball)}
                y={yScale(maxSwingPoint.counterfactual) - 18}
                textAnchor="middle"
                fontSize="9"
                fill="#ff0066"
                fontWeight="bold"
                fontFamily='"Press Start 2P", cursive'
              >
                MAX SWING: {(maxSwingPoint.swing * 100).toFixed(1)}PP
              </text>
            </g>
          )}

          {/* Axis labels */}
          <text
            x={width / 2}
            y={height - 5}
            textAnchor="middle"
            fontSize="9"
            fill="#666666"
            fontFamily='"VT323", monospace'
          >
            LEGAL BALLS
          </text>
          <text
            x={15}
            y={height / 2}
            textAnchor="middle"
            fontSize="9"
            fill="#666666"
            fontFamily='"VT323", monospace'
            transform={`rotate(-90, 15, ${height / 2})`}
          >
            WIN PROBABILITY
          </text>
        </svg>

        {/* X-axis labels */}
        <div className="flex justify-between px-2 text-[9px] text-gray-500 font-mono mt-2 uppercase tracking-wider">
          <span>START</span>
          <span>6 OVERS</span>
          <span>10 OVERS</span>
          <span>15 OVERS</span>
          <span>END</span>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-4 text-sm flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(135deg, #00ccff, #0088ff)' }} />
            <span className="text-gray-400 font-mono uppercase tracking-wider">BASELINE</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-4 rounded" style={{ background: 'linear-gradient(135deg, #00ff66, #00cc44)' }} />
            <span className="text-gray-400 font-mono uppercase tracking-wider">COUNTERFACTUAL</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-0 border-t-2 border-dashed" style={{ borderColor: '#ffcc00' }} />
            <span className="text-gray-400 font-mono uppercase tracking-wider">EDIT POINT</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded border-2" style={{ borderColor: '#ff0066', background: 'transparent' }} />
            <span className="text-gray-400 font-mono uppercase tracking-wider">MAX SWING</span>
          </div>
        </div>
      </div>

      {/* Key Moments */}
      <div className="mt-6 animate-fade-in-up">
        <h4 className="font-bold text-white text-xs mb-3 uppercase tracking-wider">KEY MOMENTS</h4>
        <div className="space-y-2">
          <MomentRow
            ball={edit.ballIndex + 1}
            label="YOUR EDIT"
            description={getEditDescription(edit)}
            color="amber"
          />
          <MomentRow
            ball={maxSwingPoint?.ball || 0}
            label="MAX SWING"
            description={`SWING OF ${(maxSwingPoint?.swing * 100 || 0).toFixed(1)}PP AT BALL ${maxSwingPoint?.ball || 0}`}
            color="red"
          />
        </div>
      </div>
    </div>
  )
}

function getEditDescription(edit: Edit): string {
  switch (edit.type) {
    case 'change_ball':
      return `CHANGED OUTCOME TO ${edit.newOutcome?.toUpperCase()}`
    case 'reprieve':
      return 'TURNED WICKET INTO DOT BALL'
    case 'add_wicket':
      return 'ADDED WICKET'
    case 'swap_player':
      return 'SWAPPED BATTER'
    default:
      return 'UNKNOWN EDIT'
  }
}

interface MomentRowProps {
  ball: number
  label: string
  description: string
  color: 'amber' | 'red' | 'green' | 'blue'
}

function MomentRow({ ball, label, description, color }: MomentRowProps) {
  const colors = {
    amber: { bg: 'rgba(255,204,0,0.1)', text: '#ffcc00', border: 'rgba(255,204,0,0.3)' },
    red: { bg: 'rgba(255,0,102,0.1)', text: '#ff0066', border: 'rgba(255,0,102,0.3)' },
    green: { bg: 'rgba(0,255,102,0.1)', text: '#00ff66', border: 'rgba(0,255,102,0.3)' },
    blue: { bg: 'rgba(0,204,255,0.1)', text: '#00ccff', border: 'rgba(0,204,255,0.3)' },
  }

  const c = colors[color]

  return (
    <div className="flex items-center gap-3 p-3 rounded border-3 hover-lift animate-fade-in-up"
         style={{ background: c.bg, borderColor: c.border }}>
      <div className="w-20 flex-shrink-0">
        <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">BALL {ball}</span>
        <span className="font-bold text-white text-sm uppercase tracking-wider">{label}</span>
      </div>
      <div className="flex-1 text-sm font-mono" style={{ color: c.text }}>{description}</div>
    </div>
  )
}