export default function GuidanceModal({ item, onClose, onOpen }) {
  if (!item) return null
  const count = item.findings?.length || 0
  return <aside className={`guidance-notice ${item.severity}`} role="status" aria-live="assertive">
    <span className="guidance-notice-icon">{item.severity === 'high' ? '!' : '✦'}</span>
    <div><small>ORIENTACIÓN DISPONIBLE</small><strong>{item.title}</strong><p>WallkiHealth encontró {count} {count === 1 ? 'recomendación' : 'recomendaciones'} para este registro.</p>
      <div><button type="button" className="primary-btn" onClick={onOpen}>Consultar orientación</button><button type="button" className="secondary-btn" onClick={onClose}>Ahora no</button></div>
    </div>
  </aside>
}
