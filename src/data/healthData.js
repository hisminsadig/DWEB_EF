export const crew = [
  { id: 'AV-01', name: 'Valentina Ríos', role: 'Comandante', initials: 'VR', status: 'stable', missionDay: 47 },
  { id: 'AV-02', name: 'Daniel Okafor', role: 'Ingeniero de vuelo', initials: 'DO', status: 'attention', missionDay: 47 },
  { id: 'AV-03', name: 'Mei Tanaka', role: 'Especialista científica', initials: 'MT', status: 'stable', missionDay: 47 },
]

export const initialRecords = [
  { date: '2026-11-05', heartRate: 70, oxygen: 98, temperature: 36.5, systolic: 116, diastolic: 76, sleep: 7.6, stress: 2, exercise: 48, radiation: 0.31, symptoms: 'Ninguno' },
  { date: '2026-11-06', heartRate: 72, oxygen: 98, temperature: 36.6, systolic: 118, diastolic: 78, sleep: 7.2, stress: 3, exercise: 42, radiation: 0.34, symptoms: 'Ninguno' },
  { date: '2026-11-07', heartRate: 74, oxygen: 97, temperature: 36.5, systolic: 120, diastolic: 79, sleep: 6.8, stress: 4, exercise: 35, radiation: 0.36, symptoms: 'Dolor de cabeza leve' },
  { date: '2026-11-08', heartRate: 71, oxygen: 98, temperature: 36.4, systolic: 117, diastolic: 77, sleep: 7.4, stress: 2, exercise: 51, radiation: 0.32, symptoms: 'Ninguno' },
  { date: '2026-11-09', heartRate: 76, oxygen: 97, temperature: 36.7, systolic: 122, diastolic: 81, sleep: 6.4, stress: 5, exercise: 30, radiation: 0.39, symptoms: 'Fatiga leve' },
  { date: '2026-11-10', heartRate: 73, oxygen: 98, temperature: 36.6, systolic: 119, diastolic: 78, sleep: 7.1, stress: 3, exercise: 45, radiation: 0.35, symptoms: 'Ninguno' },
  { date: '2026-11-11', heartRate: 72, oxygen: 98, temperature: 36.5, systolic: 118, diastolic: 77, sleep: 7.3, stress: 3, exercise: 46, radiation: 0.34, symptoms: 'Ninguno' },
]

export function simulatedRecord(date = new Date().toISOString().slice(0, 10)) {
  const random = (min, max, decimals = 0) => Number((min + Math.random() * (max - min)).toFixed(decimals))
  return {
    date,
    heartRate: random(64, 88), oxygen: random(95, 99), temperature: random(36.2, 37.2, 1),
    systolic: random(108, 130), diastolic: random(70, 86), sleep: random(5.8, 8.5, 1),
    stress: random(1, 7), exercise: random(20, 65), radiation: random(0.25, 0.48, 2), symptoms: 'Ninguno',
  }
}
