const GRADIENTS = {
  stable: ['#7dd3fc', '#0284c7'],
  attention: ['#fcd34d', '#f59e0b'],
  critical: ['#fda4af', '#e11d48'],
}

const RADIUS = 44
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export default function ScoreRing({ score, tone = 'stable' }) {
  const clamped = Math.max(0, Math.min(100, score))
  const offset = CIRCUMFERENCE * (1 - clamped / 100)
  const gradientId = `score-gradient-${tone}`
  const [from, to] = GRADIENTS[tone] || GRADIENTS.stable

  return <div className={`score-ring ${tone}`}>
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={from} />
          <stop offset="100%" stopColor={to} />
        </linearGradient>
      </defs>
      <circle className="score-track" cx="50" cy="50" r={RADIUS} />
      <circle
        className="score-progress"
        cx="50"
        cy="50"
        r={RADIUS}
        stroke={`url(#${gradientId})`}
        strokeDasharray={CIRCUMFERENCE}
        strokeDashoffset={offset}
      />
    </svg>
    <div><strong>{score}</strong><small>/100</small></div>
  </div>
}
