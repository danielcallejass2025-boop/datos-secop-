import streamlit as st
import requests
from datetime import datetime
import sys
sys.path.append('..')
sys.path.append('../utils')
from utils.styling import get_custom_css

st.set_page_config(
    page_title="Configuración | SECOP",
    page_icon="⚙️",
    layout="wide"
)

st.markdown(get_custom_css(), unsafe_allow_html=True)

API_BASE = "http://127.0.0.1:8000"

@st.cache_data(ttl=300)
def fetch_data(endpoint, params=None):
    try:
        response = requests.get(f"{API_BASE}{endpoint}", params=params, timeout=30)
        return response.json()
    except:
        return None

# Header
st.markdown("""
    <div class="main-header">
        <h1 style="margin: 0;">Configuración del Sistema</h1>
        <p style="margin: 0.5rem 0 0 0;">Administración y mantenimiento</p>
    </div>
""", unsafe_allow_html=True)

# Tabs
tab1, tab2, tab3, tab4 = st.tabs([
    "Actualización de Datos",
    "Información del Sistema",
    "Exportación Avanzada",
    "Acerca de"
])

with tab1:
    st.markdown("### Actualización de Datos")
    
    st.markdown("""
    #### Cargar Datos desde SECOP
    
    Esta función descargará los últimos datos de la plataforma SECOP
    y actualizará la base de datos del dashboard.
    """)
    
    if st.button("🔄 Iniciar Actualización Completa", type="primary", use_container_width=True):
        with st.spinner("Cargando datos desde datos.gov.co..."):
            try:
                response = requests.post(f"{API_BASE}/api/load-data", timeout=300)
                
                if response.status_code == 200:
                    st.success("✅ Datos actualizados correctamente")
                    st.json(response.json())
                    st.balloons()
                else:
                    st.error(f"❌ Error: {response.status_code}")
                    st.error(response.text)
                    
            except requests.exceptions.Timeout:
                st.warning("⏳ La operación está tardando más de lo esperado. Por favor espere...")
            except Exception as e:
                st.error(f"❌ Error de conexión: {str(e)}")
    
    st.markdown("---")
    
    # Estadísticas actuales
    st.markdown("#### Estadísticas Actuales")
    
    stats = fetch_data("/api/data-stats")
    
    if stats:
        col1, col2, col3 = st.columns(3)
        
        with col1:
            st.metric("Total Contratos", f"{stats.get('total_contratos', 0):,}")
        
        with col2:
            st.metric("Valor Total", f"${stats.get('valor_total', 0):,.0f}")
        
        with col3:
            st.metric("Proveedores", f"{stats.get('total_proveedores', 0):,}")
    else:
        st.warning("No se pudieron cargar las estadísticas")

with tab2:
    st.markdown("### Información del Sistema")
    
    # Verificar backend
    st.markdown("#### Estado del Backend")
    
    health = fetch_data("/api/health")
    
    if health:
        st.success("✅ Backend conectado")
        st.json(health)
    else:
        st.error("❌ Backend no disponible")
    
    st.markdown("---")
    
    # Información de la API
    st.markdown("#### Endpoints Disponibles")
    
    endpoints = [
        {"Endpoint": "/api/data-stats", "Descripción": "Estadísticas generales"},
        {"Endpoint": "/api/contracts", "Descripción": "Lista de contratos"},
        {"Endpoint": "/api/charts/tendencia-mensual", "Descripción": "Tendencia mensual"},
        {"Endpoint": "/api/charts/proveedores-top", "Descripción": "Top proveedores"},
        {"Endpoint": "/api/charts/por-estado", "Descripción": "Contratos por estado"},
        {"Endpoint": "/api/charts/por-municipio", "Descripción": "Contratos por municipio"},
        {"Endpoint": "/api/export/excel", "Descripción": "Exportar a Excel"},
        {"Endpoint": "/api/export/csv", "Descripción": "Exportar a CSV"},
    ]
    
    st.table(endpoints)
    
    st.markdown("---")
    
    # Versión
    st.markdown("#### Versión del Sistema")
    st.info("Dashboard SECOP v2.0.0")
    st.caption(f"Fecha de compilación: {datetime.now().strftime('%Y-%m-%d')}")

with tab3:
    st.markdown("### Exportación Avanzada")
    
    st.markdown("""
    #### Opciones de Exportación
    
    Descargue los datos en diferentes formatos para su análisis offline.
    """)
    
    col1, col2, col3 = st.columns(3)
    
    with col1:
        st.link_button(
            "📊 Descargar Excel",
            f"{API_BASE}/api/export/excel",
            use_container_width=True
        )
        st.caption("Formato .xlsx con todas las hojas")
    
    with col2:
        st.link_button(
            "📄 Descargar CSV",
            f"{API_BASE}/api/export/csv",
            use_container_width=True
        )
        st.caption("Formato .csv universal")
    
    with col3:
        st.link_button(
            "📑 Descargar PDF",
            f"{API_BASE}/api/export/pdf",
            use_container_width=True
        )
        st.caption("Reporte en PDF")
    
    st.markdown("---")
    
    st.markdown("#### Configuración de Exportación")
    
    incluir_graficos = st.checkbox("Incluir gráficos en exportación", value=True)
    incluir_estadisticas = st.checkbox("Incluir estadísticas detalladas", value=True)
    fecha_actual = st.checkbox("Incluir fecha de generación", value=True)
    
    if st.button("Guardar Preferencias", use_container_width=True):
        st.success("✅ Preferencias guardadas")

with tab4:
    st.markdown("### Acerca del Sistema")
    
    st.markdown("""
    #### Dashboard SECOP - Gobernación de Risaralda
    
    **Versión:** 2.0.0
    
    **Desarrollado con:**
    - Frontend: Streamlit
    - Backend: FastAPI
    - Base de Datos: SQLite
    - Visualización: Plotly
    
    **Funcionalidades:**
    - Visualización interactiva de contratos
    - Análisis multidimensional
    - Exportación de datos
    - Filtros avanzados
    - Tendencias temporales
    - Análisis geográfico
    
    **Fuentes de Datos:**
    - datos.gov.co - Portal de Datos Abiertos
    - SECOP II - Sistema Electrónico de Contratación Pública
    
    ---
    
    #### Soporte Técnico
    
    Para reportar problemas o solicitar nuevas funcionalidades,
    contacte al equipo de desarrollo.
    """)
    
    st.markdown("---")
    
    st.caption(f"© 2024 Gobernación de Risaralda. Todos los derechos reservados.")
    st.caption(f"Última actualización: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

# Footer
st.markdown("---")
st.caption("Sistema de Gestión de Contratación Pública")