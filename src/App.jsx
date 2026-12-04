import { useEffect, useState } from 'react'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import DailyForm from './components/DailyForm'
import HistoryView from './components/HistoryView'
import CrewView from './components/CrewView'
import Toast from './components/Toast'
import LoginScreen from './components/LoginScreen'
import UserManagement from './components/UserManagement'
import MedicalCareView from './components/MedicalCareView'
import SettingsView from './components/SettingsView'
import PasswordChangeScreen from './components/PasswordChangeScreen'
import GuidanceView from './components/GuidanceView'
import GuidanceModal from './components/GuidanceModal'
import SpaceRiskGuide from './components/SpaceRiskGuide'
import { guidanceApi } from './api/apiService'
import { crew } from './data/healthData'
import { analyzeRecord, analyzeRecords } from './health/analyzer'
import { authenticate, authenticateWithGoogle, closeSession, getSession, getUsers, validateSession } from './auth/authService'
import { crewApi, institutionApi, migrateLocalData, recordsApi } from './api/apiService'
import { translateEnglish } from './i18n'

const defaultInstitution = { project: 'Proyecto académico', university: 'Universidad Privada de Trujillo', logo: '/uprit.png', googleRegistrationLimit: 3, registrationContactEmail: 'ivanmoyahuaytan@gmail.com' }
const demoRecordsByCrew = [
  ...[
    { heartRate:72, oxygen:98, temperature:36.5, systolic:118, diastolic:77, sleep:7.3, stress:3, exercise:46, radiation:0.34, symptoms:'Ninguno' },
    { heartRate:71, oxygen:98, temperature:36.6, systolic:117, diastolic:76, sleep:7.8, stress:2, exercise:42, radiation:0.32, symptoms:'Ninguno' },
    { heartRate:73, oxygen:97, temperature:36.5, systolic:119, diastolic:78, sleep:7.5, stress:3, exercise:48, radiation:0.35, symptoms:'Ninguno' },
    { heartRate:70, oxygen:98, temperature:36.4, systolic:116, diastolic:75, sleep:8, stress:2, exercise:50, radiation:0.33, symptoms:'Ninguno' },
    { heartRate:72, oxygen:98, temperature:36.5, systolic:118, diastolic:77, sleep:7.6, stress:3, exercise:45, radiation:0.34, symptoms:'Ninguno' },
  ].map((record,index)=>({...record,date:`2026-11-${String(index+11).padStart(2,'0')}`,_crewId:'AV-01',_crewName:'Valentina Ríos'})),
  ...[
    { heartRate:76, oxygen:97, temperature:36.7, systolic:124, diastolic:82, sleep:6.5, stress:5, exercise:32, radiation:0.38, symptoms:'Fatiga leve' },
    { heartRate:82, oxygen:96, temperature:37.1, systolic:132, diastolic:86, sleep:5.8, stress:6, exercise:25, radiation:0.41, symptoms:'Dolor de cabeza leve' },
    { heartRate:88, oxygen:94, temperature:37.6, systolic:142, diastolic:92, sleep:5.5, stress:7, exercise:18, radiation:0.43, symptoms:'Fatiga y dolor de cabeza' },
    { heartRate:91, oxygen:93, temperature:37.7, systolic:145, diastolic:94, sleep:5.2, stress:8, exercise:12, radiation:0.46, symptoms:'Fatiga persistente y mareo leve' },
    { heartRate:86, oxygen:94, temperature:37.4, systolic:140, diastolic:90, sleep:5.9, stress:7, exercise:20, radiation:0.44, symptoms:'Continúa con fatiga; en seguimiento médico' },
  ].map((record,index)=>({...record,date:`2026-11-${String(index+11).padStart(2,'0')}`,_crewId:'AV-02',_crewName:'Daniel Okafor'})),
]

