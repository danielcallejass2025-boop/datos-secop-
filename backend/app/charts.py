from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from .database import get_db
from . import models
from datetime import datetime, timedelta

router = APIRouter(prefix="/api/charts", tags=["Charts"])

@router.get("/tendencia-mensual")
def get_tendencia_mensual(db: Session = Depends(get_db)):
    """Contratos por mes - Para gráfica de líneas"""
    results = db.query(
        extract('year', models.Contract.fecha_inicio).label('year'),
        extract('month', models.Contract.fecha_inicio).label('month'),
        func.count(models.Contract.id).label('total'),
        func.sum(models.Contract.valor_contrato).label('valor_total')
    ).filter(
        models.Contract.fecha_inicio.isnot(None)
    ).group_by(
        extract('year', models.Contract.fecha_inicio),
        extract('month', models.Contract.fecha_inicio)
    ).order_by(
        extract('year', models.Contract.fecha_inicio),
        extract('month', models.Contract.fecha_inicio)
    ).all()
    
    return [
        {
            "mes": f"{int(r.year)}-{int(r.month):02d}",
            "cantidad": r.total,
            "valor": float(r.valor_total) if r.valor_total else 0
        }
        for r in results
    ]

@router.get("/proveedores-top")
def get_proveedores_top(limit: int = 10, db: Session = Depends(get_db)):
    """Top proveedores por valor - Para gráfica de barras"""
    results = db.query(
        models.Contract.proveedor,
        func.count(models.Contract.id).label('total_contratos'),
        func.sum(models.Contract.valor_contrato).label('valor_total')
    ).filter(
        models.Contract.proveedor.isnot(None),
        models.Contract.proveedor != "No Definido",
        models.Contract.proveedor != ""
    ).group_by(
        models.Contract.proveedor
    ).order_by(
        func.sum(models.Contract.valor_contrato).desc()
    ).limit(limit).all()
    
    return [
        {
            "proveedor": r.proveedor,
            "total_contratos": r.total_contratos,
            "valor_total": float(r.valor_total) if r.valor_total else 0
        }
        for r in results
    ]

@router.get("/por-estado")
def get_por_estado(db: Session = Depends(get_db)):
    """Contratos por estado - Para gráfica de pastel"""
    results = db.query(
        models.Contract.estado,
        func.count(models.Contract.id).label('total'),
        func.sum(models.Contract.valor_contrato).label('valor_total')
    ).group_by(
        models.Contract.estado
    ).all()
    
    return [
        {
            "estado": r.estado or "Sin Estado",
            "cantidad": r.total,
            "valor": float(r.valor_total) if r.valor_total else 0
        }
        for r in results
    ]

@router.get("/por-municipio")
def get_por_municipio(db: Session = Depends(get_db)):
    """Contratos por municipio - Para mapa o barras"""
    results = db.query(
        models.Contract.municipio,
        func.count(models.Contract.id).label('total'),
        func.sum(models.Contract.valor_contrato).label('valor_total')
    ).filter(
        models.Contract.municipio.isnot(None),
        models.Contract.municipio != ""
    ).group_by(
        models.Contract.municipio
    ).order_by(
        func.count(models.Contract.id).desc()
    ).limit(20).all()
    
    return [
        {
            "municipio": r.municipio,
            "cantidad": r.total,
            "valor": float(r.valor_total) if r.valor_total else 0
        }
        for r in results
    ]

@router.get("/por-modalidad")
def get_por_modalidad(db: Session = Depends(get_db)):
    """Contratos por modalidad de contratación"""
    results = db.query(
        models.Contract.modalidad_contratacion,
        func.count(models.Contract.id).label('total'),
        func.sum(models.Contract.valor_contrato).label('valor_total')
    ).group_by(
        models.Contract.modalidad_contratacion
    ).all()
    
    return [
        {
            "modalidad": r.modalidad_contratacion or "Sin Modalidad",
            "cantidad": r.total,
            "valor": float(r.valor_total) if r.valor_total else 0
        }
        for r in results
    ]