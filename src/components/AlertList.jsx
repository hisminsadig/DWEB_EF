export default function AlertList({ alerts, limit }) {
  const visible = limit ? alerts.slice(0, limit) : alerts
  if (!visible.length) return <div className="empty-state"><span>✓</span><strong>Sin alertas activas</strong><p>Todos los indicadores se encuentran dentro de los rangos definidos.</p></div>
  return <div className="alert-list">{visible.map(alert => <article className={`alert-item ${alert.severity}`} key={alert.id}>
    <span className="alert-symbol">{alert.severity === 'high' ? '!' : alert.severity === 'medium' ? '△' : 'i'}</span>
    <div><div className="alert-heading"><strong>{alert.title}</strong>{alert.severity !== 'low' && <span className="alert-priority">{alert.severity === 'high' ? 'Crítica' : 'Requiere atención'}</span>}</div><p>{alert.detail}</p><div className="alert-meta"><span>{alert.risk}</span><small>{alert.time}</small></div>{alert.guidance && <details className="alert-guidance"><summary>Ver orientación</summary><div><p><strong>Qué hacer ahora:</strong> {alert.guidance}</p><p><strong>Cuándo escalar:</strong> {alert.escalation}</p><p className="alert-source"><strong>Referencia:</strong> {alert.source}</p></div></details>}</div>
  </article>)}</div>
}
