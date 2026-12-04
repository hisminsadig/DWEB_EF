import { useState } from 'react'
import { changeOwnPassword } from '../auth/authService'

export default function PasswordChangeScreen({ user, onComplete, onLogout }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) return setError('Usa al menos 8 caracteres, una mayúscula, una minúscula y un número.')
    if (password !== confirmation) return setError('Las contraseñas no coinciden.')
    setLoading(true)
    try { onComplete(await changeOwnPassword(password)) }
    catch (reason) { setError(reason.message) }
    finally { setLoading(false) }
  }

  return <main className="password-change-page">
    <form className="password-change-card" onSubmit={submit}>
      <p className="eyebrow"><span aria-hidden="true">◇</span> ACCESO SEGURO</p>
      <h1>Crea una contraseña segura</h1>
      <p>Hola, {user.name}. La clave temporal debe reemplazarse antes de continuar. Usa al menos 8 caracteres, una mayúscula, una minúscula y un número.</p>
      {error && <div className="password-change-error">{error}</div>}
      <label>Nueva contraseña<input type="password" minLength="8" value={password} onChange={event=>setPassword(event.target.value)} required autoFocus/></label>
      <label>Confirmar contraseña<input type="password" minLength="8" value={confirmation} onChange={event=>setConfirmation(event.target.value)} required/></label>
      <button className="primary-btn" disabled={loading}>{loading?'ACTUALIZANDO…':'GUARDAR Y CONTINUAR'}</button>
      <button type="button" className="password-change-logout" onClick={onLogout}>Cerrar sesión</button>
    </form>
  </main>
}
