from __future__ import annotations

import base64
import hashlib
import json
import mimetypes
import os
import re
import secrets
import uuid
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from functools import wraps
from pathlib import Path

from flask import Flask, g, jsonify, request, send_from_directory
from flask_cors import CORS
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from werkzeug.security import check_password_hash, generate_password_hash

from database import BASE_DIR, connect, initialize


UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
FRONTEND_DIST = BASE_DIR.parent / "dist"
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "426896401640-qn4hd3gnd3k8ub8jepalnkdtkfvdctov.apps.googleusercontent.com")
GOOGLE_ADMIN_EMAIL = os.environ.get("GOOGLE_ADMIN_EMAIL", "his.minsa.dig@gmail.com").strip().lower()
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
try:
    DEFAULT_GOOGLE_REGISTRATION_LIMIT = max(0, int(os.environ.get("GOOGLE_REGISTRATION_LIMIT", "3")))
except ValueError:
    DEFAULT_GOOGLE_REGISTRATION_LIMIT = 3
DEFAULT_REGISTRATION_CONTACT_EMAIL = os.environ.get("REGISTRATION_CONTACT_EMAIL", "ivanmoyahuaytan@gmail.com").strip().lower()

app = Flask(__name__, static_folder=str(FRONTEND_DIST), static_url_path="")
CORS(app, resources={r"/api/*": {"origins": ["http://localhost:5174", "http://127.0.0.1:5174"]}})


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def registration_config(db):
    row = db.execute(
        "SELECT google_registration_limit,registration_contact_email FROM institution WHERE id=1"
    ).fetchone()
    if not row:
        return DEFAULT_GOOGLE_REGISTRATION_LIMIT, DEFAULT_REGISTRATION_CONTACT_EMAIL
    return max(0, int(row["google_registration_limit"])), row["registration_contact_email"] or DEFAULT_REGISTRATION_CONTACT_EMAIL


def gemini_key(db):
    row = db.execute("SELECT gemini_api_key FROM institution WHERE id=1").fetchone()
    return (row["gemini_api_key"] if row else "") or GEMINI_API_KEY


HEALTH_RANGES = {
    "heartRate": (30, 180), "oxygen": (70, 100), "temperature": (34, 42),
    "systolic": (70, 200), "diastolic": (40, 130), "sleep": (0, 14),
    "stress": (1, 10), "exercise": (0, 180), "radiation": (0, 5),
}


def validate_health_record(record):
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(record.get("date", ""))):
        return "La fecha del registro es obligatoria y debe ser válida."
    for field, (minimum, maximum) in HEALTH_RANGES.items():
        try:
            value = float(record[field])
        except (KeyError, TypeError, ValueError):
            return "Completa todos los indicadores de salud obligatorios."
        if not minimum <= value <= maximum:
            return f"El indicador {field} está fuera del rango permitido."
    return None


def health_guidance(record):
    findings = []
    def add(severity, indicator, value, explanation, actions, escalation, source):
        findings.append({"severity": severity, "indicator": indicator, "value": value, "explanation": explanation,
                         "actions": actions, "escalation": escalation, "source": source})
    oxygen, heart = float(record["oxygen"]), float(record["heartRate"])
    temperature = float(record["temperature"])
    systolic, diastolic = float(record["systolic"]), float(record["diastolic"])
    sleep, stress = float(record["sleep"]), float(record["stress"])
    radiation = float(record["radiation"])
    symptoms = str(record.get("symptoms", "")).strip()
    if oxygen < 92:
        add("high", "Oxígeno en sangre", f"{oxygen:g}%", "La lectura está claramente por debajo del rango orientativo.", ["Detén el esfuerzo y siéntate en una posición cómoda.", "Revisa que el sensor esté bien colocado y repite la medición tras unos minutos."], "Si continúa baja o hay falta de aire, confusión o coloración azulada, solicita atención inmediata.", "Orientación general de oximetría; aplicar el protocolo médico de la misión.")
    elif oxygen < 95:
        add("medium", "Oxígeno en sangre", f"{oxygen:g}%", "La lectura está por debajo del rango general esperado.", ["Descansa cinco minutos.", "Calienta la mano, comprueba el sensor y repite en el mismo dedo."], "Comunica el resultado si dos lecturas consecutivas siguen por debajo de 95% o aparecen síntomas.", "Orientación general de oximetría; comparar con la línea base individual.")
    if heart > 110 or heart < 48:
        add("high", "Frecuencia cardiaca", f"{heart:g} bpm", "El ritmo registrado en reposo está considerablemente fuera del rango orientativo.", ["Suspende la actividad y permanece en reposo.", "Repite la medición después de cinco minutos y registra cualquier síntoma."], "Solicita atención prioritaria si persiste o aparece dolor torácico, mareo, falta de aire o desmayo.", "Rango de tamizaje en reposo; requiere línea base individual.")
    elif heart > 100 or heart < 55:
        add("medium", "Frecuencia cardiaca", f"{heart:g} bpm", "El ritmo en reposo merece seguimiento.", ["Verifica que hayas descansado antes de medir.", "Hidrátate según el plan de la misión y repite la lectura."], "Solicita evaluación si se repite o se acompaña de molestias.", "Rango de tamizaje en reposo; requiere línea base individual.")
    if temperature >= 38 or temperature < 35:
        add("high", "Temperatura", f"{temperature:g} °C", "La temperatura está en un nivel que requiere confirmación y evaluación.", ["Reduce la actividad y repite con un equipo verificado.", "Mantén hidratación según el protocolo y registra síntomas asociados."], "Contacta al responsable médico si se confirma o existen escalofríos, debilidad intensa o confusión.", "Umbral general de tamizaje; aplicar el protocolo clínico de la misión.")
    elif temperature >= 37.5 or temperature < 36:
        add("medium", "Temperatura", f"{temperature:g} °C", "La temperatura se encuentra fuera del objetivo orientativo.", ["Descansa e hidrátate.", "Repite la medición en 30 minutos con el mismo método."], "Escala si aumenta, persiste o aparecen otros síntomas.", "Umbral general de tamizaje; aplicar el protocolo clínico de la misión.")
    if systolic >= 180 or diastolic >= 120:
        add("high", "Presión arterial", f"{systolic:g}/{diastolic:g} mmHg", "La lectura alcanza un umbral de hipertensión grave.", ["Permanece en reposo y repite la medición después de al menos un minuto.", "Comprueba postura, manguito y brazo apoyado antes de repetir."], "Si se confirma, contacta de inmediato al responsable médico; con dolor torácico, falta de aire, debilidad, cambios visuales o dificultad para hablar, activa la respuesta de emergencia.", "American Heart Association: lecturas superiores a 180/120 requieren atención inmediata.")
    elif systolic >= 140 or diastolic >= 90 or systolic < 90 or diastolic < 60:
        add("medium", "Presión arterial", f"{systolic:g}/{diastolic:g} mmHg", "La presión está fuera del objetivo orientativo.", ["Descansa cinco minutos sin hablar.", "Repite dos lecturas separadas por un minuto y registra el promedio."], "Solicita seguimiento si el promedio continúa alterado o aparecen síntomas.", "Orientación general; el objetivo debe personalizarse con el protocolo médico.")
    if sleep < 6:
        add("medium", "Sueño", f"{sleep:g} horas", "El descanso puede ser insuficiente para mantener rendimiento y recuperación.", ["Prioriza un periodo completo de sueño en el próximo ciclo.", "Reduce luz, ruido y estimulantes antes de dormir; mantén un horario estable."], "Solicita apoyo si se repite dos días o afecta tareas seguras.", "NIH/NHLBI recomienda generalmente 7–9 horas para adultos.")
    elif sleep < 7:
        add("low", "Sueño", f"{sleep:g} horas", "El descanso quedó ligeramente por debajo del objetivo general.", ["Mantén una rutina estable y registra la calidad del sueño.", "Reserva tiempo suficiente para dormir en el siguiente ciclo."], "Revisa la tendencia si ocurre varios días consecutivos.", "NIH/NHLBI recomienda generalmente 7–9 horas para adultos.")
    if stress >= 8:
        add("high", "Estrés percibido", f"{stress:g}/10", "El nivel informado puede afectar bienestar, concentración y seguridad.", ["Realiza una pausa segura y una rutina breve de respiración lenta.", "Comunícate con el apoyo de misión y reduce temporalmente tareas no esenciales."], "Escala inmediatamente si hay crisis emocional, desorientación o riesgo para ti o la tripulación.", "Escala subjetiva orientativa; no constituye diagnóstico.")
    elif stress >= 6:
        add("medium", "Estrés percibido", f"{stress:g}/10", "El nivel informado merece recuperación y seguimiento.", ["Haz una pausa breve, respira lentamente y registra el desencadenante.", "Prioriza descanso y conversación con una persona de apoyo."], "Solicita apoyo psicológico si persiste o interfiere con tus tareas.", "Escala subjetiva orientativa; no constituye diagnóstico.")
    if radiation > 0.5:
        add("high", "Radiación", f"{radiation:g} mSv", "La lectura supera el umbral demostrativo configurado y debe verificarse con el protocolo específico de la misión.", ["Verifica el dosímetro y registra hora y ubicación.", "Reduce exposición: sigue la indicación operativa de refugio o zona protegida y limita actividades externas."], "Notifica inmediatamente al responsable de radiación para evaluar dosis acumulada y condiciones ambientales.", "NASA utiliza monitorización continua y dosímetros; los límites reales dependen de misión, trayectoria y dosímetro.")
    elif radiation > 0.4:
        add("medium", "Radiación", f"{radiation:g} mSv", "La lectura diaria requiere revisar la tendencia y el entorno.", ["Comprueba el dosímetro y conserva la lectura.", "Revisa avisos de radiación solar y evita exposición innecesaria según el protocolo."], "Escala si la lectura aumenta o coincide con un evento de partículas solares.", "NASA Space Radiation Analysis Group: monitorización ambiental y dosimetría continua.")
    normalized = symptoms.lower()
    if normalized and normalized not in {"ninguno", "ninguna", "sin síntomas", "sin sintomas", "no"}:
        add("medium", "Síntomas informados", symptoms, "Los síntomas necesitan contexto y seguimiento, incluso si otros indicadores parecen estables.", ["Registra inicio, duración, intensidad y qué estabas haciendo.", "Vuelve a medir los signos vitales y evita tareas de riesgo mientras persistan."], "Solicita evaluación si son nuevos, intensos, empeoran o coinciden con otra alerta.", "Orientación de seguridad; los síntomas requieren valoración profesional.")
    return findings


