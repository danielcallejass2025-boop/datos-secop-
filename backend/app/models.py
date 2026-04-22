from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, Text, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class User(Base):
    __tablename__ = "users"
    __table_args__ = {'extend_existing': True}
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String)
    role = Column(String, default="visualizer")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    logs = relationship("AuditLog", back_populates="user")
class Contract(Base):
    __tablename__ = "contracts"
    __table_args__ = {'extend_existing': True}
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Campos principales
    proceso_id = Column(String, index=True)  # Sin unique=True
    numero_contrato = Column(String, index=True)
    objeto_contratacion = Column(Text)
    valor_contrato = Column(Float, default=0)
    fecha_inicio = Column(DateTime)
    fecha_fin = Column(DateTime)
    proveedor = Column(String)
    nit_proveedor = Column(String)
    entidad = Column(String)
    nit_entidad = Column(String)
    estado = Column(String, index=True)
    municipio = Column(String)
    departamento = Column(String)
    modalidad_contratacion = Column(String)
    
    # Campos adicionales de datos.gov
    codigo_proyecto = Column(String)
    valor_inicial = Column(Float)
    valor_actual = Column(Float)
    plazo_inicial = Column(Integer)
    plazo_actual = Column(Integer)
    fecha_suscripcion = Column(DateTime)
    fecha_inicio_ejecucion = Column(DateTime)
    fecha_terminacion = Column(DateTime)
    contratista = Column(String)
    tipo_contrato = Column(String)
    tipo_proceso = Column(String)
    fuente_recursos = Column(String)
    programa_presupuestal = Column(String)
    Rubro_presupuestal = Column(String)
    numero_cdp = Column(String)
    numero_oc = Column(String)
    responsable = Column(String)
    supervisor = Column(String)
    interventor = Column(String)
    garantia = Column(Text)
    poliza_seguridad_social = Column(Text)
    observaciones = Column(Text)
    url_documento = Column(String)
    url_proceso = Column(String)
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = {'extend_existing': True}
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    action = Column(String)
    table_name = Column(String)
    record_id = Column(Integer)
    old_values = Column(Text)
    new_values = Column(Text)
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    user = relationship("User", back_populates="logs")