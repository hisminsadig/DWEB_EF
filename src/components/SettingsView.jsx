import { useState } from 'react'

export default function SettingsView({ institution, onSave, language = 'es', onLanguageChange }) {
  const [form, setForm] = useState(institution)
  const [message, setMessage] = useState('')
  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value, ...(event.target.name === 'geminiApiKey' ? { clearGeminiApiKey:false } : {}) }))
  const selectLogo = event => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setForm(current => ({ ...current, logo: reader.result }))
    reader.readAsDataURL(file)
  }
  const submit = async event => {
    event.preventDefault()
    try {
      const saved = await onSave(form)
      setForm(saved)
      setMessage('Configuración guardada correctamente.')
    } catch (error) {
      setMessage(error.message)
    }
  }
  const removeLogo = () => setForm(current => ({ ...current, logo: '/uprit.png' }))

  return <div className="settings-page">
    <header className="page-header"><div><h1>{language === 'en' ? 'Settings' : 'Configuración'}</h1><p>{language === 'en' ? 'Manage the institutional identity displayed in the system.' : 'Administra la identidad institucional mostrada en el sistema.'}</p></div></header>
    {message && <div className="care-message">✓ {language === 'en' && message === 'Configuración guardada correctamente.' ? 'Settings saved successfully.' : message}<button onClick={() => setMessage('')}>×</button></div>}
    <form className="settings-form" onSubmit={submit}>
      <section className="form-section settings-registration">
        <div className="form-section-title"><span>01</span><div><h2>{language === 'en' ? 'Language' : 'Idioma'}</h2><p>{language === 'en' ? 'Choose the language used across the application.' : 'Elige el idioma que se usará en la aplicación.'}</p></div></div>
        <div className="field-grid"><label>{language === 'en' ? 'Application language' : 'Idioma de la aplicación'}<select value={language} onChange={event => onLanguageChange?.(event.target.value)}><option value="es">Español</option><option value="en">English</option></select></label></div>
      </section>
      <section className="form-section settings-identity">
        <div className="form-section-title"><span>02</span><div><h2>{language === 'en' ? 'Institutional identity' : 'Identidad institucional'}</h2><p>{language === 'en' ? 'Customize the name and image shown on the platform.' : 'Personaliza el nombre y la imagen que aparecen en la plataforma.'}</p></div></div>
        <div className="settings-layout">
          <div className="settings-logo-preview"><img src={form.logo} alt={language === 'en' ? 'Logo preview' : 'Vista previa del logo'}/><span>{language === 'en' ? 'Preview' : 'Vista previa'}</span></div>
          <div className="field-grid">
            <label>{language === 'en' ? 'Project name' : 'Nombre del proyecto'}<input name="project" value={form.project} onChange={update} required/></label>
            <label>{language === 'en' ? 'University name' : 'Nombre de la universidad'}<input name="university" value={form.university} onChange={update} required/></label>
            <label className="full-field">{language === 'en' ? 'Institutional logo' : 'Logo institucional'}<input className="settings-file" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={selectLogo}/><small>{language === 'en' ? 'Allowed formats: PNG, JPG, WEBP or SVG. Selecting a new file replaces the current logo.' : 'Formatos permitidos: PNG, JPG, WEBP o SVG. Al seleccionar uno nuevo se reemplaza el anterior.'}</small></label>
            <div className="settings-logo-actions full-field"><button type="button" className="secondary-btn settings-remove-logo" onClick={removeLogo} disabled={form.logo === '/uprit.png'}>{language === 'en' ? 'Remove custom logo' : 'Eliminar logo personalizado'}</button><span>{language === 'en' ? 'Restore the original UPRIT logo.' : 'Restaura el logo UPRIT original.'}</span></div>
          </div>
        </div>
      </section>
      <section className="form-section settings-registration">
        <div className="form-section-title"><span>03</span><div><h2>{language === 'en' ? 'Google self-registration' : 'Autorregistro con Google'}</h2><p>{language === 'en' ? 'Manage available prototype registrations and the contact shown when the limit is reached.' : 'Controla los cupos disponibles durante el prototipo y el contacto mostrado cuando se alcance el límite.'}</p></div></div>
        <div className="field-grid">
          <label>{language === 'en' ? 'Google user limit' : 'Límite de usuarios Google'}<input type="number" name="googleRegistrationLimit" min="0" max="100" value={form.googleRegistrationLimit ?? 3} onChange={update} required/><small>{language === 'en' ? 'Does not include the administrator or local accounts.' : 'No incluye al administrador ni a las cuentas locales.'}</small></label>
          <label>{language === 'en' ? 'Contact email' : 'Correo de contacto'}<input type="email" name="registrationContactEmail" value={form.registrationContactEmail || ''} onChange={update} required placeholder="contacto@dominio.com"/><small>{language === 'en' ? 'Shown when no registration slots remain.' : 'Se mostrará cuando ya no queden cupos disponibles.'}</small></label>
        </div>
      </section>
      <section className="form-section settings-registration">
        <div className="form-section-title"><span>04</span><div><h2>{language === 'en' ? 'AI assistant' : 'Asistente de IA'}</h2><p>{language === 'en' ? 'Configure Gemini for personalized preventive guidance. The key stays on the server and is never shown in full.' : 'Configura Gemini para redactar orientación preventiva personalizada. La clave permanece en el servidor y nunca se muestra completa.'}</p></div></div>
        <div className="field-grid">
          <label>Clave API de Gemini<input type="password" name="geminiApiKey" value={form.geminiApiKey || ''} onChange={update} autoComplete="new-password" placeholder={form.geminiConfigured ? `Configurada (${form.geminiKeyHint})` : 'Pega aquí tu API key'}/><small>{form.geminiConfigured ? 'Gemini está habilitado. Deja el campo vacío para conservar la clave actual.' : 'Sin clave, el chat utilizará las recomendaciones locales verificadas.'}</small></label>
          <div className="settings-logo-actions"><button type="button" className="secondary-btn settings-remove-logo" disabled={!form.geminiConfigured} onClick={()=>setForm(current=>({...current,geminiApiKey:'',geminiConfigured:false,geminiKeyHint:'',clearGeminiApiKey:true}))}>Quitar clave configurada</button><span>La clave solo se eliminará al guardar la configuración.</span></div>
        </div>
      </section>
      <div className="form-actions"><button type="button" className="secondary-btn" onClick={() => setForm(institution)}>{language === 'en' ? 'Discard changes' : 'Restaurar cambios'}</button><button className="primary-btn">{language === 'en' ? 'Save settings' : 'Guardar configuración'}</button></div>
    </form>
  </div>
}