def save_health_guidance(db, record_id, crew_id, crew_name, record):
    findings = health_guidance(record)
    db.execute("DELETE FROM health_guidance WHERE record_id=?", (record_id,))
    if not findings:
        return None
    priority = {"low": 1, "medium": 2, "high": 3}
    severity = max((item["severity"] for item in findings), key=lambda value: priority[value])
    title = "Atención prioritaria recomendada" if severity == "high" else "Recomendaciones para cuidar tu salud" if severity == "medium" else "Sugerencia de bienestar"
    timestamp = now_iso()
    item_id = str(uuid.uuid4())
    db.execute("INSERT INTO health_guidance (id,record_id,crew_id,crew_name,record_date,severity,title,findings,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
               (item_id, record_id, crew_id, crew_name, record["date"], severity, title, json.dumps(findings, ensure_ascii=False), timestamp))
    return {"id": item_id, "recordId": record_id, "crewId": crew_id, "crewName": crew_name, "date": record["date"],
            "severity": severity, "title": title, "findings": findings, "createdAt": timestamp, "readAt": None}


def serialize_guidance(row):
    return {"id": row["id"], "recordId": row["record_id"], "crewId": row["crew_id"], "crewName": row["crew_name"],
            "date": row["record_date"], "severity": row["severity"], "title": row["title"],
            "findings": json.loads(row["findings"]), "createdAt": row["created_at"], "readAt": row["read_at"]}


def serialize_user(row):
    return {
        "id": row["id"], "name": row["name"], "email": row["email"],
        "role": row["role"], "active": bool(row["active"]), "createdAt": row["created_at"],
        "mustChangePassword": bool(row["must_change_password"]),
        "authProvider": row["auth_provider"], "crewId": row["crew_id"],
        "isMaster": bool(row["is_master"]),
    }


def session_user(row, auth_method=None):
    method = auth_method or (row["session_auth_method"] if "session_auth_method" in row.keys() else "local")
    return {
        "id": row["id"], "name": row["name"], "email": row["email"], "role": row["role"],
        "mustChangePassword": bool(row["must_change_password"]), "crewId": row["crew_id"],
        "isMaster": bool(row["is_master"]),
        "canAssignAdmin": bool(row["is_master"] and method == "local"),
    }


def serialize_care(row):
    return {
        "id": row["id"], "crewId": row["crew_id"], "patientName": row["patient_name"],
        "dateTime": row["date_time"], "reason": row["reason"], "careType": row["care_type"],
        "actions": row["actions"], "professional": row["professional"], "notes": row["notes"],
        "status": row["status"], "nextReview": row["next_review"],
    }


def serialize_invitation(row):
    now = datetime.now(timezone.utc)
    expires = datetime.fromisoformat(row["expires_at"])
    status = "revoked" if row["revoked_at"] else "used" if row["used_at"] else "expired" if expires <= now else "pending"
    return {
        "id": row["id"], "email": row["email"], "createdAt": row["created_at"],
        "expiresAt": row["expires_at"], "usedAt": row["used_at"], "status": status,
        "usedByEmail": row["used_email"] if "used_email" in row.keys() else None,
    }


def serialize_crew_member(row):
    initials = "".join(part[0] for part in row["name"].split()[:2]).upper()
    return {
        "id": row["id"], "name": row["name"], "role": row["role"],
        "specialty": row["specialty"], "status": row["status"], "photo": row["photo"],
        "initials": initials, "createdAt": row["created_at"], "updatedAt": row["updated_at"],
    }


def list_users(db):
    rows = db.execute("SELECT * FROM users ORDER BY created_at").fetchall()
    return [serialize_user(row) for row in rows]


def valid_user_identifier(value):
    return bool(
        re.fullmatch(r"[a-z0-9._-]{3,80}", value)
        or re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value)
    )


