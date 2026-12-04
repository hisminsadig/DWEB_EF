import MetricIcon from './MetricIcon'

export default function MetricCard({ definition, value, previous }) {
  const change = value - previous
  const [min, max] = definition.range
  const inRange = value >= min && value <= max
  return <article className="metric-card" style={{ '--metric': definition.color }}>
    <div className="metric-top"><span className="metric-icon"><MetricIcon name={definition.icon}/></span><span className={inRange ? 'status-pill stable' : 'status-pill attention'}>{inRange ? 'Normal' : 'Revisar'}</span></div>
    <p>{definition.label}</p>
    <div className="metric-value"><strong>{value}</strong><span>{definition.unit}</span></div>
    <div className="metric-footer"><span>Rango {min}–{max}</span><b className={change > 0 ? 'up' : change < 0 ? 'down' : ''}>{change === 0 ? '—' : Math.abs(change).toFixed(1)}</b></div>
  </article>
}
