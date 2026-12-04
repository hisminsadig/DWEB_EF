import { useEffect, useState } from 'react'
import { createInvitation, deleteInvitation, getInvitations, revokeInvitation, updateInvitation } from '../auth/authService'

const labels = { pending: 'Vigente', used: 'Utilizada', expired: 'Vencida', revoked: 'Cancelada' }

export default function InvitationPanel() {
  const [items, setItems] = useState([])
  const [durationHours, setDurationHours] = useState(24)
  const [editing, setEditing] = useState(null)
  const [createdLink, setCreatedLink] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pendingAction, setPendingAction] = useState(null)

  useEffect(() => { getInvitations().then(setItems).catch(reason => setError(reason.message)) }, [])

  const submit = async event => {
    event.preventDefault(); setError(''); setMessage(''); setCreatedLink('')
    try {
      const result = await createInvitation({ durationHours })
      const link = `${window.location.origin}/?invite=${encodeURIComponent(result.token)}`
      setCreatedLink(link); setItems(current => [result.invitation, ...current])
      setMessage('Invitación creada. El enlace solo se muestra en este momento.')
    } catch (reason) { setError(reason.message) }
  }

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(createdLink); setMessage('Enlace copiado al portapapeles.') }
    catch { setError('No se pudo copiar automáticamente. Selecciona el enlace y cópialo manualmente.') }
  }

  const saveEdit = async () => {
    setError(''); setMessage('')
    try {
      const saved = await updateInvitation(editing.id, { durationHours: editing.durationHours })
      setItems(current => current.map(item => item.id === saved.id ? saved : item)); setEditing(null)
      setMessage('Invitación actualizada y habilitada nuevamente.')
    } catch (reason) { setError(reason.message) }
  }

  const revoke = async item => {
    const remove = item.status === 'used' || item.status === 'revoked'
    setPendingAction({ item, remove })
  }

  const confirmAction = async () => {
    if (!pendingAction) return
    const { item, remove } = pendingAction
    setError(''); setMessage('')
    try {
      const updated = remove ? await deleteInvitation(item.id) : await revokeInvitation(item.id)
      setItems(updated)
      setPendingAction(null)
      setMessage(remove ? 'Invitación eliminada definitivamente. Las cuentas creadas conservan su acceso.' : 'Invitación cancelada correctamente.')
    }
    catch (reason) { setError(reason.message) }
  }

  return <><section className="panel invitation-panel">
    <div className="panel-title"><div><p className="eyebrow">ACCESO CONTROLADO</p><h2>Invitaciones de tripulación</h2><p>Cada enlace permite que una cuenta Google, Gmail o corporativa se una una sola vez.</p></div></div>
    {(message || error) && <div className={error ? 'user-message error' : 'user-message'}>{error || message}<button onClick={() => { setMessage(''); setError('') }}>×</button></div>}
    <form className="invitation-create" onSubmit={submit}>
      <label>Vigencia<select value={durationHours} onChange={event => setDurationHours(Number(event.target.value))}><option value="1">1 hora</option><option value="6">6 horas</option><option value="24">24 horas</option><option value="72">3 días</option><option value="168">7 días</option><option value="720">30 días</option></select></label>
      <button className="primary-btn">Generar invitación</button>
    </form>
    {createdLink && <div className="invitation-link"><div><strong>Enlace de un solo uso</strong><input readOnly value={createdLink} onFocus={event => event.target.select()}/></div><button type="button" onClick={copyLink}>Copiar enlace</button></div>}
    <div className="table-scroll"><table className="invitation-table"><thead><tr><th>Acceso</th><th>Estado</th><th>Vence</th><th>Acciones</th></tr></thead><tbody>{items.length ? items.map(item => <tr key={item.id}>
      <td><strong>{item.status === 'used' ? (item.usedByEmail || item.email || 'Cuenta registrada') : 'Cualquier cuenta Google'}</strong>{item.status === 'used' && <small className="invitation-used-label">Utilizada por esta cuenta</small>}</td>
      <td><span className={`invitation-status ${item.status}`}>{labels[item.status]}</span></td>
      <td>{editing?.id === item.id ? <select value={editing.durationHours} onChange={event => setEditing(current => ({ ...current, durationHours: Number(event.target.value) }))}><option value="1">+1 hora</option><option value="24">+24 horas</option><option value="72">+3 días</option><option value="168">+7 días</option><option value="720">+30 días</option></select> : new Date(item.expiresAt).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'})}</td>
      <td><div className="user-actions">{editing?.id === item.id ? <><button onClick={saveEdit}>Guardar y habilitar</button><button onClick={() => setEditing(null)}>Cancelar</button></> : <><button disabled={item.status === 'used'} onClick={() => setEditing({ id:item.id, durationHours:24 })}>{item.status === 'expired' || item.status === 'revoked' ? 'Reactivar' : 'Editar vigencia'}</button><button className="danger" onClick={() => revoke(item)}>{item.status === 'used' || item.status === 'revoked' ? 'Eliminar' : 'Cancelar'}</button></>}</div></td>
    </tr>) : <tr><td colSpan="4" className="table-empty">Todavía no se han creado invitaciones.</td></tr>}</tbody></table></div>
  </section>
    {pendingAction && <div className="record-confirm-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setPendingAction(null)}}>
      <section className="record-confirm" role="dialog" aria-modal="true" aria-labelledby="invitation-confirm-title">
        <span className="record-confirm-icon">!</span>
        <div className="record-confirm-copy"><p>{pendingAction.remove ? 'ELIMINAR INVITACIÓN' : 'CANCELAR INVITACIÓN'}</p><h2 id="invitation-confirm-title">{pendingAction.remove ? '¿Eliminarla definitivamente?' : '¿Cancelar este enlace?'}</h2><span>{pendingAction.remove ? 'La invitación desaparecerá del historial. Las cuentas que ya se registraron conservarán su acceso y esta acción no modificará el límite de usuarios.' : 'El enlace dejará de aceptar nuevos registros, pero podrá reactivarse o eliminarse posteriormente.'}</span></div>
        <div className="record-confirm-actions"><button type="button" onClick={()=>setPendingAction(null)}>Volver</button><button type="button" className="danger" onClick={confirmAction}>{pendingAction.remove ? 'Eliminar invitación' : 'Cancelar enlace'}</button></div>
      </section>
    </div>}
  </>
}