def seed():
    initialize()
    users = [
        ("admin", "Administrador WallkiHealth", "admin@wallkihealth.demo", "admin", "adminmed"),
        ("astronaut", "Valentina Ríos", "valentina@wallkihealth.demo", "astronaut", "Mision2026!"),
    ]
    with connect() as db:
        for prefix, name, email, role, password in users:
            db.execute(
                "INSERT OR IGNORE INTO users (id,name,email,role,password_hash,active,created_at) VALUES (?,?,?,?,?,1,?)",
                (f"seed-{prefix}", name, email, role, generate_password_hash(password), now_iso()),
            )
        db.execute(
            "INSERT OR IGNORE INTO institution (id,project,university,logo,updated_at) VALUES (1,?,?,?,?)",
            ("Proyecto académico", "Universidad Privada de Trujillo", "/uprit.png", now_iso()),
        )
        crew_seed = [
            ("AV-01", "Valentina Ríos", "Comandante", "Comando de misión"),
            ("AV-02", "Daniel Okafor", "Ingeniero de vuelo", "Ingeniería aeroespacial"),
            ("AV-03", "Mei Tanaka", "Especialista científica", "Investigación científica"),
        ]
        for member_id, name, role, specialty in crew_seed:
            timestamp = now_iso()
            db.execute(
                "INSERT OR IGNORE INTO crew_members (id,name,role,specialty,status,photo,created_at,updated_at) VALUES (?,?,?,?,?,'',?,?)",
                (member_id, name, role, specialty, "active", timestamp, timestamp),
            )
        db.execute("UPDATE health_records SET crew_id='AV-01' WHERE crew_id IS NULL")
        db.execute("UPDATE users SET crew_id='AV-01' WHERE id='seed-astronaut' AND crew_id IS NULL")
        db.execute("UPDATE users SET is_master=1 WHERE id='seed-admin'")
        legacy_doctor = db.execute("SELECT id FROM users WHERE id='seed-doctor'").fetchone()
        if legacy_doctor:
            timestamp = now_iso()
            db.execute(
                "INSERT OR IGNORE INTO crew_members (id,name,role,specialty,status,photo,created_at,updated_at) VALUES ('AV-04','Elena Torres','Tripulante','Cuenta migrada','active','',?,?)",
                (timestamp, timestamp),
            )
            db.execute("UPDATE users SET role='astronaut',crew_id='AV-04' WHERE id='seed-doctor'")
        demo_records = {
            "AV-01": [
                {"heartRate":72,"oxygen":98,"temperature":36.5,"systolic":118,"diastolic":77,"sleep":7.3,"stress":3,"exercise":46,"radiation":0.34,"symptoms":"Ninguno"},
                {"heartRate":71,"oxygen":98,"temperature":36.6,"systolic":117,"diastolic":76,"sleep":7.8,"stress":2,"exercise":42,"radiation":0.32,"symptoms":"Ninguno"},
                {"heartRate":73,"oxygen":97,"temperature":36.5,"systolic":119,"diastolic":78,"sleep":7.5,"stress":3,"exercise":48,"radiation":0.35,"symptoms":"Ninguno"},
                {"heartRate":70,"oxygen":98,"temperature":36.4,"systolic":116,"diastolic":75,"sleep":8.0,"stress":2,"exercise":50,"radiation":0.33,"symptoms":"Ninguno"},
                {"heartRate":72,"oxygen":98,"temperature":36.5,"systolic":118,"diastolic":77,"sleep":7.6,"stress":3,"exercise":45,"radiation":0.34,"symptoms":"Ninguno"},
            ],
            "AV-02": [
                {"heartRate":76,"oxygen":97,"temperature":36.7,"systolic":124,"diastolic":82,"sleep":6.5,"stress":5,"exercise":32,"radiation":0.38,"symptoms":"Fatiga leve"},
                {"heartRate":82,"oxygen":96,"temperature":37.1,"systolic":132,"diastolic":86,"sleep":5.8,"stress":6,"exercise":25,"radiation":0.41,"symptoms":"Dolor de cabeza leve"},
                {"heartRate":88,"oxygen":94,"temperature":37.6,"systolic":142,"diastolic":92,"sleep":5.5,"stress":7,"exercise":18,"radiation":0.43,"symptoms":"Fatiga y dolor de cabeza"},
                {"heartRate":91,"oxygen":93,"temperature":37.7,"systolic":145,"diastolic":94,"sleep":5.2,"stress":8,"exercise":12,"radiation":0.46,"symptoms":"Fatiga persistente y mareo leve"},
                {"heartRate":86,"oxygen":94,"temperature":37.4,"systolic":140,"diastolic":90,"sleep":5.9,"stress":7,"exercise":20,"radiation":0.44,"symptoms":"Continúa con fatiga; en seguimiento médico"},
            ],
        }
        demo_dates = [f"2026-11-{day}" for day in range(11, 16)]
        admin = db.execute("SELECT id,name FROM users WHERE role='admin' ORDER BY is_master DESC,created_at LIMIT 1").fetchone()
        for crew_id, daily_records in demo_records.items():
            member = db.execute("SELECT name FROM crew_members WHERE id=?", (crew_id,)).fetchone()
            if not member or not admin:
                continue
            for record_date, payload in zip(demo_dates, daily_records):
                if not db.execute("SELECT 1 FROM health_records WHERE crew_id=? AND record_date=?", (crew_id, record_date)).fetchone():
                    timestamp = now_iso()
                    db.execute(
                        "INSERT INTO health_records (user_id,crew_id,record_date,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)",
                        (admin["id"], crew_id, record_date, json.dumps({"date":record_date, **payload}, ensure_ascii=False), timestamp, timestamp),
                    )
        demo_care = [
            ("demo-care-av01-1","AV-01","Valentina Ríos","2026-11-11T10:00","Control preventivo","Evaluación clínica","Signos vitales dentro de parámetros de seguimiento.","Control rutinario sin hallazgos de atención.","resolved",""),
            ("demo-care-av01-2","AV-01","Valentina Ríos","2026-11-13T09:30","Seguimiento de rutina","Seguimiento preventivo","Revisión de descanso e hidratación.","Mantener rutina habitual de misión.","resolved",""),
            ("demo-care-av01-3","AV-01","Valentina Ríos","2026-11-15T08:45","Control diario","Evaluación clínica","Verificación de signos vitales y bienestar.","Sin molestias reportadas.","resolved",""),
            ("demo-care-av02-1","AV-02","Daniel Okafor","2026-11-11T10:20","Fatiga leve","Evaluación clínica","Control de signos vitales, hidratación y descanso.","Revisar evolución al día siguiente.","follow-up","2026-11-12T10:00"),
            ("demo-care-av02-2","AV-02","Daniel Okafor","2026-11-13T11:15","Dolor de cabeza y fatiga","Primeros auxilios","Pausa de actividad y seguimiento de síntomas.","Se recomienda control clínico y descanso.","follow-up","2026-11-14T09:00"),
            ("demo-care-av02-3","AV-02","Daniel Okafor","2026-11-15T09:10","Persistencia de fatiga y mareo leve","Seguimiento preventivo","Nueva evaluación y control de signos vitales.","Mantener seguimiento por el equipo médico.","follow-up","2026-11-16T09:00"),
        ]
        for item in demo_care:
            db.execute(
                "INSERT OR IGNORE INTO medical_care (id,crew_id,patient_name,date_time,reason,care_type,actions,professional,notes,status,next_review,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (*item[:7], admin["name"] if admin else "Equipo médico", *item[7:], now_iso()),
            )


def verify_password(stored, password):
    if re.fullmatch(r"[0-9a-f]{64}", stored or ""):
        return secrets.compare_digest(stored, hashlib.sha256(password.encode()).hexdigest())
    return check_password_hash(stored, password)


