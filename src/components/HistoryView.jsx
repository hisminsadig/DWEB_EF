import { useMemo, useState } from 'react'
import HealthChart from './HealthChart'
import { analyzeRecord, healthScore, healthStatus } from '../health/analyzer'
import { exportXlsx } from '../utils/xlsxExport'

const metrics = {
  heartRate: { label: 'Frecuencia cardiaca', unit: 'bpm', color: '#ff7588', range: [55, 100] },
  oxygen: { label: 'Oxígeno en sangre', unit: '%', color: '#58b9ff', range: [95, 100] },
  temperature: { label: 'Temperatura corporal', unit: '°C', color: '#ffb45e', range: [36, 37.5] },
  sleep: { label: 'Horas de sueño', unit: 'h', color: '#9f8cff', range: [7, 9] },
  stress: { label: 'Estrés percibido', unit: '/10', color: '#f59e0b', range: [1, 5] },
  radiation: { label: 'Radiación diaria', unit: 'mSv', color: '#22c55e', range: [0, 0.4] },
}

export default function HistoryView({ records, crewMember, crew = [], canBrowseCrew = false, onSelectCrew }) {
  const [metric, setMetric] = useState('heartRate')
  const [period, setPeriod] = useState('all')
  const definition = metrics[metric]
  const filteredRecords = useMemo(() => {
    if (period === 'all' || !records.length) return records
    const latest = [...records].map(item => item.date).sort().at(-1)
    const latestDate = new Date(`${latest}T12:00:00`)
    return records.filter(record => {
      const date = new Date(`${record.date}T12:00:00`)
      if (period === 'day') return record.date === latest
      if (period === 'week') return date >= new Date(latestDate.getTime() - 6 * 86400000) && date <= latestDate
      if (period === 'month') return date.getFullYear() === latestDate.getFullYear() && date.getMonth() === latestDate.getMonth()
      return date.getFullYear() === latestDate.getFullYear()
    })
  }, [period, records])
  const exportReport = async () => {
    const headers = ['Tripulante','Fecha','Ritmo bpm','SpO2 %','Temperatura C','Sistólica','Diastólica','Sueño h','Estrés 1-10','Ejercicio min','Radiación mSv','Síntomas','Estado','Puntaje']
    const rows = filteredRecords.map(record => {
      const alerts = analyzeRecord(record)
      const score = healthScore(record)
      const status = healthStatus(score, alerts)
      return [crewMember?.name || record._crewName, record.date, record.heartRate, record.oxygen, record.temperature, record.systolic, record.diastolic, record.sleep, record.stress, record.exercise, record.radiation, record.symptoms, status.label, score]
    })
    await exportXlsx({ headers, rows, filename:`reporte-${crewMember?.id || 'salud'}-${period}-${new Date().toISOString().slice(0,10)}.xlsx` })
  }
  return <>
    <header className="page-header"><div><p className="eyebrow">BITÁCORA CLÍNICA</p><h1>Historial de salud</h1><p>{crewMember?.name ? `Evolución de ${crewMember.name}.` : 'Consulta mediciones anteriores'} Identifica cambios durante la misión.</p></div><div className="history-header-actions">{canBrowseCrew&&<label className="metric-selector">Tripulante<select value={crewMember?.id || ''} onChange={event=>onSelectCrew?.(crew.find(member=>member.id===event.target.value))}>{crew.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select></label>}<button className="secondary-btn" onClick={exportReport} disabled={!filteredRecords.length}>Exportar Excel (.xlsx)</button></div></header>
    <section className="panel history-chart"><div className="panel-title history-chart-title"><div><h2>Evolución de {definition.label.toLowerCase()}</h2><p>{filteredRecords.length} registros en el periodo · Las líneas punteadas muestran el rango orientativo</p></div><div className="history-filters"><label className="metric-selector">Periodo<select value={period} onChange={event => setPeriod(event.target.value)}><option value="day">Día más reciente</option><option value="week">Últimos 7 días</option><option value="month">Mes más reciente</option><option value="year">Año más reciente</option><option value="all">Todo el historial</option></select></label><label className="metric-selector">Indicador<select value={metric} onChange={event => setMetric(event.target.value)}>{Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label></div></div><HealthChart records={filteredRecords} metric={metric} unit={definition.unit} color={definition.color} range={definition.range}/></section>
    <section className="panel table-panel"><div className="panel-title"><div><h2>Registros diarios</h2><p>{filteredRecords.length} mediciones en el periodo · Evaluación orientativa, no diagnóstico</p></div></div><div className="table-scroll"><table><thead><tr>{canBrowseCrew&&<th>Tripulante</th>}<th>Fecha</th><th>Ritmo</th><th>SpO₂</th><th>Temperatura</th><th>Presión</th><th>Sueño</th><th>Radiación</th><th>Estado</th></tr></thead><tbody>{[...filteredRecords].reverse().map(record => {
      const findings = analyzeRecord(record), score = healthScore(record), status = healthStatus(score, findings)
      return <tr key={record._recordId || `${record._crewId}-${record.date}`}>{canBrowseCrew&&<td>{record._crewName || crew.find(member=>member.id===record._crewId)?.name || '—'}</td>}<td><strong>{new Date(`${record.date}T12:00:00`).toLocaleDateString('es-PE',{day:'2-digit',month:'short',year:'numeric'})}</strong></td><td>{record.heartRate} bpm</td><td>{record.oxygen}%</td><td>{record.temperature} °C</td><td>{record.systolic}/{record.diastolic}</td><td>{record.sleep} h</td><td>{record.radiation} mSv</td><td><span className={`status-pill ${status.tone}`}>● {status.label} · {score}</span></td></tr>
    })}</tbody></table></div></section>
  </>
}
