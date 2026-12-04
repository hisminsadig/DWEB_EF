import MetricCard from './MetricCard'
import HealthChart from './HealthChart'
import AlertList from './AlertList'
import CrewSearch from './CrewSearch'
import ScoreRing from './ScoreRing'
import { analyzeRecord, healthScore, healthStatus } from '../health/analyzer'

function registrationStreak(records) {
  const days = [...new Set(records.map(item => item.date).filter(Boolean))].sort().reverse()
  if (!days.length) return 0
  let streak = 1
  for (let index = 1; index < days.length; index += 1) {
    const previous = new Date(`${days[index - 1]}T12:00:00`)
    const current = new Date(`${days[index]}T12:00:00`)
    if ((previous - current) / 86400000 !== 1) break
    streak += 1
  }
  return streak
}

export default function Dashboard({ records, alerts, role, selectedCrew, crew, onSelectCrew }) {
  const latest = records.at(-1), previous = records.at(-2) || latest
  if (!latest) return <>
    <header className="page-header dashboard-header">
      <div><h1>{role !== 'astronaut' ? 'Centro médico de misión' : `Buenos días, ${selectedCrew.name.split(' ')[0]}.`}</h1><p>{role !== 'astronaut' ? 'Supervisión clínica de la tripulación en tiempo real.' : 'Tu estado de salud está sincronizado con el centro médico.'}</p></div>
      {role !== 'astronaut' && <CrewSearch crew={crew} selected={selectedCrew} onSelect={onSelectCrew}/>} 
    </header>
    <section className="panel dashboard-empty-records"><span>＋</span><h2>Sin registros de salud</h2><p>{selectedCrew.name} todavía no cuenta con una evaluación médica registrada.</p></section>
  </>
  const latestAlerts = analyzeRecord(latest)
  const score = healthScore(latest), status = healthStatus(score, latestAlerts)
  const attentionCount = alerts.filter(alert => alert.severity === 'medium' || alert.severity === 'high').length
  const statusMessage = status.tone === 'stable'
    ? { title: 'Indicadores generales dentro del rango esperado', detail: `Los signos vitales y hábitos registrados de ${selectedCrew.name} se encuentran estables.` }
    : status.tone === 'attention'
      ? { title: 'Se detectaron indicadores que requieren atención', detail: `${selectedCrew.name} presenta cambios que deben revisarse y mantenerse en seguimiento.` }
      : { title: 'Se requiere evaluación médica prioritaria', detail: `${selectedCrew.name} presenta indicadores críticos que requieren aplicar el protocolo médico.` }
  const defs = [
    ['heartRate', { label: 'Ritmo cardiaco', unit: 'bpm', icon: 'heart', range: [55, 100], color: '#ff7588' }],
    ['oxygen', { label: 'Oxígeno en sangre', unit: '%', icon: 'oxygen', range: [95, 100], color: '#5bc4ff' }],
    ['temperature', { label: 'Temperatura', unit: '°C', icon: 'temperature', range: [36, 37.5], color: '#ffb45e' }],
    ['sleep', { label: 'Sueño', unit: 'h', icon: 'sleep', range: [7, 9], color: '#9f8cff' }],
  ]
  const updated = new Date(`${latest.date}T12:00:00`).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })
  const streak = registrationStreak(records)
  const nextReview = latestAlerts.some(alert => alert.severity === 'high') ? 'Inmediata' : latestAlerts.some(alert => alert.severity === 'medium') ? 'Próximo control' : 'Según rutina'
  const stressLabel = latest.stress >= 8 ? 'muy alto' : latest.stress >= 6 ? 'alto' : latest.stress >= 4 ? 'moderado' : 'bajo'
  return <>
    <header className="page-header dashboard-header">
      <div><h1>{role !== 'astronaut' ? 'Centro médico de misión' : `Buenos días, ${selectedCrew.name.split(' ')[0]}.`}</h1><p>{role !== 'astronaut' ? 'Supervisión clínica de la tripulación en tiempo real.' : 'Tu estado de salud está sincronizado con el centro médico.'}</p></div>
      {role !== 'astronaut' && <CrewSearch crew={crew} selected={selectedCrew} onSelect={onSelectCrew} />}
    </header>

    <section className="status-banner">
      <ScoreRing score={score} tone={status.tone} />
      <div className="status-copy">
        <div>
          <span className={`status-pill ${status.tone}`}>● {status.label}</span>
          <span className="updated">{selectedCrew.name} · Último registro: {updated}</span>
        </div>
        <h2>{statusMessage.title}</h2>
        <p>{statusMessage.detail}</p>
      </div>
      <div className="status-facts"><div><small>Racha de registro</small><strong>{streak} <span>{streak === 1 ? 'día' : 'días'}</span></strong></div><div><small>Próxima revisión</small><strong>{nextReview}</strong></div></div>
    </section>

    <section className="metrics-grid">{defs.map(([key, definition]) => <MetricCard key={key} definition={definition} value={latest[key]} previous={previous[key]} />)}</section>

    <div className="dashboard-columns">
      <section className="panel chart-panel"><div className="panel-title"><div><p className="eyebrow">Tendencia semanal</p><h2>Ritmo cardiaco en reposo</h2></div><span className="chart-period">Últimos 7 registros</span></div><HealthChart records={records} /></section>
      <section className="panel alerts-panel"><div className="panel-title"><div><p className="eyebrow">Seguimiento clínico</p><h2>Alertas y observaciones</h2></div><span className={attentionCount ? 'attention-summary active' : 'attention-summary'}>{attentionCount ? `${attentionCount} ${attentionCount === 1 ? 'requiere' : 'requieren'} atención` : 'Sin alertas'}</span></div><AlertList alerts={alerts} limit={3}/></section>
    </div>

    <section className="wellness-strip">
      <div><span>◔</span><p><small>Presión arterial</small><strong>{latest.systolic}/{latest.diastolic} <em>mmHg</em></strong></p></div>
      <div><span>⌁</span><p><small>Ejercicio hoy</small><strong>{latest.exercise} <em>min</em></strong></p></div>
      <div><span>☢</span><p><small>Radiación diaria</small><strong>{latest.radiation} <em>mSv</em></strong></p></div>
      <div><span>☺</span><p><small>Estrés percibido</small><strong>{latest.stress}/10 <em>{stressLabel}</em></strong></p></div>
    </section>

  </>
}
