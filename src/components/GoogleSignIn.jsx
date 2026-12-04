import { useEffect, useRef, useState } from 'react'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '426896401640-qn4hd3gnd3k8ub8jepalnkdtkfvdctov.apps.googleusercontent.com'

export default function GoogleSignIn({ onLogin, onError, invitationToken = '' }) {
  const buttonRef = useRef(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const render = () => {
      if (!active || !window.google?.accounts?.id || !buttonRef.current) return
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async response => {
          try { await onLogin(response.credential, invitationToken) }
          catch (error) { onError(error.message) }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      })
      buttonRef.current.replaceChildren()
      window.google.accounts.id.renderButton(buttonRef.current, {
        type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with',
        shape: 'pill', logo_alignment: 'left', width: Math.min(365, buttonRef.current.clientWidth || 365),
      })
      setLoading(false)
    }
    if (window.google?.accounts?.id) render()
    else {
      const existing = document.querySelector('script[data-google-identity]')
      if (existing) existing.addEventListener('load', render, { once: true })
      else {
        const script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.async = true
        script.dataset.googleIdentity = 'true'
        script.addEventListener('load', render, { once: true })
        script.addEventListener('error', () => onError('No se pudo cargar el acceso con Google. Revisa tu conexión.'), { once: true })
        document.head.appendChild(script)
      }
    }
    return () => { active = false }
  }, [onLogin, onError, invitationToken])

  return <div className="google-signin-wrap">
    <div ref={buttonRef} className="google-signin-button" aria-label="Continuar con Google" />
    {loading && <span className="google-signin-loading">Cargando acceso con Google…</span>}
  </div>
}
