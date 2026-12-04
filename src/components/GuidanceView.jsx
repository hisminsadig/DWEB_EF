import { useEffect, useRef, useState } from 'react'
import { guidanceApi } from '../api/apiService'

const labels = { high:'Atención prioritaria', medium:'Seguimiento', low:'Bienestar' }
const welcomeEs = 'Hola. Puedo explicarte tus registros recientes y darte orientación preventiva. No realizo diagnósticos ni receto medicamentos. ¿Qué deseas consultar?'
const welcomeEn = 'Hello. I can explain your recent records and provide preventive guidance. I do not diagnose or prescribe medication. What would you like to ask?'

function FindingDetail({ item }) {
  return <section className={`guidance-detail ${item.severity}`}><header><div><small>{labels[item.severity]} · {new Date(`${item.date}T12:00:00`).toLocaleDateString('es-PE')}</small><h2>{item.title}</h2><p>{item.crewName}</p></div></header><div className="guidance-modal-findings">{item.findings.map((finding,index)=><article key={`${finding.indicator}-${index}`}><header><strong>{finding.indicator}</strong><b>{finding.value}</b></header><p>{finding.explanation}</p><h3>Qué puedes hacer ahora</h3><ul>{finding.actions.map(action=><li key={action}>{action}</li>)}</ul><div className="guidance-escalation"><strong>Cuándo pedir ayuda</strong><span>{finding.escalation}</span></div></article>)}</div><p className="guidance-disclaimer">Orientación preventiva. No reemplaza la evaluación ni el protocolo médico de la misión.</p></section>
}

export default function GuidanceView({ embedded = false, crewMember, language = 'es' }) {
  const en = language === 'en'
  const [items,setItems]=useState([]),[selected,setSelected]=useState(null),[error,setError]=useState('')
  const [messages,setMessages]=useState([{role:'assistant',text:language==='en'?welcomeEn:welcomeEs}]),[question,setQuestion]=useState(''),[sending,setSending]=useState(false)
  useEffect(()=>setMessages(current=>current.length===1&&current[0].role==='assistant'?[{role:'assistant',text:en?welcomeEn:welcomeEs}]:current),[en])
  const chatEnd=useRef(null)
  useEffect(()=>{guidanceApi.list().then(setItems).catch(reason=>setError(reason.message))},[])
  useEffect(()=>{chatEnd.current?.scrollIntoView({behavior:'smooth'})},[messages,sending])
  async function open(item){try{const saved=item.readAt?item:await guidanceApi.markRead(item.id);setItems(current=>current.map(value=>value.id===saved.id?saved:value));setSelected(saved)}catch(reason){setError(reason.message)}}
  async function send(event){event.preventDefault();const text=question.trim();if(!text||sending)return;setQuestion('');setMessages(current=>[...current,{role:'user',text}]);setSending(true);try{const result=await guidanceApi.chat(text,crewMember?.id,language);setMessages(current=>[...current,{role:'assistant',text:result.answer,notice:result.notice}])}catch(reason){setMessages(current=>[...current,{role:'assistant',text:en?`I could not respond right now: ${reason.message}`:`No pude responder en este momento: ${reason.message}`}])}finally{setSending(false)}}
  function sendWithKeyboard(event){if(event.key==='Enter'&&event.ctrlKey){event.preventDefault();event.currentTarget.form?.requestSubmit()}}
  return <>
    {!embedded&&<header className="page-header"><div><p className="eyebrow">{en?'PREVENTIVE ASSISTANT':'ASISTENTE PREVENTIVO'}</p><h1>{en?'Health guidance':'Orientación de salud'}</h1><p>{en?'Review your records and chat with WallkiHealth to understand preventive actions you can take.':'Consulta tus registros y conversa con WallkiHealth para comprender qué acciones preventivas puedes realizar.'}</p></div></header>}
    {embedded&&<section className="panel-title guidance-embedded-title"><div><p className="eyebrow">MEMORIA DE BIENESTAR</p><h2>Notificaciones de salud</h2><p>Revisa las recomendaciones generadas a partir de tus registros.</p></div></section>}
    {error&&<div className="user-message error">{error}<button onClick={()=>setError('')}>×</button></div>}
    {!embedded&&<section className="health-chat panel"><div className="health-chat-head"><span>✦</span><div><h2>Asistente WallkiHealth</h2><p>{crewMember?.name?`Contexto actual: ${crewMember.name}`:'Orientación preventiva con datos anonimizados'}</p></div><b>IA + reglas verificadas</b></div><div className="health-chat-messages">{messages.map((message,index)=><article key={index} className={`chat-message ${message.role}`}><span>{message.role==='assistant'?'W':'T'}</span><div><p>{message.text}</p>{message.notice&&<small>{message.notice}</small>}</div></article>)}{sending&&<div className="chat-typing">WallkiHealth está analizando…</div>}<div ref={chatEnd}/></div><form className="health-chat-form" onSubmit={send}><textarea value={question} onChange={event=>setQuestion(event.target.value)} onKeyDown={sendWithKeyboard} maxLength="600" rows="2" placeholder="Escribe tu consulta · Ctrl + Enter para enviar"/><button className="primary-btn" disabled={sending||!question.trim()}>Enviar</button></form><p className="guidance-disclaimer">No compartimos nombre ni correo con la IA. Este asistente no diagnostica ni prescribe medicamentos.</p></section>}
    <section className="guidance-list-heading"><h2>Recomendaciones almacenadas</h2><p>Puedes abrirlas nuevamente cuando lo necesites.</p></section>
    <section className="guidance-list">{items.length?items.map(item=><button type="button" key={item.id} className={`guidance-card ${item.severity} ${item.readAt?'read':'unread'} ${selected?.id===item.id?'active':''}`} onClick={()=>open(item)}><span className="guidance-card-icon">{item.severity==='high'?'!':'✦'}</span><div><small>{labels[item.severity]} · {new Date(`${item.date}T12:00:00`).toLocaleDateString('es-PE')}</small><h2>{item.title}</h2><p>{item.crewName} · {item.findings.map(value=>value.indicator).join(', ')}</p></div><b>{item.readAt?'Ver nuevamente':'Nueva'}</b></button>):<div className="panel empty-state"><strong>No hay recomendaciones almacenadas.</strong><p>Se crearán automáticamente cuando un registro necesite orientación.</p></div>}</section>
    {selected&&<FindingDetail item={selected}/>} 
  </>
}