export default function App() {
  const [view, setView] = useState('dashboard')
  const [currentUser, setCurrentUser] = useState(() => getSession())
  const [records, setRecords] = useState(demoRecordsByCrew)
  const [selectedCrew, setSelectedCrew] = useState(crew[0])
  const [crewMembers, setCrewMembers] = useState(crew)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [theme, setTheme] = useState(() => localStorage.getItem('wallkihealth-theme') || localStorage.getItem('astrovital-theme') || 'dark')
  const [language, setLanguage] = useState(() => localStorage.getItem('wallkihealth-language') || 'es')
  useEffect(()=>{
    const originalText=new WeakMap(), originalAttributes=new WeakMap()
    const translateNode=node=>{
      if(node.nodeType===Node.TEXT_NODE){
        if(!originalText.has(node)) originalText.set(node,node.nodeValue)
        const translated=language==='en'?translateEnglish(originalText.get(node)):originalText.get(node)
        if(node.nodeValue!==translated) node.nodeValue=translated
      } else if(node.nodeType===Node.ELEMENT_NODE){
        for(const attr of ['placeholder','aria-label','title']) if(node.hasAttribute(attr)){
          let values=originalAttributes.get(node); if(!values){values={};originalAttributes.set(node,values)}
          if(!(attr in values)) values[attr]=node.getAttribute(attr)
          node.setAttribute(attr,language==='en'?translateEnglish(values[attr]):values[attr])
        }
        node.childNodes.forEach(translateNode)
      }
    }
    const root=document.querySelector('.app-shell')||document.querySelector('.simple-login-page')
    if(!root)return
    translateNode(root)
    const observer=new MutationObserver(records=>records.forEach(record=>{
      if(record.type==='childList') record.addedNodes.forEach(translateNode)
      else if(record.type==='characterData') translateNode(record.target)
    }))
    observer.observe(root,{subtree:true,childList:true,characterData:true})
    return ()=>observer.disconnect()
  },[language,currentUser])
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => (localStorage.getItem('wallkihealth-sidebar') || localStorage.getItem('astrovital-sidebar')) === 'collapsed')
  const [institution, setInstitution] = useState(defaultInstitution)
  const [recordUsers, setRecordUsers] = useState([])
  const [guidancePopup, setGuidancePopup] = useState(null)

  async function loadWorkspace(session) {
    let savedRecords = await recordsApi.list()
    if (!savedRecords.length && session.role === 'admin') {
      for (const record of demoRecordsByCrew) await recordsApi.save(record)
      savedRecords = await recordsApi.list()
    }
    const [savedInstitution, users, savedCrew, savedGuidance] = await Promise.all([
      institutionApi.get(),
      session.role === 'admin' ? getUsers() : Promise.resolve([]),
      crewApi.list(),
      guidanceApi.list(),
    ])
    setRecords(savedRecords)
    setInstitution(savedInstitution)
    setRecordUsers(users)
    setCrewMembers(savedCrew)
    const pendingGuidance = savedGuidance.find(item => !item.readAt)
    if (pendingGuidance) setGuidancePopup(pendingGuidance)
    setSelectedCrew(current => {
      const ownCrew = session.role === 'astronaut' ? savedCrew.find(member => member.id === session.crewId || member.name.toLowerCase() === session.name.toLowerCase()) : null
      return ownCrew || savedCrew.find(member => member.id === current?.id) || savedCrew[0] || current
    })
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('wallkihealth-theme', theme)
  }, [theme])
  useEffect(() => { localStorage.setItem('wallkihealth-sidebar', sidebarCollapsed ? 'collapsed' : 'expanded') }, [sidebarCollapsed])
  useEffect(() => {
    let active = true
    institutionApi.getPublic()
      .then(saved => { if (active) setInstitution(current => ({ ...current, ...saved })) })
      .catch(() => {})
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!currentUser) return
    let active = true
    async function restore() {
      const session = await validateSession()
      if (!active) return
      if (!session) { setCurrentUser(null); return }
      setCurrentUser(session)
      if (session.mustChangePassword) return
      try {
        await migrateLocalData(session.id)
        await loadWorkspace(session)
      } catch (error) {
        if (active) setToast(error.message)
      }
    }
    restore()
    return () => { active = false }
  }, [])
  useEffect(() => {
    function closeMenus(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return
      if (event.type === 'click' && event.target instanceof Element && event.target.closest('.backend-user-menu')) return
      document.querySelectorAll('.backend-user-menu[open]').forEach(menu => menu.removeAttribute('open'))
    }
    document.addEventListener('click', closeMenus)
    document.addEventListener('keydown', closeMenus)
    return () => {
      document.removeEventListener('click', closeMenus)
      document.removeEventListener('keydown', closeMenus)
    }
  }, [])

  async function saveRecord(record, recordId) {
    let saved
    try { saved = recordId ? await recordsApi.update(recordId, record) : await recordsApi.save(record) }
    catch (error) { setToast(error.message); return null }
    const findings = analyzeRecord(saved)
    const guidance = saved._guidance
    const { _guidance, ...storedRecord } = saved
    setRecords(current => [...current.filter(item => item._recordId !== storedRecord._recordId), storedRecord].sort((a,b) => a.date.localeCompare(b.date)))
    if (guidance) setGuidancePopup(guidance)
    setToast(findings.length ? `Se detectaron ${findings.length} observaciones para seguimiento.` : 'Todos los valores se encuentran dentro del rango esperado.')
    setTimeout(() => setToast(''), 4500)
    return storedRecord
  }

  async function closeGuidance(){
    if(guidancePopup?.id){try{await guidanceApi.markRead(guidancePopup.id)}catch{} }
    setGuidancePopup(null)
  }
  async function openGuidance(){ await closeGuidance(); setView('guidance') }

  async function deleteRecord(recordId) {
    try {
      await recordsApi.remove(recordId)
      setRecords(current => current.filter(item => item._recordId !== recordId))
      setToast('Registro eliminado correctamente.')
      setTimeout(() => setToast(''), 3500)
    } catch (error) { setToast(error.message) }
  }

  async function saveCrewMember(member, editingId) {
    try {
      const saved = editingId ? await crewApi.update(editingId, member) : await crewApi.create(member)
      setCrewMembers(current => [...current.filter(item => item.id !== saved.id), saved].sort((a,b)=>a.id.localeCompare(b.id)))
      setSelectedCrew(current => current?.id === saved.id ? saved : current)
      setRecords(await recordsApi.list())
      setToast(editingId ? 'Tripulante actualizado correctamente.' : 'Tripulante registrado correctamente.')
      return saved
    } catch (error) { setToast(error.message); return null }
  }

  async function deleteCrewMember(id) {
    try {
      await crewApi.remove(id)
      const refreshedCrew = await crewApi.list()
      setCrewMembers(refreshedCrew)
      setSelectedCrew(selected => selected?.id === id ? refreshedCrew[0] : selected)
      setRecords(await recordsApi.list())
      setToast('Tripulante eliminado correctamente.')
    } catch (error) {
      if (/no encontrado|not found/i.test(error.message)) {
        try {
          const refreshedCrew = await crewApi.list()
          setCrewMembers(refreshedCrew)
          setSelectedCrew(selected => selected?.id === id ? refreshedCrew[0] : selected)
          setRecords(await recordsApi.list())
          setToast('La lista se sincronizó; el tripulante ya no estaba registrado.')
          return
        } catch {}
      }
      setToast(error.message)
    }
  }

  async function login(email,password){
    const session=await authenticate(email,password)
    setCurrentUser(session)
    if(session.mustChangePassword)return
    await migrateLocalData(session.id)
    await loadWorkspace(session)
    setView(session.role === 'admin' ? 'users' : 'dashboard')
  }

  async function googleLogin(credential, invitationToken){
    const session=await authenticateWithGoogle(credential, invitationToken)
    setCurrentUser(session)
    await migrateLocalData(session.id)
    await loadWorkspace(session)
    if(invitationToken) window.history.replaceState({}, '', window.location.pathname)
    setView(session.role === 'admin' ? 'users' : 'dashboard')
  }

  async function passwordChanged(session){
    setCurrentUser(session)
    await migrateLocalData(session.id)
    await loadWorkspace(session)
    setView(session.role === 'admin' ? 'users' : 'dashboard')
  }

  async function logout(){ await closeSession(); setCurrentUser(null); setView('dashboard'); setMobileOpen(false) }

  const toggleTheme=()=>setTheme(value => value === 'dark' ? 'light' : 'dark')
  const changeLanguage=value=>{localStorage.setItem('wallkihealth-language',value);setLanguage(value)}
  const saveInstitution=async value=>{ const saved=await institutionApi.save(value); setInstitution(saved); return saved }

  if(!currentUser) return <LoginScreen onLogin={login} onGoogleLogin={googleLogin} theme={theme} onToggleTheme={toggleTheme} projectName={institution.project} language={language}/>
  if(currentUser.mustChangePassword) return <PasswordChangeScreen user={currentUser} onComplete={passwordChanged} onLogout={logout}/>

  const displayRole=currentUser.role
  const healthRecordsByCrew=records.reduce((grouped,record)=>{if(record._crewId)(grouped[record._crewId]||=[]).push(record);return grouped},{})
  const crewWithHealthStatus=crewMembers.map(member=>{
    const memberRecords=healthRecordsByCrew[member.id] || []
    const memberAlerts=analyzeRecords(memberRecords)
    const requiresAttention=memberAlerts.some(alert=>alert.severity==='medium'||alert.severity==='high')
    return {...member,healthStatus:memberRecords.length?(requiresAttention?'attention':'stable'):'no-data'}
  })
  const dashboardRecords=healthRecordsByCrew[selectedCrew?.id] || []
  const dashboardAlerts=analyzeRecords(dashboardRecords)
  const ownRecords=currentUser.crewId ? (healthRecordsByCrew[currentUser.crewId] || []) : []
  const onboarding=false
  const backendTitles=language==='en'?{dashboard:'Mission medical center',register:'Health registration',care:'Medical care and follow-up',history:'Clinical history',guidance:'Health guidance',risks:'Spaceflight risks',crew:'Crew',settings:'Settings',users:'User administration'}:{dashboard:'Centro médico de misión',register:'Registro de salud',care:'Atención y seguimiento',history:'Historial clínico',guidance:'Orientación de salud',risks:'Riesgos espaciales',crew:'Tripulación',settings:'Configuración',users:'Administración'}
  const backendRole=language==='en'?(currentUser.role==='admin'?'WallkiHealth Administrator':currentUser.role==='doctor'?'Mission physician':'Crew member'):(currentUser.role === 'admin' ? 'Administrador WallkiHealth' : currentUser.role === 'doctor' ? 'Médico de misión' : 'Tripulante')
  const userInitials=currentUser.name.split(' ').map(part=>part[0]).slice(0,2).join('')

  return <div className={`app-shell template-backend ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
    <Sidebar view={onboarding ? 'register' : view} setView={setView} currentUser={currentUser} mobileOpen={mobileOpen} closeMobile={() => setMobileOpen(false)} collapsed={sidebarCollapsed} institution={institution} onboarding={onboarding} language={language} />
    {mobileOpen && <button className="mobile-overlay" aria-label="Cerrar menú" onClick={() => setMobileOpen(false)}/>} 
    <main className="main-content">
      <header className="backend-topbar">
        <button onClick={() => window.innerWidth <= 880 ? setMobileOpen(true) : setSidebarCollapsed(value => !value)} aria-label="Alternar menú">☰</button>
        <div className="backend-topbar-title"><strong>{onboarding ? 'Evaluación médica inicial' : (backendTitles[view] || 'WallkiHealth')}</strong><span>{backendRole}</span></div>
        <details className="backend-user-menu">
          <summary className="backend-institution" aria-label="Menú de sesión">
            <img src={institution.logo} alt={institution.university}/>
            <div className="institution-copy"><small>{institution.project}</small><strong>{institution.university}</strong></div>
            <span className="backend-user-avatar">{userInitials}</span>
            <span className="backend-user-caret" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m8 10 4 4 4-4"/></svg></span>
          </summary>
          <div className="backend-user-dropdown">
            <div className="backend-user-summary">
              <span>{userInitials}</span>
              <div><strong>{currentUser.name}</strong><small>{backendRole}</small></div>
            </div>
          <button type="button" className="backend-logout" onClick={logout}>{language==='en'?'Sign out':'Cerrar sesión'}</button>
          </div>
        </details>
      </header>
      <div className={`content-inner ${view === 'dashboard' ? 'dashboard-content' : ''}`}>
        {onboarding ? <DailyForm records={ownRecords} onSave={saveRecord} onDelete={deleteRecord} onCancel={() => {}} onComplete={() => setView('dashboard')} currentUser={currentUser} crew={crewMembers} initialAssessment/> : <>
          {view === 'dashboard' && <Dashboard records={dashboardRecords} alerts={dashboardAlerts} role={displayRole} selectedCrew={selectedCrew} crew={crewWithHealthStatus} onSelectCrew={setSelectedCrew} language={language}/>} 
          {view === 'register' && <DailyForm records={records} onSave={saveRecord} onDelete={deleteRecord} onCancel={() => setView('dashboard')} currentUser={currentUser} crew={crewMembers} language={language}/>} 
          {view === 'care' && <MedicalCareView crew={crewMembers} currentUser={currentUser} language={language}/>} 
          {view === 'history' && <HistoryView records={['admin','doctor'].includes(currentUser.role)?records:ownRecords} crewMember={selectedCrew} crew={crewMembers} canBrowseCrew={['admin','doctor'].includes(currentUser.role)} onSelectCrew={setSelectedCrew} language={language}/>} 
          {view === 'guidance' && <GuidanceView crewMember={selectedCrew} language={language}/>} 
          {view === 'risks' && <SpaceRiskGuide/>}
          {view === 'crew' && <CrewView crew={crewMembers} selected={selectedCrew} healthRecords={healthRecordsByCrew} setSelected={(member) => { setSelectedCrew(member); setView('dashboard') }} currentUser={currentUser} onSave={saveCrewMember} onDelete={deleteCrewMember}/>} 
          {view === 'settings' && currentUser.role === 'admin' && <SettingsView institution={institution} onSave={saveInstitution} language={language} onLanguageChange={changeLanguage}/>} 
          {view === 'users' && ['admin','doctor'].includes(currentUser.role) && <UserManagement currentUser={currentUser}/>} 
        </>}
      </div>
    </main>
    <Toast message={toast} onClose={()=>setToast('')}/>
    <GuidanceModal item={guidancePopup} onClose={closeGuidance} onOpen={openGuidance}/>
  </div>
}