def require_auth(*roles):
    def decorator(function):
        @wraps(function)
        def wrapped(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            token = header.removeprefix("Bearer ").strip()
            with connect() as db:
                row = db.execute(
                    "SELECT u.*,s.created_at AS session_created_at,s.auth_method AS session_auth_method FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND u.active=1", (token,)
                ).fetchone()
                if row:
                    created_at = datetime.fromisoformat(row["session_created_at"])
                    if datetime.now(timezone.utc) - created_at > timedelta(hours=12):
                        db.execute("DELETE FROM sessions WHERE token=?", (token,))
                        row = None
            if not row:
                return jsonify(error="Sesión inválida o vencida."), 401
            if roles and row["role"] not in roles:
                return jsonify(error="No tienes permisos para esta acción."), 403
            if row["must_change_password"] and request.endpoint not in {"get_session", "logout", "change_password"}:
                return jsonify(error="Debes cambiar tu contraseña temporal antes de continuar."), 403
            g.user = row
            g.token = token
            g.auth_method = row["session_auth_method"]
            g.master_access = bool(row["is_master"] and row["session_auth_method"] == "local")
            return function(*args, **kwargs)
        return wrapped
    return decorator


@app.get("/api/health")
def health():
    return jsonify(status="ok", database="sqlite", version="2026.11-single-port-v3")


@app.get("/")
def frontend():
    return send_from_directory(FRONTEND_DIST, "index.html")


@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    identifier = str(data.get("email", "")).strip().lower()
    with connect() as db:
        if identifier == "admin":
            user = db.execute("SELECT * FROM users WHERE is_master=1 AND active=1 ORDER BY created_at LIMIT 1").fetchone()
        else:
            user = db.execute("SELECT * FROM users WHERE email=? COLLATE NOCASE", (identifier,)).fetchone()
        if not user or not verify_password(user["password_hash"], str(data.get("password", ""))):
            return jsonify(error="Correo o contraseña incorrectos."), 401
        if not user["active"]:
            return jsonify(error="Esta cuenta se encuentra desactivada."), 403
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions (token,user_id,created_at,auth_method) VALUES (?,?,?,'local')", (token, user["id"], now_iso()))
    return jsonify(token=token, user=session_user(user, "local"))


@app.post("/api/auth/google")
def google_login():
    data = request.get_json(silent=True) or {}
    credential = str(data.get("credential", ""))
    invitation_token = str(data.get("invitationToken", "")).strip()
    if not credential:
        return jsonify(error="Google no proporcionó una credencial válida."), 400
    try:
        identity = google_id_token.verify_oauth2_token(
            credential, google_requests.Request(), GOOGLE_CLIENT_ID
        )
    except (ValueError, TypeError):
        return jsonify(error="No se pudo verificar el acceso con Google."), 401
    email = str(identity.get("email", "")).strip().lower()
    subject = str(identity.get("sub", "")).strip()
    if not email or not identity.get("email_verified"):
        return jsonify(error="Google no confirmó esta dirección de correo."), 403
    if not subject:
        return jsonify(error="Google no proporcionó una identidad válida."), 403
    with connect() as db:
        if email == GOOGLE_ADMIN_EMAIL:
            user = db.execute("SELECT * FROM users WHERE is_master=1 AND active=1 ORDER BY created_at LIMIT 1").fetchone()
        else:
            user = db.execute(
                "SELECT * FROM users WHERE active=1 AND (provider_subject=? OR email=? COLLATE NOCASE) ORDER BY CASE WHEN provider_subject=? THEN 0 ELSE 1 END LIMIT 1",
                (subject, email, subject),
            ).fetchone()
        if not user:
            invitation = None
            if invitation_token:
                invitation_hash = hashlib.sha256(invitation_token.encode()).hexdigest()
                invitation = db.execute(
                    "SELECT * FROM invitations WHERE token_hash=?", (invitation_hash,)
                ).fetchone()
                if not invitation or invitation["revoked_at"] or invitation["used_at"]:
                    return jsonify(error="La invitación no existe, fue utilizada o fue cancelada."), 403
                if datetime.fromisoformat(invitation["expires_at"]) <= datetime.now(timezone.utc):
                    return jsonify(error="La invitación venció. Solicita una nueva al administrador."), 403
                if invitation["email"] and invitation["email"].lower() != email:
                    return jsonify(error=f"Esta invitación pertenece a {invitation['email']}. Inicia sesión con ese correo."), 403
            limit, contact_email = registration_config(db)
            registered = db.execute(
                "SELECT COUNT(*) FROM users WHERE auth_provider='google' AND role<>'admin'"
            ).fetchone()[0]
            if registered >= limit:
                return jsonify(error=f"Se alcanzó el límite de usuarios para este prototipo. Comuníquese con {contact_email}."), 403
            timestamp = now_iso()
            user_id = str(uuid.uuid4())
            crew_id = f"WG-{uuid.uuid4().hex[:8].upper()}"
            name = str(identity.get("name", "")).strip() or email.split("@", 1)[0]
            picture = str(identity.get("picture", "")).strip()
            db.execute(
                "INSERT INTO crew_members (id,name,role,specialty,status,photo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
                (crew_id, name, "Tripulante", "Autorregistro con Google", "active", picture, timestamp, timestamp),
            )
            db.execute(
                "INSERT INTO users (id,name,email,role,password_hash,auth_provider,provider_subject,crew_id,must_change_password,active,created_at) VALUES (?,?,?,?,?,?,?,?,0,1,?)",
                (user_id, name, email, "astronaut", generate_password_hash(secrets.token_urlsafe(48)), "google", subject, crew_id, timestamp),
            )
            if invitation:
                db.execute(
                    "UPDATE invitations SET used_at=?,used_by=? WHERE id=? AND used_at IS NULL",
                    (timestamp, user_id, invitation["id"]),
                )
            user = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        elif user["auth_provider"] == "google" and user["provider_subject"] not in (None, subject):
            return jsonify(error="Este correo ya está vinculado a otra identidad de Google."), 403
        elif user["provider_subject"] is None:
            db.execute(
                "UPDATE users SET auth_provider='google',provider_subject=? WHERE id=?",
                (subject, user["id"]),
            )
            user = db.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone()
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions (token,user_id,created_at,auth_method) VALUES (?,?,?,'google')", (token, user["id"], now_iso()))
    return jsonify(token=token, user=session_user(user, "google"))


@app.route("/api/invitations", methods=["GET", "POST"])
@require_auth("admin")
def invitations():
    with connect() as db:
        if request.method == "GET":
            rows = db.execute(
                "SELECT i.*,u.email AS used_email FROM invitations i LEFT JOIN users u ON u.id=i.used_by ORDER BY i.created_at DESC"
            ).fetchall()
            return jsonify([serialize_invitation(row) for row in rows])
        data = request.get_json(silent=True) or {}
        try:
            duration_hours = int(data.get("durationHours", 24))
        except (TypeError, ValueError):
            return jsonify(error="La duración debe expresarse en horas."), 400
        if not 1 <= duration_hours <= 720:
            return jsonify(error="La invitación debe durar entre 1 hora y 30 días."), 400
        raw_token = secrets.token_urlsafe(32)
        invitation_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc)
        expires_at = created_at + timedelta(hours=duration_hours)
        db.execute(
            "INSERT INTO invitations (id,token_hash,email,created_by,created_at,expires_at) VALUES (?,?,?,?,?,?)",
            (invitation_id, hashlib.sha256(raw_token.encode()).hexdigest(), "", g.user["id"], created_at.isoformat(), expires_at.isoformat()),
        )
        row = db.execute("SELECT i.*,NULL AS used_email FROM invitations i WHERE id=?", (invitation_id,)).fetchone()
        return jsonify(invitation=serialize_invitation(row), token=raw_token), 201


@app.patch("/api/invitations/<invitation_id>")
@require_auth("admin")
def extend_invitation(invitation_id):
    data = request.get_json(silent=True) or {}
    try:
        duration_hours = int(data.get("durationHours", 24))
    except (TypeError, ValueError):
        return jsonify(error="La duración debe expresarse en horas."), 400
    if not 1 <= duration_hours <= 720:
        return jsonify(error="La invitación debe durar entre 1 hora y 30 días."), 400
    with connect() as db:
        row = db.execute("SELECT * FROM invitations WHERE id=?", (invitation_id,)).fetchone()
        if not row:
            return jsonify(error="Invitación no encontrada."), 404
        if row["used_at"]:
            return jsonify(error="Una invitación utilizada no puede editarse."), 409
        expires_at = datetime.now(timezone.utc) + timedelta(hours=duration_hours)
        db.execute(
            "UPDATE invitations SET email='',expires_at=?,revoked_at=NULL WHERE id=?",
            (expires_at.isoformat(), invitation_id),
        )
        updated = db.execute("SELECT i.*,NULL AS used_email FROM invitations i WHERE id=?", (invitation_id,)).fetchone()
        return jsonify(serialize_invitation(updated))


