import { useEffect, useRef, useState } from 'react'
import NetworkBackground from './NetworkBackground'
import CustomCursor from './CustomCursor'
import GoogleSignIn from './GoogleSignIn'

export default function LoginScreen({ onLogin, onGoogleLogin, theme, onToggleTheme, projectName, language = 'es' }) {
  const en = language === 'en'
  const invitationToken = new URLSearchParams(window.location.search).get('invite') || ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const errorButtonRef = useRef(null)
  const limitReached = error.toLowerCase().includes('límite de usuarios') || error.toLowerCase().includes('user limit')

  useEffect(() => {
    if (!error) return undefined
    errorButtonRef.current?.focus()
    return undefined
  }, [error])

  async function submit(event) {
    event.preventDefault(); setError(''); setLoading(true)
    try { await onLogin(email, password) } catch (reason) { setError(reason.message) } finally { setLoading(false) }
  }

  return <main className="simple-login-page">
    <NetworkBackground />
    <CustomCursor />
    {error && <div className="login-error-backdrop">
      <section className={`login-error-modal${limitReached ? ' capacity-notice-modal' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="login-error-title" aria-describedby="login-error-message">
        <span className="login-error-icon" aria-hidden="true">{limitReached ? 'i' : '!'}</span>
        <div className="login-error-copy"><small>{limitReached ? (en?'PROTOTYPE CAPACITY':'CAPACIDAD DEL PROTOTIPO') : (en?'SIGN IN UNAVAILABLE':'ACCESO NO DISPONIBLE')}</small><h2 id="login-error-title">{limitReached ? (en?'User limit reached':'Cupos completos') : (en?'Unable to sign in':'No fue posible ingresar')}</h2><p id="login-error-message">{error}</p></div>
        <button ref={errorButtonRef} type="button" className="login-error-action" onClick={() => setError('')}>{en?'OK':'Aceptar'}</button>
      </section>
    </div>}
    <button className="simple-theme" onClick={onToggleTheme} aria-label={en?'Change theme':'Cambiar tema'}>{theme === 'dark' ? '☀' : '☾'}</button>
    <section className="simple-login-card">
      <div className="secure-label"><span>◇</span> {en?'SECURE ACCESS':'ACCESO SEGURO'}</div>
      <h1>WallkiHealth</h1>
      {invitationToken && <div className="invitation-detected"><span>✓</span><div><strong>{en?'Invitation detected':'Invitación detectada'}</strong><small>{en?'Continue with the email address that received the link.':'Continúa con el correo al que fue enviado el enlace.'}</small></div></div>}
      <GoogleSignIn onLogin={onGoogleLogin} onError={setError} invitationToken={invitationToken}/>
      <div className="login-divider"><span>{en?'or sign in with your account':'o ingresa con tu cuenta local'}</span></div>
      <form onSubmit={submit}>
        <label>{en?'Username or email':'Usuario o correo institucional'}<div className="simple-input"><span>＠</span><input type="text" value={email} onChange={event=>setEmail(event.target.value)} placeholder="info@gmail.com" required autoFocus autoComplete="username"/></div></label>
        <label>{en?'Password':'Contraseña'}<div className="simple-input"><span>▣</span><input type={visible?'text':'password'} value={password} onChange={event=>setPassword(event.target.value)} placeholder={en?'Your password':'Tu contraseña'} required autoComplete="current-password"/><button type="button" onClick={()=>setVisible(value=>!value)} aria-label={visible?(en?'Hide password':'Ocultar contraseña'):(en?'Show password':'Mostrar contraseña')}>{visible
          ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7M9.9 4.2A10.8 10.8 0 0 1 12 4c5.5 0 9 5.5 9 5.5a15.7 15.7 0 0 1-2.1 2.7M6.6 6.6A16.8 16.8 0 0 0 3 9.5S6.5 15 12 15c1 0 2-.2 2.9-.5"/></svg>
          : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s3.5-5.5 9-5.5 9 5.5 9 5.5-3.5 5.5-9 5.5S3 12 3 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>
        }</button></div></label>
        <div className="simple-options"><button type="button">{en?'Forgot your password?':'¿Olvidaste tu contraseña?'}</button></div>
        <button className="simple-submit" disabled={loading}>{loading?(en?'SIGNING IN…':'VALIDANDO ACCESO…'):(en?'SIGN IN':'INGRESAR')}</button>
      </form>
      <footer>{projectName}</footer>
    </section>
  </main>
}
