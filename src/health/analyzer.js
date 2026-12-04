const severityWeight = { low: 4, medium: 10, high: 24 }
const number = value => Number.isFinite(Number(value)) ? Number(value) : 0
const hasSymptoms = value => {
  const normalized = String(value || '').trim().toLowerCase()
  return Boolean(normalized && !['ninguno', 'ninguna', 'sin síntomas', 'sin sintomas', 'no'].includes(normalized))
}

export function analyzeRecord(record, context = {}) {
  const alerts = []
  const key = record._recordId || `${record._crewId || 'crew'}-${record.date || 'sin-fecha'}`
  const add = (severity, title, detail, guidance, escalation, risk, source) => alerts.push({
    id: `${key}-${alerts.length}-${title.toLowerCase().replace(/\W+/g, '-')}`,
    severity, title, detail, guidance, escalation, risk, source, date: record.date,
    time: record.date ? new Date(`${record.date}T12:00:00`).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : 'Registro actual',
  })
  const oxygen = number(record.oxygen), heartRate = number(record.heartRate), temperature = number(record.temperature)
  const systolic = number(record.systolic), diastolic = number(record.diastolic), sleep = number(record.sleep)
  const stress = number(record.stress), exercise = number(record.exercise), radiation = number(record.radiation)

  if (oxygen < 92) add('high', 'Saturación de oxígeno crítica', `SpO₂ de ${oxygen}%.`, 'Detén la actividad, descansa y repite la medición comprobando el sensor.', 'Si persiste o hay dificultad respiratoria, contacta inmediatamente al médico de misión.', 'Entorno cerrado y hostil', 'Rango operativo configurable; validar con el protocolo médico de la misión.')
  else if (oxygen < 95) add('medium', 'Oxígeno por debajo del rango', `SpO₂ de ${oxygen}%.`, 'Descansa cinco minutos y repite la medición en el mismo dedo.', 'Escala si dos mediciones consecutivas permanecen por debajo de 95%.', 'Entorno cerrado y hostil', 'Rango general de tamizaje; requiere línea base individual.')
  if (heartRate > 110 || heartRate < 48) add('high', 'Ritmo cardiaco fuera de rango', `${heartRate} bpm registrados en reposo.`, 'Suspende el esfuerzo, siéntate y repite la medición después de cinco minutos.', 'Escala si persiste o aparece dolor torácico, mareo, falta de aire o desmayo.', 'Campos gravitatorios', 'Rango general en reposo; comparar con la línea base del tripulante.')
  else if (heartRate > 100 || heartRate < 55) add('medium', 'Ritmo cardiaco en observación', `${heartRate} bpm registrados en reposo.`, 'Verifica reposo previo, hidratación y repite la medición.', 'Solicita evaluación si se repite en dos controles o existen síntomas.', 'Campos gravitatorios', 'Rango general en reposo; comparar con la línea base del tripulante.')
  if (temperature >= 38 || temperature < 35) add('high', 'Temperatura corporal crítica', `${temperature} °C registrados.`, 'Repite la medición con el equipo verificado y reduce la actividad.', 'Contacta al médico de misión si se confirma el valor o existen síntomas sistémicos.', 'Entorno cerrado y hostil', 'Umbral de tamizaje; aplicar el protocolo clínico de la misión.')
  else if (temperature >= 37.5 || temperature < 36) add('medium', 'Temperatura en observación', `${temperature} °C registrados.`, 'Descansa, hidrátate y repite la medición en 30 minutos.', 'Escala si aumenta, persiste o se acompaña de otros síntomas.', 'Entorno cerrado y hostil', 'Umbral de tamizaje; aplicar el protocolo clínico de la misión.')
  if (systolic >= 180 || diastolic >= 120 || systolic < 80 || diastolic < 50) add('high', 'Presión arterial crítica', `${systolic}/${diastolic} mmHg.`, 'Permanece en reposo y repite la medición con el manguito correctamente colocado.', 'Escala inmediatamente si se confirma o hay dolor torácico, déficit neurológico, mareo intenso o falta de aire.', 'Campos gravitatorios', 'Rangos generales de tamizaje; requieren protocolo y línea base individual.')
  else if (systolic >= 140 || diastolic >= 90 || systolic < 90 || diastolic < 60) add('medium', 'Presión arterial fuera del objetivo', `${systolic}/${diastolic} mmHg.`, 'Descansa cinco minutos y repite dos mediciones separadas por un minuto.', 'Escala si el promedio sigue fuera del objetivo o existen síntomas.', 'Campos gravitatorios', 'Rangos generales de tamizaje; requieren protocolo y línea base individual.')
  if (sleep < 6) add('medium', 'Descanso insuficiente', `Se registraron ${sleep} horas de sueño.`, 'Prioriza el siguiente periodo de sueño, reduce estimulantes y revisa ruido, luz y horario.', 'Solicita apoyo si dura dos días o afecta la seguridad y el rendimiento.', 'Aislamiento y confinamiento', 'Objetivo operativo general de 7–9 horas; personalizar según el protocolo.')
  else if (sleep < 7) add('low', 'Sueño por debajo del objetivo', `Se registraron ${sleep} horas de sueño.`, 'Mantén una rutina de sueño y registra la calidad del descanso.', 'Revisa la tendencia si se repite durante varios días.', 'Aislamiento y confinamiento', 'Objetivo operativo general de 7–9 horas; personalizar según el protocolo.')
  if (stress >= 8) add('high', 'Estrés percibido muy elevado', `Nivel ${stress}/10.`, 'Realiza una pausa segura, respiración guiada y contacta al apoyo de la misión.', 'Escala inmediatamente si hay crisis emocional, desorientación o riesgo para ti o la tripulación.', 'Aislamiento y confinamiento', 'Escala subjetiva de seguimiento; no constituye diagnóstico.')
  else if (stress >= 6) add('medium', 'Estrés percibido elevado', `Nivel ${stress}/10.`, 'Programa una pausa, aplica la rutina de regulación y registra el desencadenante.', 'Solicita seguimiento psicológico si persiste o interfiere con las tareas.', 'Aislamiento y confinamiento', 'Escala subjetiva de seguimiento; no constituye diagnóstico.')
  if (exercise < 20) add('low', 'Actividad física reducida', `Solo ${exercise} minutos registrados.`, 'Completa la rutina de ejercicio asignada si el estado médico y la agenda lo permiten.', 'Consulta antes de ejercitarte si tienes una alerta cardiovascular o síntomas.', 'Campos gravitatorios', 'La prescripción de ejercicio debe ser individual y definida por la misión.')
  const cumulativeRadiation = number(context.cumulativeRadiation ?? radiation)
  if (radiation > 0.5) add('high', 'Exposición diaria de radiación elevada', `${radiation} mSv hoy; acumulado registrado: ${cumulativeRadiation.toFixed(2)} mSv.`, 'Verifica el dosímetro, registra ubicación y reduce exposición siguiendo el protocolo.', 'Notifica al responsable de radiación para evaluar refugio, trayectoria y dosis acumulada.', 'Radiación espacial', 'Umbral demostrativo: sustituir por límites oficiales específicos de la misión y del dosímetro.')
  else if (radiation > 0.4) add('medium', 'Radiación diaria en observación', `${radiation} mSv hoy; acumulado registrado: ${cumulativeRadiation.toFixed(2)} mSv.`, 'Verifica el dosímetro y revisa la tendencia acumulada.', 'Escala si aumenta o coincide con un evento de radiación solar.', 'Radiación espacial', 'Umbral demostrativo: sustituir por límites oficiales específicos de la misión y del dosímetro.')
  if (hasSymptoms(record.symptoms)) add('medium', 'Síntomas reportados', String(record.symptoms).trim(), 'Registra inicio, duración, intensidad y factores asociados; vuelve a medir los signos vitales.', 'Escala si el síntoma es intenso, nuevo, empeora o coincide con una alerta crítica.', 'Distancia de la Tierra', 'La descripción de síntomas requiere valoración clínica y contexto individual.')
  return alerts
}

