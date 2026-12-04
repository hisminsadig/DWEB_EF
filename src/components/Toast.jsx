import { useEffect } from 'react'

export default function Toast({ message, onClose }) {
  useEffect(() => {
    if (!message || !onClose) return
    const timer = setTimeout(onClose, 6000)
    return () => clearTimeout(timer)
  }, [message, onClose])
  if (!message) return null
  const text = typeof message === 'string' ? message : message.text
  const connectionError = /servidor Flask|puerto 5000|conectar/i.test(text)
  const error = connectionError || /no se pudo|no tienes|obligatori|ya existe|error/i.test(text)
  const title = connectionError ? 'Servidor no disponible' : error ? 'No se completó la operación' : 'Operación completada'
  return <div className={`toast ${error?'error':'success'}`} role="status" aria-live="polite">
    <span>{error?'!':'✓'}</span><div><strong>{title}</strong><p>{text}</p></div><button type="button" onClick={onClose} aria-label="Cerrar notificación">×</button>
  </div>
}
