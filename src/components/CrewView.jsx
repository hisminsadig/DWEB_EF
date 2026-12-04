import { useState } from 'react'
import { analyzeRecord, healthScore, healthStatus } from '../health/analyzer'

const today = new Date().toISOString().slice(0,10)
const emptyForm = { id:'', name:'', role:'', specialty:'', status:'active', photo:'', initialRecord:{date:today,heartRate:'',oxygen:'',temperature:'',systolic:'',diastolic:'',sleep:'',stress:1,exercise:'',radiation:'',symptoms:''} }
const personnelStatus = { active:'Activo en misión', reserve:'En reserva', inactive:'Fuera de misión' }

export default function CrewView({ crew, selected, setSelected, healthRecords, currentUser, onSave, onDelete }) {
  const isAdmin = currentUser.role === 'admin'
  const [section, setSection] = useState(isAdmin ? 'form' : 'list')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [needsInitial, setNeedsInitial] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  const updateHealth = event => setForm(current => ({ ...current, initialRecord:{ ...current.initialRecord, [event.target.name]: event.target.type==='number'||event.target.type==='range' ? Number(event.target.value) : event.target.value } }))

  function readPhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setForm(current => ({ ...current, photo: reader.result }))
    reader.readAsDataURL(file)
  }

  async function submit(event) {
    event.preventDefault()
    if (!await onSave(form, editingId)) return
    setForm(emptyForm); setEditingId(null); setNeedsInitial(false); setSection('list')
  }

  function edit(member) {
    setForm({ ...emptyForm, id:member.id, name:member.name, role:member.role, specialty:member.specialty||'', status:member.status||'active', photo:member.photo||'' })
    setEditingId(member.id); setNeedsInitial(!(healthRecords[member.id]||[]).length); setSection('form')
  }

  function cancelForm() { setForm(emptyForm); setEditingId(null); setNeedsInitial(false); setSection('list') }
  async function remove() { await onDelete(pendingDelete.id); setPendingDelete(null) }

  return <>
    <header className="page-header"><div><p className="eyebrow">MISIÓN AURORA · TRIPULACIÓN</p><h1>Gestión de la tripulación</h1><p>Registra al personal astronauta y consulta su estado durante la misión.</p></div></header>
    {isAdmin&&<nav className="register-tabs" aria-label="Secciones de tripulación"><button type="button" className={section==='form'?'active':''} onClick={()=>setSection('form')}>{editingId?'Editar astronauta':'Registrar astronauta'}</button><button type="button" className={section==='list'?'active':''} onClick={()=>setSection('list')}>Tripulación registrada</button></nav>}

    {section==='form'&&isAdmin ? <form className="crew-form" onSubmit={submit}>
      <section className="form-section"><div className="form-section-title"><span>01</span><div><h2>Identificación del astronauta</h2><p>Datos principales del integrante de la misión.</p></div></div><div className="crew-form-layout">
        <div className="crew-photo-field"><div className="crew-photo-preview">{form.photo?<img src={form.photo} alt="Vista previa"/>:<span>{form.name?form.name.split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase():'◎'}</span>}</div><label>Fotografía opcional<input type="file" accept="image/png,image/jpeg,image/webp" onChange={readPhoto}/></label>{form.photo&&<button type="button" onClick={()=>setForm(current=>({...current,photo:''}))}>Quitar fotografía</button>}</div>
        <div className="field-grid"><label>Código de astronauta<input name="id" value={form.id} onChange={update} required disabled={Boolean(editingId)} placeholder="Ejemplo: AV-04"/></label><label>Nombre completo<input name="name" value={form.name} onChange={update} required placeholder="Nombres y apellidos"/></label><label>Cargo en la misión<input name="role" value={form.role} onChange={update} required placeholder="Ejemplo: Ingeniero de vuelo"/></label><label>Especialidad<input name="specialty" value={form.specialty} onChange={update} placeholder="Área profesional o científica"/></label><label>Estado<select name="status" value={form.status} onChange={update}><option value="active">Activo en misión</option><option value="reserve">En reserva</option><option value="inactive">Fuera de misión</option></select></label></div>
      </div></section>
      {(!editingId||needsInitial)&&<section className="form-section"><div className="form-section-title"><span>02</span><div><h2>Evaluación médica inicial</h2><p>Primera medición real utilizada para calcular su estado de salud.</p></div></div><div className="field-grid crew-health-grid">
        <label>Fecha de evaluación<input type="date" name="date" value={form.initialRecord.date} onChange={updateHealth} required/></label>
        <label>Frecuencia cardiaca<div className="input-unit"><input type="number" name="heartRate" min="30" max="180" value={form.initialRecord.heartRate} onChange={updateHealth} placeholder="Normal: 60–100" required/><span>bpm</span></div></label>
        <label>Oxígeno en sangre<div className="input-unit"><input type="number" name="oxygen" min="70" max="100" value={form.initialRecord.oxygen} onChange={updateHealth} placeholder="Normal: 95–100" required/><span>%</span></div></label>
        <label>Temperatura corporal<div className="input-unit"><input type="number" step="0.1" name="temperature" min="34" max="42" value={form.initialRecord.temperature} onChange={updateHealth} placeholder="Normal: 36–37.5" required/><span>°C</span></div></label>
        <label>Presión sistólica<div className="input-unit"><input type="number" name="systolic" min="70" max="200" value={form.initialRecord.systolic} onChange={updateHealth} placeholder="Normal: 90–120" required/><span>mmHg</span></div></label>
        <label>Presión diastólica<div className="input-unit"><input type="number" name="diastolic" min="40" max="130" value={form.initialRecord.diastolic} onChange={updateHealth} placeholder="Normal: 60–80" required/><span>mmHg</span></div></label>
        <label>Horas de sueño<div className="input-unit"><input type="number" step="0.1" name="sleep" min="0" max="14" value={form.initialRecord.sleep} onChange={updateHealth} placeholder="Objetivo: 7–9" required/><span>h</span></div></label>
        <label>Ejercicio realizado<div className="input-unit"><input type="number" name="exercise" min="0" max="180" value={form.initialRecord.exercise} onChange={updateHealth} placeholder="Objetivo: 30" required/><span>min</span></div></label>
        <label>Exposición a radiación<div className="input-unit"><input type="number" step="0.01" name="radiation" min="0" max="5" value={form.initialRecord.radiation} onChange={updateHealth} placeholder="Referencia: 0–0.5" required/><span>mSv</span></div></label>
        <label className="range-field">Nivel de estrés <strong>{form.initialRecord.stress||1}/10</strong><input type="range" name="stress" min="1" max="10" value={form.initialRecord.stress||1} onChange={updateHealth}/><div><span>Bajo</span><span>Alto</span></div></label>
        <label className="full-field">Síntomas u observaciones<textarea name="symptoms" rows="2" value={form.initialRecord.symptoms} onChange={updateHealth} placeholder="Describe cualquier molestia o escribe Ninguno"/></label>
      </div></section>}
      <div className="form-disclaimer"><span>i</span><p><strong>Personal sin acceso</strong>Registrar un astronauta aquí no crea una cuenta para iniciar sesión. Las credenciales se administran por separado en Usuarios.</p></div>
      <div className="form-actions"><button type="button" className="secondary-btn" onClick={cancelForm}>Cancelar</button><button className="primary-btn">{editingId?'Guardar cambios':'Registrar astronauta'}</button></div>
    </form> : <div className="crew-grid">
      {crew.map(member => { const memberRecords=healthRecords[member.id]||[],latest=memberRecords.at(-1),score=latest?healthScore(latest):null,status=latest?healthStatus(score,analyzeRecord(latest)):{tone:'empty',label:'Sin registros'},isSelected=selected?.id===member.id; return <article key={member.id} className={`crew-card crew-card-${status.tone}${isSelected?' selected':''}`} onClick={()=>setSelected(member)}>
        <div className="crew-card-head"><div className="crew-avatar">{member.photo?<img src={member.photo} alt=""/>:member.initials}<span className={status.tone}/></div><div className="crew-card-state"><span className={`status-pill ${status.tone}`}>● {status.label}</span><small>{personnelStatus[member.status]||'Activo en misión'}</small></div></div><h2>{member.name}</h2><p>{member.role}</p>{member.specialty&&<small className="crew-specialty">{member.specialty}</small>}
        <div className="crew-vitals"><div><small>Ritmo</small><strong>{latest?.heartRate??'—'} <em>bpm</em></strong></div><div><small>SpO₂</small><strong>{latest?.oxygen??'—'} <em>%</em></strong></div><div><small>Sueño</small><strong>{latest?.sleep??'—'} <em>h</em></strong></div></div><div className="crew-score"><div><span>Puntaje de salud</span><strong>{score===null?'—':score}/100</strong></div><div className="crew-score-track" role="progressbar" aria-label={`Puntaje de salud de ${member.name}`} aria-valuenow={score??0} aria-valuemin="0" aria-valuemax="100"><span style={{width:`${score??0}%`}}/></div></div>
        <div className="crew-card-footer"><span>{!latest?'Aún no tiene registros de salud':status.tone==='stable'?'Sin observaciones prioritarias':'Seguimiento clínico recomendado'}</span>{isAdmin?<div className="crew-admin-actions"><button type="button" onClick={event=>{event.stopPropagation();edit(member)}}>Editar</button></div>:<button type="button">Ver expediente</button>}</div>
      </article>})}
      {!crew.length&&<div className="empty-state"><strong>No hay astronautas registrados.</strong><p>Utiliza la primera sección para agregar al personal de la misión.</p></div>}
    </div>}
    {pendingDelete&&<div className="record-confirm-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setPendingDelete(null)}}><section className="record-confirm" role="dialog" aria-modal="true"><span className="record-confirm-icon">!</span><div className="record-confirm-copy"><p>ELIMINAR ASTRONAUTA</p><h2>¿Eliminar a {pendingDelete.name}?</h2><span>Se retirará al astronauta y sus registros médicos asociados. Esta acción no elimina cuentas de acceso y no se puede deshacer.</span></div><div className="record-confirm-actions"><button type="button" onClick={()=>setPendingDelete(null)}>Cancelar</button><button type="button" className="danger" onClick={remove}>Eliminar astronauta</button></div></section></div>}
  </>
}
