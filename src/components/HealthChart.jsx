export default function HealthChart({ records, metric = 'heartRate', color = '#58b9ff', unit = 'bpm', range }) {
  const recent = records.slice(-7).filter(item => Number.isFinite(Number(item[metric])))
  if (!recent.length) return <div className="empty-state"><span>—</span><strong>Sin datos para graficar</strong><p>Registra una medición para consultar la tendencia.</p></div>
  const values = recent.map(item => Number(item[metric]))
  const padding = Math.max(1, (Math.max(...values) - Math.min(...values)) * .2)
  const domainValues = range ? [...values, ...range] : values
  const min = Math.min(...domainValues) - padding
  const max = Math.max(...domainValues) + padding
  const points = values.map((value, index) => ({
    x: 22 + index * (356 / Math.max(1, values.length - 1)),
    y: 142 - ((value - min) / Math.max(1, max - min)) * 105,
    value,
  }))
  const path = points.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ')
  const area = `${path} L${points.at(-1)?.x || 378},155 L22,155 Z`
  const delta = values.at(-1) - values[0]
  const tolerance = Math.max(0.2, Math.abs(values[0]) * .03)
  const trend = Math.abs(delta) <= tolerance ? { label: 'Tendencia estable', tone: 'stable' } : delta > 0 ? { label: `Aumento de ${Math.abs(delta).toFixed(1)} ${unit}`, tone: 'attention' } : { label: `Descenso de ${Math.abs(delta).toFixed(1)} ${unit}`, tone: 'attention' }
  const labels = recent.map(item => new Date(`${item.date}T12:00:00`).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }))
  const yFor = value => 142 - ((value - min) / Math.max(1, max - min)) * 105
  return <div className="chart-wrap">
    <div className="chart-summary"><div><small>Última medición</small><strong>{values.at(-1)} <span>{unit}</span></strong></div><span className={`trend-${trend.tone}`}>● {trend.label}</span></div>
    <svg viewBox="0 0 400 180" role="img" aria-label={`Tendencia de ${metric} de los últimos siete registros`}>
      <defs><linearGradient id={`area-${metric}`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={color} stopOpacity=".3"/><stop offset="1" stopColor={color} stopOpacity="0"/></linearGradient><filter id={`glow-${metric}`} x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="2.2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      {[40, 75, 110, 145].map(y => <line key={y} x1="20" x2="385" y1={y} y2={y} className="chart-grid" />)}
      {range?.map(value => <line key={value} x1="20" x2="385" y1={yFor(value)} y2={yFor(value)} className="chart-reference" />)}
      <path className="chart-area" d={area} fill={`url(#area-${metric})`} /><path className="chart-line" d={path} pathLength="1" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" filter={`url(#glow-${metric})`} />
      {points.map((point, index) => <g key={`${labels[index]}-${index}`}><circle cx={point.x} cy={point.y} r="4" fill="#081625" stroke={color} strokeWidth="2"/><text x={point.x} y="173" textAnchor="middle">{labels[index]}</text><title>{`${labels[index]}: ${point.value} ${unit}`}</title></g>)}
    </svg>
    {range && <div className="chart-range-note">Rango orientativo: {range[0]}–{range[1]} {unit}</div>}
  </div>
}
