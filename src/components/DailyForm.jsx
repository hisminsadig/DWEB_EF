import { useState } from 'react'

export default function DailyForm({ onSave, onCancel, currentUser, crew, initialAssessment = false, onComplete }) {
  const canSelectCrew = currentUser.role === 'admin'
  const ownCrew = crew.find(member => member.id === currentUser.crewId || member.name.toLowerCase() === currentUser.name.toLowerCase())
  const freshForm = () => ({
    date: '', heartRate: '', oxygen: '', temperature: '', systolic: '', diastolic: '',
    sleep: '', stress: '', exercise: '', radiation: '', symptoms: '',
    _crewId: canSelectCrew ? '' : (ownCrew?.id || currentUser.crewId || ''),
  })
  const [form, setForm] = useState(freshForm)
  const update = event => {
    const { name, value, type } = event.target
    setForm(current => ({ ...current, [name]: type === 'number' && value !== '' ? Number(value) : value }))
  }
  const submit = async event => {
    event.preventDefault()
    if (!await onSave(form, null)) return
    setForm(freshForm())
    if (initialAssessment) onComplete?.()
  }
  return <div className="form-page">
    <header className="page-header"><div><h1>{initialAssessment ? 'Evaluación médica inicial' : 'Registro diario de salud'}</h1><p>{initialAssessment ? 'Completa tus valores reales para establecer el primer estado de salud de la misión.' : 'Completa las mediciones reales correspondientes al día.'}</p></div></header>
    {initialAssessment && <div className="onboarding-notice"><span>1</span><div><strong>Primer paso obligatorio</strong><p>No se usarán datos simulados. Toma las mediciones en reposo y completa todos los indicadores para habilitar el panel.</p></div></div>}
    <form className="health-form" onSubmit={submit}>
      <section className="form-section"><div className="form-section-title"><span>01</span><div><h2>Signos vitales</h2><p>Mediciones tomadas en reposo.</p></div></div><div className="field-grid">
        {canSelectCrew && <label>Tripulante<select name="_crewId" value={form._crewId} onChange={update} required><option value="" disabled>Seleccione un tripulante</option>{crew.filter(member=>member.status!=='inactive').map(member=><option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}</select></label>}
        <label>Fecha del registro<input type="date" name="date" value={form.date} onChange={update} required /></label>
        <label>Frecuencia cardiaca<div className="input-unit"><input type="number" name="heartRate" min="30" max="180" value={form.heartRate} onChange={update} required placeholder="Ej. 72"/><span>bpm</span></div>{initialAssessment && <small className="field-help">Referencia en reposo: 55–100 bpm</small>}</label>
        <label>Oxígeno en sangre<div className="input-unit"><input type="number" name="oxygen" min="70" max="100" value={form.oxygen} onChange={update} required placeholder="Ej. 98"/><span>%</span></div>{initialAssessment && <small className="field-help">Referencia general: 95–100 %</small>}</label>
        <label>Temperatura corporal<div className="input-unit"><input type="number" step="0.1" name="temperature" min="34" max="42" value={form.temperature} onChange={update} required placeholder="Ej. 36.5"/><span>°C</span></div>{initialAssessment && <small className="field-help">Referencia general: 36–37.5 °C</small>}</label>
        <label>Presión sistólica<div className="input-unit"><input type="number" name="systolic" min="70" max="200" value={form.systolic} onChange={update} required placeholder="Ej. 118"/><span>mmHg</span></div>{initialAssessment && <small className="field-help">Orientativo: 90–139 mmHg</small>}</label>
        <label>Presión diastólica<div className="input-unit"><input type="number" name="diastolic" min="40" max="130" value={form.diastolic} onChange={update} required placeholder="Ej. 78"/><span>mmHg</span></div>{initialAssessment && <small className="field-help">Orientativo: 60–89 mmHg</small>}</label>
      </div></section>
      <section className="form-section"><div className="form-section-title"><span>02</span><div><h2>Bienestar y actividad</h2><p>Hábitos que influyen en la salud de la misión.</p></div></div><div className="field-grid">
        <label>Horas de sueño<div className="input-unit"><input type="number" step="0.1" name="sleep" min="0" max="14" value={form.sleep} onChange={update} required placeholder="Ej. 8"/><span>h</span></div>{initialAssessment && <small className="field-help">Objetivo general: 7–9 horas</small>}</label>
        <label>Ejercicio realizado<div className="input-unit"><input type="number" name="exercise" min="0" max="180" value={form.exercise} onChange={update} required placeholder="Ej. 40"/><span>min</span></div>{initialAssessment && <small className="field-help">Escribe los minutos realmente realizados</small>}</label>
        <label>Exposición a radiación<div className="input-unit"><input type="number" step="0.01" name="radiation" min="0" max="5" value={form.radiation} onChange={update} required placeholder="Ej. 0.25"/><span>mSv</span></div>{initialAssessment && <small className="field-help">Copia la lectura real del dosímetro</small>}</label>
        <label>Nivel de estrés<select name="stress" value={form.stress} onChange={update} required><option value="" disabled>Seleccione el nivel de estrés</option>{Array.from({ length: 10 }, (_, index) => index + 1).map(level => <option key={level} value={level}>{level} / 10{level === 1 ? ' · Muy bajo' : level === 10 ? ' · Muy alto' : ''}</option>)}</select>{initialAssessment && <small className="field-help">Selecciona cómo te sientes en este momento</small>}</label>
        <label className="full-field">Síntomas u observaciones<textarea name="symptoms" rows="3" value={form.symptoms} onChange={update} placeholder="Si no tienes molestias, escribe: Ninguno" required={initialAssessment}/>{initialAssessment && <small className="field-help">Describe molestias reales; si no existen, escribe “Ninguno”.</small>}</label>
      </div></section>
      <div className="form-disclaimer"><span>i</span><p><strong>Prototipo educativo</strong>Los valores y alertas de esta aplicación son simulados y no sustituyen una evaluación médica profesional.</p></div>
      <div className="form-actions">{!initialAssessment && <button type="button" className="secondary-btn" onClick={onCancel}>Cancelar</button>}<button type="submit" className="primary-btn">{initialAssessment?'Completar evaluación inicial':'Analizar y guardar registro'}</button></div>
    </form>
  </div>
}
