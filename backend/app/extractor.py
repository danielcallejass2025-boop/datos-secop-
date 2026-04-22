import requests
from sqlalchemy.orm import Session
from . import models
from datetime import datetime
import logging
import re

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class DataExtractor:
    def __init__(self, api_url: str = "https://www.datos.gov.co/resource/qpck-vajt.json"):
        self.api_url = api_url.strip().rstrip('/')
        self.limit = 50000
        
    def fetch_data(self, limit: int = None) -> list:
        """Extraer TODOS los datos con paginación"""
        all_data = []
        
        try:
            if not limit:
                offset = 0
                page_size = 10000
                
                logger.info("🔄 Iniciando descarga con paginación...")
                
                while True:
                    url = f"{self.api_url}?$limit={page_size}&$offset={offset}"
                    logger.info(f"📥 Página: offset={offset}")
                    
                    response = requests.get(url, timeout=120)
                    response.raise_for_status()
                    
                    data = response.json()
                    
                    if not data:
                        logger.info("✅ No hay más datos")
                        break
                        
                    all_data.extend(data)
                    offset += page_size
                    
                    logger.info(f"✅ Acumulados: {len(all_data)}")
                    
                    if len(data) < page_size:
                        logger.info("✅ Fin de datos")
                        break
                        
            else:
                url = f"{self.api_url}?$limit={limit}"
                logger.info(f"📥 Conectando: {url}")
                
                response = requests.get(url, timeout=120)
                response.raise_for_status()
                all_data = response.json()
                logger.info(f"✅ {len(all_data)} registros")
            
            logger.info(f"🎉 Total: {len(all_data)} registros")
            return all_data
            
        except Exception as e:
            logger.error(f"❌ Error: {e}")
            return all_data
    
    def clean_and_transform(self, data: list) -> list:
        """Transformar TODOS los campos de datos.gov"""
        contracts = []
        
        for i, item in enumerate(data):
            try:
                contract = {
                    # Campos principales
                    "proceso_id": str(item.get("id_del_proceso", f"AUTO-{i+1}")).strip()[:100],
                    "numero_contrato": str(item.get("referencia_del_proceso", "")).strip()[:100],
                    "objeto_contratacion": str(item.get("nombre_del_procedimiento", "")).strip(),
                    "valor_contrato": self._parse_value(item.get("precio_base")),
                    "fecha_inicio": self._parse_date(item.get("fecha_de_publicacion_del")),
                    "fecha_fin": self._parse_date(item.get("fecha_de_apertura_efectiva")),
                    "proveedor": str(item.get("nombre_del_proveedor", "")).strip()[:200],
                    "nit_proveedor": str(item.get("nit_del_proveedor", "")).strip()[:50],
                    "entidad": str(item.get("entidad", "")).strip()[:100],
                    "nit_entidad": str(item.get("nit_entidad", "")).strip()[:50],
                    "estado": str(item.get("estado_del_procedimiento", "")).strip()[:50],
                    "municipio": str(item.get("ciudad_entidad", "")).strip()[:100],
                    "departamento": str(item.get("departamento_entidad", "")).strip()[:100],
                    "modalidad_contratacion": str(item.get("modalidad_de_contratacion", "")).strip()[:100],
                    
                    # Campos adicionales
                    "codigo_proyecto": str(item.get("codigo_proyecto", "")).strip()[:50],
                    "valor_inicial": self._parse_value(item.get("valor_inicial_del_contrato")),
                    "valor_actual": self._parse_value(item.get("valor_actual_del_contrato")),
                    "plazo_inicial": int(item.get("plazo_inicial_de_ejecucion_del_contrato") or 0),
                    "plazo_actual": int(item.get("plazo_actual_de_ejecucion_del_contrato") or 0),
                    "fecha_suscripcion": self._parse_date(item.get("fecha_de_suscripcion_del_contrato")),
                    "fecha_inicio_ejecucion": self._parse_date(item.get("fecha_de_inicio_de_ejecucion_del_contrato")),
                    "fecha_terminacion": self._parse_date(item.get("fecha_de_terminacion_del_contrato")),
                    "contratista": str(item.get("contratista", "")).strip()[:200],
                    "tipo_contrato": str(item.get("tipo_de_contrato", "")).strip()[:100],
                    "tipo_proceso": str(item.get("tipo_de_proceso", "")).strip()[:100],
                    "fuente_recursos": str(item.get("fuente_de_recursos", "")).strip()[:100],
                    "programa_presupuestal": str(item.get("programa_presupuestal", "")).strip()[:200],
                    "rubro_presupuestal": str(item.get("rubro_presupuestal", "")).strip()[:200],
                    "numero_cdp": str(item.get("numero_cdp", "")).strip()[:100],
                    "numero_oc": str(item.get("numero_oc", "")).strip()[:100],
                    "responsable": str(item.get("responsable", "")).strip()[:200],
                    "supervisor": str(item.get("supervisor", "")).strip()[:200],
                    "interventor": str(item.get("interventor", "")).strip()[:200],
                    "garantia": str(item.get("garantia", "")).strip()[:500],
                    "poliza_seguridad_social": str(item.get("poliza_de_seguridad_social", "")).strip()[:500],
                    "observaciones": str(item.get("observaciones", "")).strip(),
                    "url_documento": str(item.get("url_documento", "")).strip()[:500],
                    "url_proceso": str(item.get("url_proceso", "")).strip()[:500],
                }
                
                contracts.append(contract)
                
            except Exception as e:
                logger.warning(f"⚠️ Error en registro {i}: {e}")
                continue
        
        logger.info(f"🔄 {len(contracts)}/{len(data)} registros transformados")
        return contracts
    
    def save_to_database(self, db: Session, contracts: list):
        """Guardar contratos - FILTRANDO CAMPOS VÁLIDOS DEL MODELO"""
        try:
            logger.info("🗑️ Limpiando tabla...")
            db.query(models.Contract).delete()
            db.commit()
            
            logger.info(f"💾 Insertando {len(contracts)} contratos...")
            
            # Obtener columnas válidas del modelo Contract
            valid_columns = models.Contract.__table__.columns.keys()
            
            success = 0
            errors = 0
            
            for i, contract_data in enumerate(contracts):
                try:
                    # Filtrar solo campos que existen en el modelo
                    filtered_data = {
                        key: value for key, value in contract_data.items() 
                        if key in valid_columns
                    }
                    
                    new_contract = models.Contract(**filtered_data)
                    db.add(new_contract)
                    success += 1
                    
                    if (i + 1) % 500 == 0:
                        db.commit()
                        logger.info(f"💾 {i+1}/{len(contracts)}")
                        
                except Exception as e:
                    errors += 1
                    if errors <= 5:
                        logger.warning(f"⚠️ Registro {i} falló: {str(e)[:100]}")
                    continue
            
            db.commit()
            
            logger.info(f"✅ Guardados: {success}, Errores: {errors}")
            return True
            
        except Exception as e:
            db.rollback()
            logger.error(f"❌ Error grave: {e}")
            raise
    
    def _parse_value(self, value) -> float:
        if value is None:
            return 0.0
        try:
            if isinstance(value, (int, float)):
                return float(value)
            clean = re.sub(r'[^\d.]', '', str(value))
            return float(clean) if clean else 0.0
        except:
            return 0.0
    
    def _parse_date(self, date_str):
        if not date_str:
            return None
        try:
            for fmt in ["%Y-%m-%dT%H:%M:%S.%f", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d"]:
                try:
                    return datetime.strptime(str(date_str).strip(), fmt)
                except ValueError:
                    continue
            return None
        except:
            return None
    
    def extract_and_load(self, db: Session):
        logger.info("🚀 === INICIANDO ETL ===")
        
        raw_data = self.fetch_data()
        if not raw_data:
            logger.error("❌ No hay datos")
            return False
        
        contracts = self.clean_and_transform(raw_data)
        if not contracts:
            logger.error("❌ No se transformó")
            return False
        
        self.save_to_database(db, contracts)
        
        logger.info("✅ === ETL COMPLETADO ===")
        return True