@app.delete("/api/invitations/<invitation_id>")
@require_auth("admin")
def revoke_invitation(invitation_id):
    with connect() as db:
        row = db.execute("SELECT * FROM invitations WHERE id=?", (invitation_id,)).fetchone()
        if not row:
            return jsonify(error="Invitación no encontrada."), 404
        permanent = request.args.get("permanent") == "1"
        if permanent or row["used_at"]:
            db.execute("DELETE FROM invitations WHERE id=?", (invitation_id,))
        else:
            db.execute("UPDATE invitations SET revoked_at=? WHERE id=?", (now_iso(), invitation_id))
        rows = db.execute(
            "SELECT i.*,u.email AS used_email FROM invitations i LEFT JOIN users u ON u.id=i.used_by ORDER BY i.created_at DESC"
        ).fetchall()
        return jsonify([serialize_invitation(item) for item in rows])


@app.get("/api/auth/session")
@require_auth()
def get_session():
    return jsonify(user=session_user(g.user, g.auth_method))


@app.get("/api/auth/google-registration")
@require_auth("admin")
def google_registration_status():
    with connect() as db:
        limit, contact_email = registration_config(db)
        used = db.execute(
            "SELECT COUNT(*) FROM users WHERE auth_provider='google' AND role<>'admin'"
        ).fetchone()[0]
    return jsonify(limit=limit, used=used, available=max(0, limit - used), contactEmail=contact_email)


@app.post("/api/auth/logout")
@require_auth()
def logout():
    with connect() as db:
        db.execute("DELETE FROM sessions WHERE token=?", (g.token,))
    return "", 204


@app.post("/api/auth/password")
@require_auth()
def change_password():
    password = str((request.get_json(silent=True) or {}).get("password", ""))
    if len(password) < 8 or not re.search(r"[a-z]", password) or not re.search(r"[A-Z]", password) or not re.search(r"\d", password):
        return jsonify(error="La nueva contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula y un número."), 400
    with connect() as db:
        db.execute(
            "UPDATE users SET password_hash=?,must_change_password=0 WHERE id=?",
            (generate_password_hash(password), g.user["id"]),
        )
        row = db.execute("SELECT * FROM users WHERE id=?", (g.user["id"],)).fetchone()
    return jsonify(user=session_user(row, g.auth_method))


@app.route("/api/users", methods=["GET", "POST"])
@require_auth()
def users():
    if request.method == "POST" and g.user["role"] != "admin":
        return jsonify(error="Solo el administrador puede crear usuarios."), 403
    if request.method == "GET" and g.user["role"] not in {"admin", "doctor"}:
        return jsonify(error="No tienes permiso para consultar usuarios."), 403
    with connect() as db:
        if request.method == "GET":
            return jsonify(list_users(db))
        data = request.get_json(silent=True) or {}
        role = str(data.get("role", "astronaut"))
        if role not in {"admin", "doctor", "astronaut"}:
            return jsonify(error="Selecciona un rol válido."), 400
        if len(str(data.get("password", ""))) < 4:
            return jsonify(error="La contraseña temporal debe tener al menos 4 caracteres."), 400
        user_id = str(uuid.uuid4())
        name = str(data.get("name", "")).strip()
        email = str(data.get("email", "")).strip().lower()
        if not name or not valid_user_identifier(email):
            return jsonify(error="Ingresa un nombre y un usuario o correo válido."), 400
        crew_id = None
        if role == "astronaut":
            crew_id = f"WL-{uuid.uuid4().hex[:8].upper()}"
            timestamp = now_iso()
            db.execute(
                "INSERT INTO crew_members (id,name,role,specialty,status,photo,created_at,updated_at) VALUES (?,?,?,'Cuenta local','active','',?,?)",
                (crew_id, name, "Tripulante", timestamp, timestamp),
            )
        try:
            db.execute(
                "INSERT INTO users (id,name,email,role,password_hash,crew_id,must_change_password,active,created_at) VALUES (?,?,?,?,?,?,1,1,?)",
                (user_id, name, email, role, generate_password_hash(data["password"]), crew_id, now_iso()),
            )
        except (KeyError, ValueError):
            return jsonify(error="Datos de usuario incompletos."), 400
        except Exception as error:
            if "UNIQUE" in str(error):
                return jsonify(error="Ya existe una cuenta con ese usuario o correo."), 409
            raise
        row = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        return jsonify(serialize_user(row)), 201


@app.patch("/api/users/<user_id>")
@require_auth("admin", "doctor")
def update_user(user_id):
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    role = str(data.get("role", ""))
    if not name or not valid_user_identifier(email) or role not in {"admin", "doctor", "astronaut"}:
        return jsonify(error="Datos de usuario incompletos."), 400
    try:
        with connect() as db:
            target = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
            if not target:
                return jsonify(error="Usuario no encontrado."), 404
            if target["is_master"] and not g.master_access:
                return jsonify(error="La cuenta maestra solo puede ser editada desde su sesión con usuario y clave."), 403
            if user_id == g.user["id"] and role != "admin":
                return jsonify(error="No puedes retirar tu propio rol de administrador."), 400
            crew_id = target["crew_id"]
            if role == "astronaut" and not crew_id:
                crew_id = f"WL-{uuid.uuid4().hex[:8].upper()}"
                timestamp = now_iso()
                db.execute(
                    "INSERT INTO crew_members (id,name,role,specialty,status,photo,created_at,updated_at) VALUES (?,?,?,'Cuenta local','active','',?,?)",
                    (crew_id, name, "Tripulante", timestamp, timestamp),
                )
            db.execute("UPDATE users SET name=?,email=?,role=?,crew_id=? WHERE id=?", (name, email, role, crew_id, user_id))
            return jsonify(list_users(db))
    except Exception as error:
        if "UNIQUE" in str(error):
            return jsonify(error="Ya existe un usuario con ese correo."), 409
        raise


@app.patch("/api/users/<user_id>/status")
@require_auth("admin", "doctor")
def user_status(user_id):
    if user_id == g.user["id"]:
        return jsonify(error="No puedes desactivar tu propia cuenta."), 400
    with connect() as db:
        target = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        if not target:
            return jsonify(error="Usuario no encontrado."), 404
        if target["is_master"]:
            return jsonify(error="La cuenta maestra no se puede desactivar."), 400
        db.execute("UPDATE users SET active=CASE active WHEN 1 THEN 0 ELSE 1 END WHERE id=?", (user_id,))
        return jsonify(list_users(db))


@app.patch("/api/users/<user_id>/password")
@require_auth("admin")
def user_password(user_id):
    if user_id == g.user["id"]:
        return jsonify(error="No puedes asignarte una clave temporal desde tu propia sesión."), 400
    password = str((request.get_json(silent=True) or {}).get("password", ""))
    if len(password) < 4:
        return jsonify(error="La contraseña temporal debe tener al menos 4 caracteres."), 400
    with connect() as db:
        target = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        if not target:
            return jsonify(error="Usuario no encontrado."), 404
        if target["is_master"]:
            return jsonify(error="La clave maestra solo puede cambiarse desde su propia sesión."), 403
        db.execute(
            "UPDATE users SET password_hash=?,must_change_password=1 WHERE id=?",
            (generate_password_hash(password), user_id),
        )
        db.execute("DELETE FROM sessions WHERE user_id=?", (user_id,))
        return jsonify(list_users(db))


@app.delete("/api/users/<user_id>")
@require_auth("admin", "doctor")
def delete_user(user_id):
    with connect() as db:
        target = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        if not target or target["is_master"] or user_id == g.user["id"]:
            return jsonify(error="Esta cuenta no se puede eliminar."), 400
        if target["crew_id"]:
            db.execute("DELETE FROM health_records WHERE crew_id=?", (target["crew_id"],))
            db.execute("DELETE FROM medical_care WHERE crew_id=?", (target["crew_id"],))
            db.execute("DELETE FROM crew_members WHERE id=?", (target["crew_id"],))
        db.execute("DELETE FROM users WHERE id=?", (user_id,))
        return jsonify(list_users(db))


