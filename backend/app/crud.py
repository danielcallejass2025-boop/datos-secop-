from sqlalchemy.orm import Session
from sqlalchemy import func
from . import models, schemas
from passlib.context import CryptContext
from datetime import datetime, timedelta
from sqlalchemy.exc import IntegrityError

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# User CRUD
def get_user(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def get_user_by_username(db: Session, username: str):
    return db.query(models.User).filter(models.User.username == username).first()

def create_user(db: Session, user: schemas.UserCreate):
    hashed_password = pwd_context.hash(user.password)
    db_user = models.User(
        email=user.email,
        username=user.username,
        hashed_password=hashed_password,
        full_name=user.full_name,
        role=user.role
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

# Contract CRUD
def get_contracts(db: Session, skip: int = 0, limit: int = 10):
    contracts = db.query(models.Contract).offset(skip).limit(limit).all()
    total = db.query(func.count(models.Contract.id)).scalar()
    return contracts, total

def get_contract(db: Session, contract_id: int):
    return db.query(models.Contract).filter(models.Contract.id == contract_id).first()



def create_contract(db: Session, contract: schemas.ContractCreate):

    existing_contract = db.query(models.Contract).filter(
        models.Contract.proceso_id == contract.proceso_id
    ).first()

    if existing_contract:
        return existing_contract  # Si ya existe, no lo vuelve a insertar

    try:
        db_contract = models.Contract(**contract.model_dump())
        db.add(db_contract)
        db.commit()
        db.refresh(db_contract)
        return db_contract

    except IntegrityError:
        db.rollback()
        return None

def get_kpis(db: Session):
    total_contratos = db.query(func.count(models.Contract.id)).scalar() or 0
    valor_total = db.query(func.sum(models.Contract.valor_contrato)).scalar() or 0
    proveedores_activos = db.query(func.count(func.distinct(models.Contract.proveedor))).scalar() or 0
    
    return {
        "total_contratos": total_contratos,
        "valor_total": valor_total,
        "proveedores_activos": proveedores_activos,
        "alertas": 0
    }

# Funciones adicionales para filtros
def get_unique_proveedores(db: Session):
    """Obtener lista de proveedores únicos"""
    return db.query(models.Contract.proveedor).distinct().all()

def get_unique_municipios(db: Session):
    """Obtener lista de municipios únicos"""
    return db.query(models.Contract.municipio).distinct().all()

def get_unique_estados(db: Session):
    """Obtener lista de estados únicos"""
    return db.query(models.Contract.estado).distinct().all()