export function analyzeRecords(records = []) {
  const ordered = [...records].sort((a, b) => String(a.date).localeCompare(String(b.date)))
  let cumulativeRadiation = 0
  return ordered.flatMap(record => {
    cumulativeRadiation += number(record.radiation)
    return analyzeRecord(record, { cumulativeRadiation })
  }).sort((a, b) => {
    const priority = { high: 0, medium: 1, low: 2 }
    return priority[a.severity] - priority[b.severity] || String(b.date).localeCompare(String(a.date))
  })
}

export function healthScore(record) {
  if (!record) return 0
  const alerts = analyzeRecord(record)
  let score = 100 - alerts.reduce((total, alert) => total + severityWeight[alert.severity], 0)
  if (number(record.oxygen) < 90) score -= 10
  if (number(record.temperature) >= 39) score -= 8
  if (number(record.systolic) >= 180 || number(record.diastolic) >= 120) score -= 8
  return Math.max(0, Math.min(100, Math.round(score)))
}

export function healthStatus(score, alerts = []) {
  if (alerts.some(alert => alert.severity === 'high') || score < 60) return { label: 'Evaluación prioritaria', tone: 'critical' }
  if (alerts.some(alert => alert.severity === 'medium') || score < 85) return { label: 'Requiere atención', tone: 'attention' }
  return { label: 'Estado estable', tone: 'stable' }
}