@app.route("/api/records", methods=["GET", "POST"])
@require_auth()
def records():
    with connect() as db:
        if request.method == "GET":
            if g.user["role"] in {"admin", "doctor"}:
                rows = db.execute(
                    "SELECT r.id,r.user_id,r.crew_id,r.payload,c.name AS crew_name,u.name AS recorded_by "
                    "FROM health_records r JOIN crew_members c ON c.id=r.crew_id "
                    "JOIN users u ON u.id=r.user_id ORDER BY r.record_date"
                ).fetchall()
            else:
                if g.user["crew_id"]:
                    rows = db.execute(
                        "SELECT r.id,r.user_id,r.crew_id,r.payload,c.name AS crew_name,u.name AS recorded_by "
                        "FROM health_records r JOIN crew_members c ON c.id=r.crew_id "
                        "JOIN users u ON u.id=r.user_id WHERE r.crew_id=? ORDER BY r.record_date",
                        (g.user["crew_id"],),
                    ).fetchall()
                else:
                    rows = db.execute(
                        "SELECT r.id,r.user_id,r.crew_id,r.payload,c.name AS crew_name,u.name AS recorded_by "
                        "FROM health_records r JOIN crew_members c ON c.id=r.crew_id "
                        "JOIN users u ON u.id=r.user_id WHERE c.name=? COLLATE NOCASE ORDER BY r.record_date",
                        (g.user["name"],),
                    ).fetchall()
            result = []
            for row in rows:
                item = json.loads(row["payload"])
                item.update(_recordId=row["id"], _crewId=row["crew_id"], _crewName=row["crew_name"], _recordedBy=row["recorded_by"])
                result.append(item)
            return jsonify(result)
        record = request.get_json(silent=True) or {}
        date = record.get("date")
        validation_error = validate_health_record(record)
        if validation_error:
            return jsonify(error=validation_error), 400
        if g.user["role"] == "admin":
            crew_id = str(record.get("_crewId", "")).upper()
            crew_member = db.execute("SELECT id,name FROM crew_members WHERE id=?", (crew_id,)).fetchone()
        else:
            crew_member = db.execute("SELECT id,name FROM crew_members WHERE id=?", (g.user["crew_id"],)).fetchone() if g.user["crew_id"] else db.execute("SELECT id,name FROM crew_members WHERE name=? COLLATE NOCASE", (g.user["name"],)).fetchone()
            crew_id = crew_member["id"] if crew_member else ""
        if not crew_member:
            return jsonify(error="Selecciona un astronauta registrado."), 400
        if db.execute("SELECT 1 FROM health_records WHERE crew_id=? AND record_date=?", (crew_id, date)).fetchone():
            return jsonify(error="Ya existe un registro para ese astronauta en la fecha indicada."), 409
        timestamp = now_iso()
        payload = {key: value for key, value in record.items() if not key.startswith("_")}
        cursor = db.execute(
            "INSERT INTO health_records (user_id,crew_id,record_date,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)",
            (g.user["id"], crew_id, date, json.dumps(payload, ensure_ascii=False), timestamp, timestamp),
        )
        payload.update(_recordId=cursor.lastrowid, _crewId=crew_id, _crewName=crew_member["name"], _recordedBy=g.user["name"])
        payload["_guidance"] = save_health_guidance(db, cursor.lastrowid, crew_id, crew_member["name"], payload)
    return jsonify(payload), 201


@app.route("/api/records/<int:record_id>", methods=["PATCH", "DELETE"])
@require_auth()
def manage_record(record_id):
    with connect() as db:
        existing = db.execute("SELECT * FROM health_records WHERE id=?", (record_id,)).fetchone()
        if not existing:
            return jsonify(error="Registro no encontrado."), 404
        if request.method == "DELETE":
            if g.user["role"] != "admin":
                return jsonify(error="Solo el administrador puede eliminar registros médicos."), 403
            db.execute("DELETE FROM health_records WHERE id=?", (record_id,))
            return "", 204
        if g.user["role"] == "astronaut":
            if not g.user["crew_id"] or existing["crew_id"] != g.user["crew_id"]:
                return jsonify(error="Solo puedes editar tus propios registros."), 403
        elif g.user["role"] != "admin":
            return jsonify(error="No tienes permisos para editar registros médicos."), 403
        record = request.get_json(silent=True) or {}
        date = str(record.get("date", ""))
        crew_id = g.user["crew_id"] if g.user["role"] == "astronaut" else str(record.get("_crewId", "")).upper()
        validation_error = validate_health_record(record)
        if validation_error or not crew_id:
            return jsonify(error=validation_error or "El astronauta es obligatorio."), 400
        crew_member = db.execute("SELECT name FROM crew_members WHERE id=?", (crew_id,)).fetchone()
        if not crew_member:
            return jsonify(error="El astronauta seleccionado no existe."), 400
        duplicate = db.execute(
            "SELECT 1 FROM health_records WHERE crew_id=? AND record_date=? AND id<>?", (crew_id, date, record_id)
        ).fetchone()
        if duplicate:
            return jsonify(error="Ya existe otro registro para ese usuario en la fecha indicada."), 409
        payload = {key: value for key, value in record.items() if not key.startswith("_")}
        db.execute(
            "UPDATE health_records SET crew_id=?,record_date=?,payload=?,updated_at=? WHERE id=?",
            (crew_id, date, json.dumps(payload, ensure_ascii=False), now_iso(), record_id),
        )
        payload.update(_recordId=record_id, _crewId=crew_id, _crewName=crew_member["name"], _recordedBy=g.user["name"])
        payload["_guidance"] = save_health_guidance(db, record_id, crew_id, crew_member["name"], payload)
        return jsonify(payload)


@app.get("/api/guidance")
@require_auth()
def guidance_list():
    with connect() as db:
        if g.user["role"] in {"admin", "doctor"}:
            rows = db.execute("SELECT * FROM health_guidance ORDER BY created_at DESC").fetchall()
        else:
            rows = db.execute("SELECT * FROM health_guidance WHERE crew_id=? ORDER BY created_at DESC", (g.user["crew_id"],)).fetchall()
    return jsonify([serialize_guidance(row) for row in rows])


@app.patch("/api/guidance/<guidance_id>/read")
@require_auth()
def guidance_read(guidance_id):
    with connect() as db:
        row = db.execute("SELECT * FROM health_guidance WHERE id=?", (guidance_id,)).fetchone()
        if not row:
            return jsonify(error="Recomendación no encontrada."), 404
        if g.user["role"] not in {"admin", "doctor"} and row["crew_id"] != g.user["crew_id"]:
            return jsonify(error="No tienes permisos para consultar esta recomendación."), 403
        db.execute("UPDATE health_guidance SET read_at=COALESCE(read_at,?) WHERE id=?", (now_iso(), guidance_id))
        updated = db.execute("SELECT * FROM health_guidance WHERE id=?", (guidance_id,)).fetchone()
    return jsonify(serialize_guidance(updated))


def local_chat_answer(question, findings):
    lowered = question.lower()
    matching = [item for item in findings if item["indicator"].lower() in lowered]
    selected = matching or findings[:2]
    if not selected:
        return "Tus registros recientes no contienen alertas activas. Mantén tus mediciones, descanso, hidratación y rutina indicada por la misión. Si presentas un síntoma nuevo o intenso, comunícalo al responsable médico."
    paragraphs = []
    for item in selected:
        actions = " ".join(f"• {action}" for action in item["actions"])
        paragraphs.append(f"{item['indicator']} ({item['value']}): {item['explanation']} {actions} Cuándo pedir ayuda: {item['escalation']}")
    return "\n\n".join(paragraphs) + "\n\nEsta orientación es preventiva y no reemplaza una evaluación médica."


