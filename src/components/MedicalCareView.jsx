import { useEffect, useMemo, useState } from 'react'
import { medicalCareApi } from '../api/apiService'

const emptyForm = () => ({
  crewId: '', dateTime: '', reason: '', careType: '', actions: '', notes: '', status: '', nextReview: '',
})

const statusLabels = { resolved: 'Resuelto', 'follow-up': 'En seguimiento', referred: 'Derivado' }

export default function MedicalCareView({ crew, currentUser }) {
  const canRegister = currentUser.role === 'admin' || currentUser.role === 'doctor'
  const [section, setSection] = useState(canRegister ? 'form' : 'history')
  const [entries, setEntries] = useState([])
  const [form, setForm] = useState(() => emptyForm(crew))
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    medicalCareApi.list()
      .then(items => { if (active) setEntries(items) })
      .catch(error => { if (active) setMessage(error.message) })
    return () => { active = false }
  }, [])

  const visibleEntries = useMemo(() => entries.filter(entry => {
    const ownRecord = currentUser.role !== 'astronaut' || entry.patientName === currentUser.name
    const term = query.trim().toLowerCase()
    const matchesQuery = !term || [entry.patientName, entry.reason, entry.professional].some(value => value.toLowerCase().includes(term))
    return ownRecord && matchesQuery && (statusFilter === 'all' || entry.status === statusFilter)
  }), [entries, currentUser, query, statusFilter])

  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async event => {
    event.preventDefault()
    const patient = crew.find(member => member.id === form.crewId)
    const entry = { ...form, id: crypto.randomUUID(), patientName: patient.name, professional: currentUser.name }
    try {
      const saved = await medicalCareApi.create(entry)
      setEntries(current => [saved, ...current])
      setForm(emptyForm(crew))
      setMessage('La atención fue registrada correctamente.')
      setSection('history')
    } catch (error) {
      setMessage(error.message)
    }
  }

  return <div className="medical-care-page">
    <header className="page-header"><div><h1>Atención y seguimiento</h1><p>Documenta la asistencia brindada y consulta el seguimiento de la tripulación.</p></div></header>
    <nav className="register-tabs" aria-label="Secciones de atención y seguimiento">
      {canRegister && <button type="button" className={section === 'form' ? 'active' : ''} onClick={() => setSection('form')}>Registrar atención</button>}
      <button type="button" className={section === 'history' ? 'active' : ''} onClick={() => setSection('history')}>Historial de atenciones</button>
    </nav>

    {message && <div className="care-message">✓ {message}<button onClick={() => setMessage('')}>×</button></div>}

    {section === 'form' && canRegister ? <form className="care-form" onSubmit={submit}>
      <section className="form-section"><div className="form-section-title"><span>01</span><div><h2>Datos de la atención</h2><p>Identifica al tripulante, el momento y el motivo de la intervención.</p></div></div><div className="field-grid">
        <label>Tripulante<select name="crewId" value={form.crewId} onChange={update} required><option value="" disabled>Seleccione un tripulante</option>{crew.map(member => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}</select></label>
        <label>Fecha y hora<input type="datetime-local" name="dateTime" value={form.dateTime} onChange={update} required/></label>
        <label>Tipo de atención<select name="careType" value={form.careType} onChange={update} required><option value="" disabled>Seleccione el tipo de atención</option><option>Evaluación clínica</option><option>Primeros auxilios</option><option>Apoyo psicológico</option><option>Tratamiento farmacológico</option><option>Seguimiento preventivo</option></select></label>
        <label className="care-reason-field">Motivo de la atención<input name="reason" value={form.reason} onChange={update} required placeholder="Describe el motivo principal"/></label>
      </div></section>
      <section className="form-section"><div className="form-section-title"><span>02</span><div><h2>Intervención y seguimiento</h2><p>Registra las medidas aplicadas y el resultado de la atención.</p></div></div><div className="field-grid">
        <label className="care-actions-field">Atención o acciones realizadas<textarea name="actions" value={form.actions} onChange={update} required rows="2" placeholder="Evaluación, tratamiento, indicaciones o procedimientos"/></label>
        <label>Estado<select name="status" value={form.status} onChange={update} required><option value="" disabled>Seleccione el estado</option><option value="resolved">Resuelto</option><option value="follow-up">En seguimiento</option><option value="referred">Derivado</option></select></label>
        <label>Próxima revisión<input type="datetime-local" name="nextReview" value={form.nextReview} onChange={update}/></label>
        <label className="full-field">Observaciones<textarea name="notes" value={form.notes} onChange={update} rows="2" placeholder="Información adicional para el historial"/></label>
      </div></section>
      <div className="form-actions"><button type="button" className="secondary-btn" onClick={() => setForm(emptyForm(crew))}>Limpiar</button><button className="primary-btn">Guardar atención</button></div>
    </form> : <section className="panel table-panel care-history">
      <div className="panel-title care-history-head"><div><h2>Historial de atenciones</h2><p>{visibleEntries.length} atenciones disponibles</p></div><div className="care-filters"><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar tripulante o motivo…"/><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">Todos los estados</option><option value="resolved">Resuelto</option><option value="follow-up">En seguimiento</option><option value="referred">Derivado</option></select></div></div>
      <div className="table-scroll"><table><thead><tr><th>Fecha</th><th>Tripulante</th><th>Motivo</th><th>Atención brindada</th><th>Responsable</th><th>Estado</th><th>Próxima revisión</th></tr></thead><tbody>{visibleEntries.length ? visibleEntries.map(entry => <tr key={entry.id}><td><strong>{new Date(entry.dateTime).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'})}</strong></td><td>{entry.patientName}</td><td>{entry.reason}</td><td>{entry.actions}</td><td>{entry.professional}</td><td><span className={`care-status ${entry.status}`}>{statusLabels[entry.status]}</span></td><td>{entry.nextReview ? new Date(entry.nextReview).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'}) : '—'}</td></tr>) : <tr><td colSpan="7" className="table-empty">No hay atenciones registradas.</td></tr>}</tbody></table></div>
    </section>}
  </div>
}
