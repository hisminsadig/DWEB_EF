import { useEffect, useMemo, useState } from 'react'
import { analyzeRecord, healthScore, healthStatus } from '../health/analyzer'

const PAGE_SIZES = [10, 25, 50]

const formatDate = date => new Date(`${date}T12:00:00`).toLocaleDateString('es-PE', {
  day: '2-digit', month: 'short', year: 'numeric',
})

export default function RecentRecords({ records, currentUser, onEdit, onDelete }) {
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(1)
  const [pendingDelete, setPendingDelete] = useState(null)

  const ordered = useMemo(() => [...records].reverse(), [records])
  const totalPages = Math.max(1, Math.ceil(ordered.length / pageSize))

  useEffect(() => { setPage(1) }, [pageSize, records.length])

  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * pageSize
  const rows = ordered.slice(start, start + pageSize)
  const from = ordered.length ? start + 1 : 0
  const to = Math.min(start + pageSize, ordered.length)
  const isAdmin = currentUser.role === 'admin'
  const canEdit = isAdmin || currentUser.role === 'astronaut'

  async function remove() {
    await onDelete(pendingDelete._recordId)
    setPendingDelete(null)
  }

  return <section className="panel table-panel dashboard-records">
    <div className="panel-title">
      <div>
        <h2>Registros recientes</h2>
        <p>Últimas mediciones guardadas en este dispositivo.</p>
      </div>
    </div>
    <div className="table-scroll">
      <table>
        <thead>
          <tr>{isAdmin&&<th>Tripulante</th>}<th>Fecha</th><th>Ritmo</th><th>SpO₂</th><th>Temperatura</th><th>Presión</th><th>Sueño</th><th>Estado</th>{canEdit&&<th>Acciones</th>}</tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((record, index) => {
            const status = healthStatus(healthScore(record), analyzeRecord(record))
            return <tr key={`${record.date}-${start + index}`}>
              {isAdmin&&<td><strong>{record._crewName}</strong><small className="record-owner-email">{record._crewId}</small></td>}
              <td><strong>{formatDate(record.date)}</strong></td>
              <td>{record.heartRate} <small>bpm</small></td>
              <td>{record.oxygen}%</td>
              <td>{record.temperature} °C</td>
              <td>{record.systolic}/{record.diastolic}</td>
              <td>{record.sleep} h</td>
              <td><span className={`status-pill ${status.tone}`}>● {status.label}</span></td>
              {canEdit&&<td><div className="record-actions"><button type="button" onClick={()=>onEdit(record)}>Editar</button>{isAdmin&&<button type="button" className="danger" onClick={()=>setPendingDelete(record)}>Eliminar</button>}</div></td>}
            </tr>
          }) : <tr><td colSpan={isAdmin?9:canEdit?8:7} className="table-empty">Aún no hay registros guardados.</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="table-footer">
      <p className="table-footer-info">Mostrando <strong>{from}–{to}</strong> de <strong>{ordered.length}</strong> registros</p>
      <div className="table-footer-controls">
        <label className="table-page-size">
          Filas por página
          <select value={pageSize} onChange={event => setPageSize(Number(event.target.value))} aria-label="Filas por página">
            {PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <div className="table-pager">
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Anterior</button>
          <span>Página {currentPage} de {totalPages}</span>
          <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
        </div>
      </div>
    </div>
    {pendingDelete&&<div className="record-confirm-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setPendingDelete(null)}}>
      <section className="record-confirm" role="dialog" aria-modal="true" aria-labelledby="record-confirm-title">
        <span className="record-confirm-icon">!</span>
        <div className="record-confirm-copy"><p>ELIMINAR REGISTRO</p><h2 id="record-confirm-title">¿Confirmas esta eliminación?</h2><span>Se eliminará el registro del <strong>{formatDate(pendingDelete.date)}</strong> perteneciente a <strong>{pendingDelete._crewName}</strong>. Esta acción no se puede deshacer.</span></div>
        <div className="record-confirm-actions"><button type="button" onClick={()=>setPendingDelete(null)}>Cancelar</button><button type="button" className="danger" onClick={remove}>Eliminar registro</button></div>
      </section>
    </div>}
  </section>
}