@app.post("/api/guidance/chat")
@require_auth()
def guidance_chat():
    data = request.get_json(silent=True) or {}
    language = "en" if data.get("language") == "en" else "es"
    question = str(data.get("message", "")).strip()
    if not question or len(question) > 600:
        return jsonify(error="Escribe una pregunta de hasta 600 caracteres."), 400
    requested_crew = str(data.get("crewId", "")).strip()
    crew_id = requested_crew if g.user["role"] in {"admin", "doctor"} and requested_crew else g.user["crew_id"]
    if not crew_id:
        return jsonify(error="Selecciona un tripulante para consultar orientación."), 400
    with connect() as db:
        records = db.execute("SELECT payload FROM health_records WHERE crew_id=? ORDER BY record_date DESC LIMIT 5", (crew_id,)).fetchall()
        guidance = db.execute("SELECT findings FROM health_guidance WHERE crew_id=? ORDER BY created_at DESC LIMIT 3", (crew_id,)).fetchall()
        api_key = gemini_key(db)
    recent = [json.loads(row["payload"]) for row in records]
    findings = [item for row in guidance for item in json.loads(row["findings"])]
    fallback = local_chat_answer(question, findings)
    if language == "en":
        fallback = "Your recent records show no active alerts. Maintain your measurements, rest, hydration, and mission routine. Report any new or severe symptoms to the medical officer. This is preventive guidance and does not replace medical evaluation." if not findings else "Your records include findings that need follow-up. Review the latest measurements with the mission medical officer and follow the approved mission protocol. This is preventive guidance and does not replace medical evaluation."
    if not api_key:
        return jsonify(answer=fallback, provider="local", notice="Configure Gemini in Administration > Settings to enable generated responses." if language == "en" else "Configura Gemini en Administración > Configuración para activar respuestas generativas.")
    if language == "en":
        prompt = (
            "You are WallkiHealth's preventive assistant for an educational space mission. "
            "Respond in clear, concise, empathetic English. Use only the anonymized data and safe recommendations provided. "
            "Do not diagnose, prescribe medication, change treatments, or invent radiation limits. "
            "For critical indicators or severe symptoms, advise repeating measurements when appropriate and contacting the mission medical officer. "
            "End by clarifying that this is preventive guidance and does not replace medical evaluation.\n\n"
            f"Recent anonymized records: {json.dumps(recent, ensure_ascii=False)}\n"
            f"Verified system findings: {json.dumps(findings, ensure_ascii=False)}\n"
            f"User question: {question}"
        )
    else:
        prompt = (
            "Eres el asistente preventivo de WallkiHealth para una misión espacial educativa. "
            "Responde en español claro, breve y empático. Usa únicamente los datos anonimizados y las recomendaciones seguras proporcionadas. "
            "No diagnostiques, no recetes medicamentos, no cambies tratamientos y no inventes límites de radiación. "
            "Si hay indicadores críticos o síntomas graves, indica repetir la medición cuando corresponda y contactar al responsable médico. "
            "Termina aclarando que es orientación preventiva y no sustituye evaluación médica.\n\n"
            f"Registros recientes anonimizados: {json.dumps(recent, ensure_ascii=False)}\n"
            f"Hallazgos verificados del sistema: {json.dumps(findings, ensure_ascii=False)}\n"
            f"Pregunta del usuario: {question}"
        )
    body = json.dumps({"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.2, "maxOutputTokens": 500}}).encode()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={api_key}"
    try:
        call = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(call, timeout=20) as response:
            result = json.loads(response.read())
        answer = result["candidates"][0]["content"]["parts"][0]["text"].strip()
        return jsonify(answer=answer, provider="gemini", model=GEMINI_MODEL)
    except (urllib.error.URLError, urllib.error.HTTPError, KeyError, IndexError, json.JSONDecodeError, TimeoutError):
        return jsonify(answer=fallback, provider="local", notice="Gemini was unavailable; stored safety guidance was used." if language == "en" else "Gemini no estuvo disponible; se utilizó la orientación segura almacenada.")


@app.route("/api/crew", methods=["GET", "POST"])
@require_auth()
def crew_members():
    with connect() as db:
        if request.method == "GET":
            if g.user["role"] == "astronaut":
                if g.user["crew_id"]:
                    rows = db.execute("SELECT * FROM crew_members WHERE id=?", (g.user["crew_id"],)).fetchall()
                else:
                    rows = db.execute("SELECT * FROM crew_members WHERE name=? COLLATE NOCASE", (g.user["name"],)).fetchall()
            else:
                rows = db.execute("SELECT * FROM crew_members ORDER BY created_at,id").fetchall()
            return jsonify([serialize_crew_member(row) for row in rows])
        if g.user["role"] != "admin":
            return jsonify(error="Solo el administrador puede registrar astronautas."), 403
        data = request.get_json(silent=True) or {}
        member_id = str(data.get("id", "")).strip().upper()
        name = str(data.get("name", "")).strip()
        role = str(data.get("role", "")).strip()
        status = str(data.get("status", "active"))
        if not re.fullmatch(r"[A-Z0-9-]{2,20}", member_id) or not name or not role or status not in {"active", "reserve", "inactive"}:
            return jsonify(error="Completa correctamente el código, nombre, cargo y estado."), 400
        initial_record = data.get("initialRecord") or {}
        required_health = ("date", "heartRate", "oxygen", "temperature", "systolic", "diastolic", "sleep", "stress", "exercise", "radiation")
        if any(initial_record.get(field) in (None, "") for field in required_health):
            return jsonify(error="Completa toda la evaluación médica inicial."), 400
        timestamp = now_iso()
        try:
            db.execute(
                "INSERT INTO crew_members (id,name,role,specialty,status,photo,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)",
                (member_id, name, role, str(data.get("specialty", "")).strip(), status, str(data.get("photo", "")), timestamp, timestamp),
            )
            payload = {key: value for key, value in initial_record.items() if not key.startswith("_")}
            db.execute(
                "INSERT INTO health_records (user_id,crew_id,record_date,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)",
                (g.user["id"], member_id, payload["date"], json.dumps(payload, ensure_ascii=False), timestamp, timestamp),
            )
        except Exception as error:
            if "UNIQUE" in str(error):
                return jsonify(error="Ya existe un astronauta con ese código."), 409
            raise
        row = db.execute("SELECT * FROM crew_members WHERE id=?", (member_id,)).fetchone()
        return jsonify(serialize_crew_member(row)), 201


@app.route("/api/crew/<member_id>", methods=["PATCH", "DELETE"])
@require_auth("admin")
def manage_crew_member(member_id):
    member_id = member_id.upper()
    with connect() as db:
        row = db.execute("SELECT * FROM crew_members WHERE id=?", (member_id,)).fetchone()
        if not row:
            return jsonify(error="Astronauta no encontrado."), 404
        if request.method == "DELETE":
            db.execute("DELETE FROM health_records WHERE crew_id=?", (member_id,))
            db.execute("DELETE FROM crew_members WHERE id=?", (member_id,))
            return "", 204
        data = request.get_json(silent=True) or {}
        name = str(data.get("name", "")).strip()
        role = str(data.get("role", "")).strip()
        status = str(data.get("status", "active"))
        if not name or not role or status not in {"active", "reserve", "inactive"}:
            return jsonify(error="Completa correctamente el nombre, cargo y estado."), 400
        has_records = db.execute("SELECT 1 FROM health_records WHERE crew_id=? LIMIT 1", (member_id,)).fetchone()
        initial_record = data.get("initialRecord") or {}
        required_health = ("date", "heartRate", "oxygen", "temperature", "systolic", "diastolic", "sleep", "stress", "exercise", "radiation")
        if not has_records and any(initial_record.get(field) in (None, "") for field in required_health):
            return jsonify(error="Este astronauta necesita completar su evaluación médica inicial."), 400
        db.execute(
            "UPDATE crew_members SET name=?,role=?,specialty=?,status=?,photo=?,updated_at=? WHERE id=?",
            (name, role, str(data.get("specialty", "")).strip(), status, str(data.get("photo", "")), now_iso(), member_id),
        )
        if not has_records:
            timestamp = now_iso()
            payload = {key: value for key, value in initial_record.items() if not key.startswith("_")}
            db.execute(
                "INSERT INTO health_records (user_id,crew_id,record_date,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)",
                (g.user["id"], member_id, payload["date"], json.dumps(payload, ensure_ascii=False), timestamp, timestamp),
            )
        row = db.execute("SELECT * FROM crew_members WHERE id=?", (member_id,)).fetchone()
        return jsonify(serialize_crew_member(row))


@app.route("/api/medical-care", methods=["GET", "POST"])
@require_auth()
def medical_care():
    with connect() as db:
        if request.method == "GET":
            query = "SELECT * FROM medical_care"
            params = ()
            if g.user["role"] == "astronaut":
                if g.user["crew_id"]:
                    query += " WHERE crew_id=?"
                    params = (g.user["crew_id"],)
                else:
                    query += " WHERE patient_name=?"
                    params = (g.user["name"],)
            rows = db.execute(query + " ORDER BY date_time DESC", params).fetchall()
            return jsonify([serialize_care(row) for row in rows])
        if g.user["role"] not in {"admin", "doctor"}:
            return jsonify(error="No tienes permisos para registrar atenciones."), 403
        data = request.get_json(silent=True) or {}
        entry = {
            "id": data.get("id") or str(uuid.uuid4()), "crew_id": data.get("crewId", ""),
            "patient_name": data.get("patientName", ""), "date_time": data.get("dateTime", ""),
            "reason": data.get("reason", ""), "care_type": data.get("careType", ""),
            "actions": data.get("actions", ""), "professional": g.user["name"],
            "notes": data.get("notes", ""), "status": data.get("status", "resolved"),
            "next_review": data.get("nextReview", ""),
        }
        db.execute(
            "INSERT INTO medical_care VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (*entry.values(), now_iso()),
        )
    return jsonify(serialize_care(entry)), 201


@app.get("/api/public/institution")
def public_institution():
    with connect() as db:
        row = db.execute("SELECT project FROM institution WHERE id=1").fetchone()
    return jsonify(project=row["project"] if row else "")


@app.route("/api/institution", methods=["GET", "PUT"])
@require_auth()
def institution():
    with connect() as db:
        if request.method == "PUT" and g.user["role"] != "admin":
            return jsonify(error="No tienes permisos para modificar la configuración."), 403
        if request.method == "PUT":
            data = request.get_json(silent=True) or {}
            logo = save_logo(data.get("logo", "/uprit.png"))
            try:
                registration_limit = int(data.get("googleRegistrationLimit", DEFAULT_GOOGLE_REGISTRATION_LIMIT))
            except (TypeError, ValueError):
                return jsonify(error="El límite de autorregistros debe ser un número entero."), 400
            contact_email = str(data.get("registrationContactEmail", "")).strip().lower()
            if not 0 <= registration_limit <= 100:
                return jsonify(error="El límite de autorregistros debe estar entre 0 y 100."), 400
            if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", contact_email):
                return jsonify(error="Ingresa un correo de contacto válido."), 400
            current_key = db.execute("SELECT gemini_api_key FROM institution WHERE id=1").fetchone()["gemini_api_key"]
            submitted_key = str(data.get("geminiApiKey", "")).strip()
            saved_key = "" if data.get("clearGeminiApiKey") else (submitted_key or current_key)
            db.execute(
                "UPDATE institution SET project=?,university=?,logo=?,google_registration_limit=?,registration_contact_email=?,gemini_api_key=?,updated_at=? WHERE id=1",
                (data.get("project", ""), data.get("university", ""), logo, registration_limit, contact_email, saved_key, now_iso()),
            )
        row = db.execute("SELECT project,university,logo,google_registration_limit,registration_contact_email,gemini_api_key FROM institution WHERE id=1").fetchone()
    configured_key = row["gemini_api_key"] or GEMINI_API_KEY
    return jsonify(project=row["project"], university=row["university"], logo=row["logo"], googleRegistrationLimit=row["google_registration_limit"], registrationContactEmail=row["registration_contact_email"], geminiConfigured=bool(configured_key), geminiKeyHint=(f"••••{configured_key[-4:]}" if configured_key else ""), geminiApiKey="")


def save_logo(value):
    if not isinstance(value, str) or not value.startswith("data:image/"):
        return value or "/uprit.png"
    header, encoded = value.split(",", 1)
    mime = header.split(";")[0].removeprefix("data:")
    extension = mimetypes.guess_extension(mime) or ".img"
    if extension == ".jpe":
        extension = ".jpg"
    filename = f"institution-{uuid.uuid4().hex}{extension}"
    (UPLOAD_DIR / filename).write_bytes(base64.b64decode(encoded))
    return f"http://localhost:5000/uploads/{filename}"


@app.get("/uploads/<path:filename>")
def uploaded_file(filename):
    return send_from_directory(UPLOAD_DIR, filename)


@app.post("/api/migrate")
@require_auth()
def migrate():
    data = request.get_json(silent=True) or {}
    with connect() as db:
        if g.user["role"] in {"admin", "doctor"}:
            for user in data.get("users", []):
                password_hash = str(user.get("passwordHash", ""))
                if not re.fullmatch(r"[0-9a-f]{64}", password_hash):
                    continue
                db.execute(
                    "INSERT OR IGNORE INTO users (id,name,email,role,password_hash,active,created_at) VALUES (?,?,?,?,?,?,?)",
                    (user.get("id") or str(uuid.uuid4()), user.get("name", ""), str(user.get("email", "")).lower(),
                     user.get("role", "astronaut"), password_hash, 1 if user.get("active", True) else 0,
                     user.get("createdAt") or now_iso()),
                )
        migration_crew = db.execute("SELECT id FROM crew_members WHERE name=? COLLATE NOCASE", (g.user["name"],)).fetchone()
        if not migration_crew and g.user["role"] == "admin":
            migration_crew = db.execute("SELECT id FROM crew_members ORDER BY created_at,id LIMIT 1").fetchone()
        for record in data.get("records", []):
            date = record.get("date")
            if date and migration_crew:
                timestamp = now_iso()
                db.execute(
                    "INSERT OR IGNORE INTO health_records (user_id,crew_id,record_date,payload,created_at,updated_at) VALUES (?,?,?,?,?,?)",
                    (g.user["id"], migration_crew["id"], date, json.dumps(record, ensure_ascii=False), timestamp, timestamp),
                )
        if g.user["role"] == "admin" and data.get("institution"):
            item = data["institution"]
            db.execute("UPDATE institution SET project=?,university=?,logo=?,updated_at=? WHERE id=1",
                       (item.get("project", ""), item.get("university", ""), save_logo(item.get("logo", "/uprit.png")), now_iso()))
        if g.user["role"] == "admin":
            for item in data.get("medicalCare", []):
                db.execute(
                    "INSERT OR IGNORE INTO medical_care VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (item.get("id") or str(uuid.uuid4()), item.get("crewId", ""), item.get("patientName", ""),
                     item.get("dateTime", ""), item.get("reason", ""), item.get("careType", ""),
                     item.get("actions", ""), item.get("professional", g.user["name"]), item.get("notes", ""),
                     item.get("status", "resolved"), item.get("nextReview", ""), now_iso()),
                )
    return jsonify(migrated=True)


seed()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)

