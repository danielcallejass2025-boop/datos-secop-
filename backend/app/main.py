from fastapi.responses import StreamingResponse
import pandas as pd
from io import BytesIO
from datetime import datetime, timedelta
from fastapi import FastAPI, Depends, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from .database import engine, Base, get_db
from . import models, schemas, crud
from .extractor import DataExtractor
from .charts import router as charts_router 
from .scheduler import start_scheduler
from .reports import generate_contract_report
from .aouth import (
    get_password_hash, verify_password, create_access_token,
    get_current_user, get_current_active_user, get_current_admin,
    ACCESS_TOKEN_EXPIRE_MINUTES
)
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

start_scheduler()

# Crear tablas
models.Base.metadata.create_all(bind=engine)
 
app = FastAPI(
    title="Dashboard SECOP - Gobernación de Risaralda",
    description="Sistema de visualización y análisis de contratación pública",
    version="1.0.0"
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(charts_router)

# Root
@app.get("/")
def read_root():
    return {
        "message": "🚀 API Dashboard SECOP",
        "status": "running",
        "docs": "/docs"
    }

# Health check
@app.get("/api/health")
def health_check():
    return {"status": "healthy", "database": "connected"}

# KPIs
@app.get("/api/kpis", response_model=dict)
def get_kpis(db: Session = Depends(get_db)):
    return crud.get_kpis(db)

# Contracts - List
@app.get("/api/contracts")
def get_contracts(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    estado: str = Query(None),
    municipio: str = Query(None),
    proveedor: str = Query(None),
    fecha_inicio: str = Query(None),
    fecha_fin: str = Query(None),
    search: str = Query(None),
    db: Session = Depends(get_db)
):
    skip = (page - 1) * limit
    query = db.query(models.Contract)
    
    if estado:
        query = query.filter(models.Contract.estado.ilike(f"%{estado}%"))
    if municipio:
        query = query.filter(models.Contract.municipio.ilike(f"%{municipio}%"))
    if proveedor:
        query = query.filter(models.Contract.proveedor.ilike(f"%{proveedor}%"))
    if search:
        query = query.filter(
            (models.Contract.numero_contrato.ilike(f"%{search}%")) |
            (models.Contract.objeto_contratacion.ilike(f"%{search}%")) |
            (models.Contract.proveedor.ilike(f"%{search}%"))
        )
    
    contracts = query.offset(skip).limit(limit).all()
    total = query.count()
    
    return {
        "data": contracts,
        "total": total,
        "page": page,
        "limit": limit,
        "filters": {
            "estado": estado,
            "municipio": municipio,
            "proveedor": proveedor,
            "search": search
        }
    }

# Contracts - Create
@app.post("/api/contracts")
def create_contract(contract: schemas.ContractCreate, db: Session = Depends(get_db)):
    return crud.create_contract(db, contract)

# Contracts - Get by ID
@app.get("/api/contracts/{contract_id}")
def get_contract(contract_id: int, db: Session = Depends(get_db)):
    contract = crud.get_contract(db, contract_id)
    if not contract:
        raise HTTPException(status_code=404, detail="Contrato no encontrado")
    return contract

# Users - Create
@app.post("/api/users")
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(status_code=400, detail="Email ya registrado")
    return crud.create_user(db, user)

# Load data from datos.gov.co
@app.post("/api/load-data")
def load_external_data(db: Session = Depends(get_db)):
    try:
        extractor = DataExtractor()
        success = extractor.extract_and_load(db)
        if success:
            return {"message": "✅ Datos cargados exitosamente", "status": "success"}
        else:
            raise HTTPException(status_code=500, detail="Error cargando datos")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Data stats
@app.get("/api/data-stats")
def get_data_stats(db: Session = Depends(get_db)):
    total = db.query(func.count(models.Contract.id)).scalar()
    valor_total = db.query(func.sum(models.Contract.valor_contrato)).scalar() or 0
    proveedores = db.query(func.count(func.distinct(models.Contract.proveedor))).scalar() or 0
    recent = db.query(models.Contract).order_by(
        models.Contract.created_at.desc()
    ).limit(5).all()
    
    return {
        "total_contratos": total,
        "valor_total": valor_total,
        "total_proveedores": proveedores,
        "ultimos_contratos": [
            {"numero": c.numero_contrato, "proveedor": c.proveedor, "valor": c.valor_contrato}
            for c in recent
        ]
    }

# Export Excel
@app.get("/api/export/excel")
def export_excel(db: Session = Depends(get_db)):
    try:
        contracts = db.query(models.Contract).all()
        df = pd.DataFrame([{
            "ID": c.id, "Proceso ID": c.proceso_id, "Número Contrato": c.numero_contrato,
            "Objeto": c.objeto_contratacion, "Valor": c.valor_contrato, "Proveedor": c.proveedor,
            "Estado": c.estado, "Municipio": c.municipio, "Fecha Inicio": c.fecha_inicio, "Fecha Fin": c.fecha_fin,
        } for c in contracts])
        output = BytesIO()
        with pd.ExcelWriter(output, engine='xlsxwriter') as writer:
            df.to_excel(writer, index=False, sheet_name='Contratos')
        output.seek(0)
        return StreamingResponse(
            output, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename=contratos_{datetime.now().strftime('%Y%m%d')}.xlsx"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Export CSV
@app.get("/api/export/csv")
def export_csv(db: Session = Depends(get_db)):
    try:
        contracts = db.query(models.Contract).all()
        df = pd.DataFrame([{
            "proceso_id": c.proceso_id, "numero_contrato": c.numero_contrato,
            "objeto_contratacion": c.objeto_contratacion, "valor_contrato": c.valor_contrato,
            "proveedor": c.proveedor, "estado": c.estado, "municipio": c.municipio,
        } for c in contracts])
        output = BytesIO()
        df.to_csv(output, index=False, encoding='utf-8-sig')
        output.seek(0)
        return StreamingResponse(
            output, media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=contratos_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Export PDF - Usando el módulo reports.py
@app.get("/api/export/pdf")
def export_pdf(
    estado: Optional[str] = None,
    municipio: Optional[str] = None,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    filters = {}
    if estado: filters["estado"] = estado
    if municipio: filters["municipio"] = municipio
    pdf_buffer = generate_contract_report(db, filters)
    return StreamingResponse(
        pdf_buffer, media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=reporte_secop_{datetime.now().strftime('%Y%m%d')}.pdf"}
    )

# ==================== ENDPOINTS DE AUTENTICACIÓN ====================

@app.post("/api/auth/register", response_model=schemas.UserResponse)
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(
        (models.User.email == user.email) | (models.User.username == user.username)
    ).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email o username ya registrado")
    hashed_password = get_password_hash(user.password)
    new_user = models.User(
        email=user.email, username=user.username, hashed_password=hashed_password,
        full_name=user.full_name, role=user.role
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@app.post("/api/auth/login", response_model=schemas.Token)
def login_user(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales inválidas", headers={"WWW-Authenticate": "Bearer"})
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(data={"sub": user.username}, expires_delta=access_token_expires)
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/api/auth/me", response_model=schemas.UserResponse)
def read_users_me(current_user: models.User = Depends(get_current_active_user)):
    return current_user

@app.put("/api/auth/me", response_model=schemas.UserResponse)
def update_user_me(
    user_update: schemas.UserUpdate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    for field, value in user_update.dict(exclude_unset=True).items():
        if hasattr(current_user, field):
            setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return current_user

@app.get("/api/auth/users", response_model=List[schemas.UserResponse])
def list_users(
    skip: int = 0, limit: int = 100,
    current_user: models.User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    users = db.query(models.User).offset(skip).limit(limit).all()
    return users

# ==================== ENDPOINTS DE ALERTAS ====================

def send_email_alert(to_email: str, subject: str, body: str, alert_type: str = "info"):
    smtp_server = "smtp.gmail.com"
    smtp_port = 587
    smtp_user = "tu-email@risaralda.gov.co"
    smtp_password = "tu-app-password"
    msg = MIMEMultipart()
    msg['From'] = smtp_user
    msg['To'] = to_email
    msg['Subject'] = subject
    colors = {"info": "#0ea5e9", "warning": "#f59e0b", "error": "#ef4444", "success": "#22c55e"}
    color = colors.get(alert_type, "#666")
    html_body = f"""
    <html><body style="font-family: Arial, sans-serif; padding: 20px;">
        <div style="border-left: 4px solid {color}; padding-left: 15px;">
            <h2 style="color: {color};">{subject}</h2><p>{body}</p>
        </div><hr>
        <p style="color: #666; font-size: 12px;">Dashboard SECOP - Gobernación de Risaralda<br>
        {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}</p>
    </body></html>"""
    msg.attach(MIMEText(html_body, 'html'))
    with smtplib.SMTP(smtp_server, smtp_port) as server:
        server.starttls()
        server.login(smtp_user, smtp_password)
        server.send_message(msg)

@app.post("/api/alerts", response_model=schemas.AlertResponse)
def create_alert(
    alert: schemas.AlertCreate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    db_alert = models.Alert(
        title=alert.title, message=alert.message, alert_type=alert.alert_type,
        created_by=current_user.id, recipient_email=alert.recipient_email, sent=alert.send_immediately
    )
    db.add(db_alert)
    if alert.send_immediately and alert.recipient_email:
        try:
            send_email_alert(to_email=alert.recipient_email, subject=f"🔔 {alert.title}", body=alert.message, alert_type=alert.alert_type)
            db_alert.sent = True
        except Exception as e:
            print(f"Error enviando alerta: {e}")
    db.commit()
    db.refresh(db_alert)
    return db_alert

@app.get("/api/alerts", response_model=List[schemas.AlertResponse])
def list_alerts(
    skip: int = 0, limit: int = 50,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    alerts = db.query(models.Alert).filter(
        models.Alert.created_by == current_user.id
    ).offset(skip).limit(limit).all()
    return alerts

print("✅ API lista - Endpoints registrados:")
print("   GET  /")
print("   GET  /api/health")
print("   GET  /api/kpis")
print("   GET  /api/contracts")
print("   POST /api/contracts")
print("   GET  /api/contracts/{id}")
print("   POST /api/users")
print("   POST /api/load-data")
print("   GET  /api/data-stats")
print("   GET  /api/export/excel")
print("   GET  /api/export/csv")
print("   GET  /api/export/pdf")
print("   POST /api/auth/register ← NUEVO")
print("   POST /api/auth/login ← NUEVO")
print("   GET  /api/auth/me ← NUEVO")
print("   PUT  /api/auth/me ← NUEVO")
print("   GET  /api/auth/users ← NUEVO (admin)")
print("   POST /api/alerts ← NUEVO")
print("   GET  /api/alerts ← NUEVO")