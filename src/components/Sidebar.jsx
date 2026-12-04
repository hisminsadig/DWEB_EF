import NavIcon from './NavIcon'

const navItems = [
  { id: 'dashboard', label: 'Resumen' },
  { id: 'register', label: 'Registro diario' },
  { id: 'care', label: 'Atención y seguimiento' },
  { id: 'history', label: 'Historial' },
  { id: 'guidance', label: 'Orientación' },
  { id: 'risks', label: 'Riesgos espaciales' },
  { id: 'crew', label: 'Tripulación' },
  { id: 'settings', label: 'Configuración' },
  { id: 'users', label: 'Usuarios' },
]

const roleAccess = {
  admin: ['dashboard','register','care','history','guidance','risks','crew','settings','users'],
  doctor: ['dashboard','care','history','guidance','risks','crew','users'],
  astronaut: ['dashboard','history','guidance','risks'],
}

export default function Sidebar({ view, setView, currentUser, mobileOpen, closeMobile, collapsed, institution, onboarding = false, language = 'es' }) {
  const visibleItems = navItems.filter(item => onboarding ? item.id === 'register' : (roleAccess[currentUser.role] || roleAccess.astronaut).includes(item.id))
  const configIds = ['settings','users']
  const mainItems = visibleItems.filter(item => !configIds.includes(item.id))
  const userItems = visibleItems.filter(item => configIds.includes(item.id))
  const englishLabels = { dashboard:'Overview', register:'Daily log', care:'Medical care', history:'Health history', guidance:'Health guidance', risks:'Spaceflight risks', crew:'Crew', settings:'Settings', users:'Users' }
  const renderItem = item => <button key={item.id} className={view === item.id ? 'nav-item active' : 'nav-item'} onClick={() => { setView(item.id); closeMobile() }}>
    <span className="nav-icon"><NavIcon name={item.id}/></span><b className="nav-text">{language === 'en' ? englishLabels[item.id] : item.label}</b>{item.id === 'register' && <i>{language === 'en' ? 'TODAY' : 'HOY'}</i>}
  </button>
  return <aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''} ${collapsed ? 'collapsed' : ''}`}>
    <div className="sidebar-brand">
      <div className="sidebar-institution-brand">
        <img className="sidebar-institution-logo" src={institution.logo} alt={institution.university}/>
        <strong>WallkiHealth</strong>
      </div>
      <button className="close-menu" onClick={closeMobile}>×</button>
    </div>
    <nav>
      <p className="nav-label">{language === 'en' ? 'Main menu' : 'Menú principal'}</p>
      {mainItems.map(renderItem)}
      {userItems.length > 0 && <div className="nav-user-section">
        <p className="nav-label">{language === 'en' ? 'Settings' : 'Configuración'}</p>
        {userItems.map(renderItem)}
      </div>}
    </nav>
    <div className="sidebar-bottom">
      <div className="mission-card"><span className="signal-dot"/><div><small>{language === 'en' ? 'Medical connection' : 'Conexión médica'}</small><strong>{language === 'en' ? 'Secure channel active' : 'Canal seguro activo'}</strong></div></div>
    </div>
  </aside>
}
