import streamlit as st
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
from plotly.subplots import make_subplots
import requests
from datetime import datetime
import sys
sys.path.append('utils')
from utils.styling import get_custom_css

# Configuración de página
st.set_page_config(
    page_title="SECOP Dashboard | Gobernación de Risaralda",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Aplicar estilos personalizados
st.markdown(get_custom_css(), unsafe_allow_html=True)

API_BASE = "http://127.0.0.1:8000"

# Cache de datos
@st.cache_data(ttl=300)
def fetch_data(endpoint, params=None):
    try:
        response = requests.get(f"{API_BASE}{endpoint}", params=params, timeout=30)
        return response.json()
    except Exception as e:
        return None

def format_currency(value):
    if value is None or pd.isna(value):
        return "$0"
    return f"${int(value):,}".replace(",", ".")

def format_number(value):
    if value is None:
        return "0"
    return f"{int(value):,}".replace(",", ".")

# Sidebar profesional
with st.sidebar:
    st.markdown("<div style='text-align: center; padding: 1rem; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 10px; margin-bottom: 1rem;'>", unsafe_allow_html=True)
    st.image("https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Bandera_del_Departamento_de_Risaralda.svg/1200px-Bandera_del_Departamento_de_Risaralda.svg.png", width=150)
    st.markdown("</div>", unsafe_allow_html=True)
    
    st.markdown("### Panel de Control")
    st.markdown("---")
    
    if st.button("🔄 Actualizar Datos", use_container_width=True, type="primary"):
        st.cache_data.clear()
        st.rerun()
    
    st.markdown("---")
    
    # Filtros avanzados
    st.markdown("#### Filtros Globales")
    
    estados_data = fetch_data("/api/charts/por-estado")
    if estados_data:
        estado_filter = st.selectbox(
            "Estado del Contrato",
            ["Todos"] + [e["estado"] for e in estados_data if e["estado"]]
        )
    else:
        estado_filter = "Todos"
    
    municipios_data = fetch_data("/api/charts/por-municipio")
    if municipios_data:
        municipio_filter = st.selectbox(
            "Municipio",
            ["Todos"] + [m["municipio"] for m in municipios_data if m["municipio"]]
        )
    else:
        municipio_filter = "Todos"
    
    st.markdown("---")
    
    # Exportación
    st.markdown("#### Exportar Datos")
    col1, col2 = st.columns(2)
    with col1:
        st.link_button(
            "📊 Excel",
            f"{API_BASE}/api/export/excel",
            use_container_width=True
        )
    with col2:
        st.link_button(
            "📄 CSV",
            f"{API_BASE}/api/export/csv",
            use_container_width=True
        )
    
    st.markdown("---")
    st.caption(f"Última actualización: {datetime.now().strftime('%H:%M:%S')}")
    st.caption("SECOP Dashboard v2.0")

# Header principal
st.markdown("""
    <div class="main-header">
        <h1 style="margin: 0; font-size: 2.5rem;">Dashboard de Contratación Pública</h1>
        <p style="margin: 0.5rem 0 0 0; font-size: 1.1rem; opacity: 0.9;">Gobernación de Risaralda - Sistema SECOP</p>
    </div>
""", unsafe_allow_html=True)

# Verificar conexión
health = fetch_data("/api/health")
if not health:
    st.error("⚠️ No se pudo conectar con el backend")
    st.info("Verifique que el servidor FastAPI esté corriendo en http://127.0.0.1:8000")
    st.stop()

# Cargar datos
with st.spinner("Cargando datos..."):
    stats = fetch_data("/api/data-stats")
    contratos = fetch_data("/api/contracts", {"limit": 100})
    tendencia = fetch_data("/api/charts/tendencia-mensual")
    proveedores = fetch_data("/api/charts/proveedores-top", {"limit": 10})
    por_estado = fetch_data("/api/charts/por-estado")
    por_municipio = fetch_data("/api/charts/por-municipio")

# KPIs Principales
st.markdown("### Indicadores Clave de Desempeño")

col1, col2, col3, col4 = st.columns(4)

with col1:
    st.markdown(f"""
        <div class="metric-card">
            <div style="color: #718096; font-size: 0.9rem; margin-bottom: 0.5rem;">Total Contratos</div>
            <div style="font-size: 2rem; font-weight: 700; color: #667eea;">
                {format_number(stats.get('total_contratos', 0) if stats else 0)}
            </div>
            <div style="color: #48bb78; font-size: 0.8rem; margin-top: 0.5rem;">✓ Actualizado</div>
        </div>
    """, unsafe_allow_html=True)

with col2:
    valor_total = stats.get("valor_total", 0) if stats else 0
    st.markdown(f"""
        <div class="metric-card" style="border-left-color: #48bb78;">
            <div style="color: #718096; font-size: 0.9rem; margin-bottom: 0.5rem;">Valor Total Contratado</div>
            <div style="font-size: 1.8rem; font-weight: 700; color: #48bb78;">
                {format_currency(valor_total)}
            </div>
            <div style="color: #718096; font-size: 0.8rem; margin-top: 0.5rem;">
                {format_currency(valor_total/12)}/mes promedio
            </div>
        </div>
    """, unsafe_allow_html=True)

with col3:
    st.markdown(f"""
        <div class="metric-card" style="border-left-color: #ed8936;">
            <div style="color: #718096; font-size: 0.9rem; margin-bottom: 0.5rem;">Proveedores Activos</div>
            <div style="font-size: 2rem; font-weight: 700; color: #ed8936;">
                {format_number(stats.get('total_proveedores', 0) if stats else 0)}
            </div>
            <div style="color: #718096; font-size: 0.8rem; margin-top: 0.5rem;">Entidades únicas</div>
        </div>
    """, unsafe_allow_html=True)

with col4:
    ultimos = len(stats.get("ultimos_contratos", [])) if stats else 0
    st.markdown(f"""
        <div class="metric-card" style="border-left-color: #e53e3e;">
            <div style="color: #718096; font-size: 0.9rem; margin-bottom: 0.5rem;">Últimos Registros</div>
            <div style="font-size: 2rem; font-weight: 700; color: #e53e3e;">
                {ultimos}
            </div>
            <div style="color: #718096; font-size: 0.8rem; margin-top: 0.5rem;">Esta sesión</div>
        </div>
    """, unsafe_allow_html=True)

st.markdown("---")

# Gráficos Principales
col1, col2 = st.columns(2)

with col1:
    st.markdown('<div class="chart-container">', unsafe_allow_html=True)
    st.markdown("#### Tendencia de Contratación Mensual")
    
    if tendencia and len(tendencia) > 0:
        df_tendencia = pd.DataFrame(tendencia)
        df_tendencia["mes"] = df_tendencia["mes"].apply(lambda x: x[5:] if len(str(x)) > 4 else x)
        
        fig = go.Figure()
        fig.add_trace(go.Scatter(
            x=df_tendencia["mes"],
            y=df_tendencia["cantidad"],
            mode="lines+markers",
            name="Cantidad",
            line=dict(color="#667eea", width=3, shape='spline'),
            fill='tozeroy',
            fillcolor='rgba(102, 126, 234, 0.1)'
        ))
        fig.update_layout(
            xaxis_title="Período",
            yaxis_title="Número de Contratos",
            hovermode="x unified",
            template="plotly_white",
            height=350,
            showlegend=False,
            margin=dict(l=0, r=0, t=30, b=0)
        )
        st.plotly_chart(fig, use_container_width=True)
    else:
        st.info("Sin datos disponibles")
    st.markdown('</div>', unsafe_allow_html=True)

with col2:
    st.markdown('<div class="chart-container">', unsafe_allow_html=True)
    st.markdown("#### Top 10 Proveedores por Valor")
    
    if proveedores and len(proveedores) > 0:
        df_prov = pd.DataFrame(proveedores)
        df_prov["valor_millones"] = df_prov["valor_total"] / 1_000_000
        df_prov["proveedor_corto"] = df_prov["proveedor"].apply(lambda x: x[:40] + "..." if len(x) > 40 else x)
        
        fig = px.bar(
            df_prov,
            x="valor_millones",
            y="proveedor_corto",
            orientation="h",
            color="valor_millones",
            color_continuous_scale="Blues"
        )
        fig.update_layout(
            xaxis_title="Valor Contractual (Millones COP)",
            yaxis_title="",
            showlegend=False,
            template="plotly_white",
            height=350,
            margin=dict(l=0, r=0, t=30, b=60),
            yaxis=dict(tickfont=dict(size=9))
        )
        st.plotly_chart(fig, use_container_width=True)
    else:
        st.info("Sin datos disponibles")
    st.markdown('</div>', unsafe_allow_html=True)

# Segunda fila de gráficos
col1, col2 = st.columns(2)

with col1:
    st.markdown('<div class="chart-container">', unsafe_allow_html=True)
    st.markdown("#### Distribución por Estado del Contrato")
    
    if por_estado and len(por_estado) > 0:
        df_estado = pd.DataFrame(por_estado)
        
        fig = px.pie(
            df_estado,
            values="cantidad",
            names="estado",
            hole=0.4,
            color_discrete_sequence=px.colors.qualitative.Set2
        )
        fig.update_traces(textposition="inside", textinfo="percent+label")
        fig.update_layout(
            showlegend=True,
            template="plotly_white",
            height=350,
            margin=dict(l=0, r=0, t=30, b=0)
        )
        st.plotly_chart(fig, use_container_width=True)
    else:
        st.info("Sin datos disponibles")
    st.markdown('</div>', unsafe_allow_html=True)

with col2:
    st.markdown('<div class="chart-container">', unsafe_allow_html=True)
    st.markdown("#### Contratos por Municipio")
    
    if por_municipio and len(por_municipio) > 0:
        df_mun = pd.DataFrame(por_municipio[:10])
        
        fig = px.bar(
            df_mun,
            x="municipio",
            y="cantidad",
            color="cantidad",
            color_continuous_scale="Viridis"
        )
        fig.update_layout(
            xaxis_title="Municipio",
            yaxis_title="Cantidad de Contratos",
            showlegend=False,
            template="plotly_white",
            height=350,
            margin=dict(l=0, r=0, t=30, b=60),
            xaxis_tickangle=-45
        )
        st.plotly_chart(fig, use_container_width=True)
    else:
        st.info("Sin datos disponibles")
    st.markdown('</div>', unsafe_allow_html=True)

# Tabla de últimos contratos
st.markdown("---")
st.markdown("### Últimos Contratos Registrados")

if contratos and contratos.get("data"):
    df_contratos = pd.DataFrame(contratos["data"])
    
    # Columnas a mostrar
    cols_display = [
        "numero_contrato", "proveedor", "objeto_contratacion",
        "valor_contrato", "estado", "municipio", "fecha_inicio"
    ]
    
    df_display = df_contratos[[c for c in cols_display if c in df_contratos.columns]].copy()
    
    # Formatear valores
    if "valor_contrato" in df_display.columns:
        df_display["valor_contrato"] = df_display["valor_contrato"].apply(
            lambda x: f"${int(x):,}".replace(",", ".") if pd.notna(x) else "$0"
        )
    
    st.dataframe(
        df_display.head(20),
        use_container_width=True,
        hide_index=True,
        height=400
    )
    
    st.caption(f"Mostrando {min(20, len(df_contratos))} de {len(df_contratos)} contratos")
else:
    st.info("No hay contratos disponibles")

# Footer
st.markdown("---")
st.markdown("""
    <div style="text-align: center; color: #718096; padding: 2rem; background: #f7fafc; border-radius: 10px; margin-top: 2rem;">
        <p style="margin: 0;">Dashboard SECOP v2.0 | Gobernación de Risaralda</p>
        <p style="margin: 0.5rem 0 0 0; font-size: 0.9rem;">Desarrollado con Streamlit + FastAPI</p>
    </div>
""", unsafe_allow_html=True)