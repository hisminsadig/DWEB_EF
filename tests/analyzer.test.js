import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeRecord, analyzeRecords, healthScore, healthStatus } from '../src/health/analyzer.js'

const stable = {
  _recordId: 1, _crewId: 'AV-01', date: '2026-11-10', heartRate: 72, oxygen: 98,
  temperature: 36.5, systolic: 118, diastolic: 78, sleep: 8, stress: 2,
  exercise: 45, radiation: .2, symptoms: 'Ninguno',
}

test('un registro estable no genera alertas y conserva puntaje máximo', () => {
  assert.deepEqual(analyzeRecord(stable), [])
  assert.equal(healthScore(stable), 100)
  assert.equal(healthStatus(100, []).tone, 'stable')
})

test('los valores críticos generan estado prioritario y orientación', () => {
  const record = { ...stable, _recordId: 2, oxygen: 88, temperature: 39, systolic: 185, diastolic: 122 }
  const findings = analyzeRecord(record)
  assert.ok(findings.length >= 3)
  assert.ok(findings.every(item => item.guidance && item.escalation && item.risk && item.source))
  assert.equal(healthStatus(healthScore(record), findings).tone, 'critical')
  assert.ok(healthScore(record) < 60)
})

test('la radiación acumulada se reconstruye desde el historial', () => {
  const findings = analyzeRecords([
    stable,
    { ...stable, _recordId: 3, date: '2026-11-11', radiation: .55 },
  ])
  const radiation = findings.find(item => item.title.includes('radiación elevada'))
  assert.ok(radiation)
  assert.match(radiation.detail, /0\.75 mSv/)
})

test('los síntomas declarados nunca aparecen como estado estable', () => {
  const record = { ...stable, symptoms: 'Dolor torácico' }
  const findings = analyzeRecord(record)
  assert.ok(findings.some(item => item.title === 'Síntomas reportados'))
  assert.equal(healthStatus(healthScore(record), findings).tone, 'attention')
})
