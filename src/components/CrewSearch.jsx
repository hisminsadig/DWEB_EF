import { useEffect, useMemo, useRef, useState } from 'react'

const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export default function CrewSearch({ crew, selected, onSelect }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const boxRef = useRef(null)

  const results = useMemo(() => {
    const term = normalize(query.trim())
    if (!term) return crew
    return crew.filter(member => [member.name, member.role, member.id]
      .some(value => normalize(value).includes(term)))
  }, [crew, query])

  useEffect(() => { setHighlight(0) }, [query])

  useEffect(() => {
    function handlePointer(event) {
      if (!boxRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    return () => document.removeEventListener('mousedown', handlePointer)
  }, [])

  function select(member) {
    if (!member) return
    onSelect(member)
    setQuery('')
    setOpen(false)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) { setOpen(true); return }
      setHighlight(index => Math.min(index + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlight(index => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      select(results[highlight])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return <div className="crew-search" ref={boxRef} role="search">
    <div className={`crew-search-field ${open ? 'is-open' : ''}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.2 4.2" />
      </svg>
      <input
        type="search"
        value={query}
        onChange={event => { setQuery(event.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Buscar integrante por nombre…"
        aria-label="Buscar integrante de la tripulación"
        autoComplete="off"
      />
      {query && <button type="button" className="crew-search-clear" aria-label="Limpiar búsqueda" onClick={() => { setQuery(''); setOpen(false) }}>×</button>}
    </div>
    <p className="crew-search-current">
      <span>{selected.initials}</span>
      Viendo datos de <strong>{selected.name}</strong>
    </p>
    {open && <div className="crew-search-results">
      {results.length ? results.map((member, index) => (
        <button
          type="button"
          key={member.id}
          className={`crew-search-option ${member.id === selected.id ? 'is-selected' : ''} ${index === highlight ? 'is-active' : ''}`}
          onMouseEnter={() => setHighlight(index)}
          onClick={() => select(member)}
        >
          <span className="crew-search-avatar">{member.initials}</span>
          <span className="crew-search-copy"><strong>{member.name}</strong><small>{member.id} · {member.role}</small></span>
          <span className={`crew-search-dot ${member.healthStatus || 'no-data'}`} aria-label={member.healthStatus === 'attention' ? 'Requiere atención' : member.healthStatus === 'stable' ? 'Estado estable' : 'Sin registros'} />
        </button>
      )) : <p className="crew-search-empty">Sin coincidencias para “{query}”.</p>}
    </div>}
  </div>
}
