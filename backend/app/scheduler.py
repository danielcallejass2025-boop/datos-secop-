from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.orm import Session
from .database import SessionLocal
from .extractor import DataExtractor
import logging

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()

def job_actualizar_datos():
    """Job automático para actualizar datos cada 6 horas"""
    try:
        logger.info("🔄 Iniciando actualización automática de datos...")
        db = SessionLocal()
        extractor = DataExtractor()
        extractor.extract_and_load(db)
        logger.info("✅ Actualización automática completada")
    except Exception as e:
        logger.error(f"❌ Error en actualización automática: {e}")
    finally:
        db.close()

def start_scheduler():
    """Iniciar el scheduler"""
    # Ejecutar cada 6 horas
    scheduler.add_job(
        job_actualizar_datos,
        trigger=CronTrigger(hour="0,6,12,18"),  # Cada 6 horas
        id="actualizar_datos",
        replace_existing=True
    )
    scheduler.start()
    logger.info("⏰ Scheduler iniciado - Actualización cada 6 horas")

def stop_scheduler():
    """Detener el scheduler"""
    scheduler.shutdown()