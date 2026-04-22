import streamlit as st
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
import requests
from datetime import datetime
import sys
sys.path.append('..')
sys.path.append('../utils')
from utils.styling import get_custom_css

st.set_page_config(
    page_title="Análisis Detallado | SECOP",
    page_icon="📊",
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
        <h1 style="margin: 0;">Análisis Detallado de Contratos</h1>
        <p style="margin: 0.5rem 0 0 0;">Exploración multidimensional de datos</p>
    </div>
""", unsafe_allow_html=True)

# Cargar datos
with st.spinner("Cargando datos..."):
    contratos = fetch_data("/api/contracts", {"limit": 1000})
    por_estado = fetch_data("/api/charts/por-estado")
    por_modalidad = fetch_data("/api/charts/por-modalidad")
    proveedores = fetch_data("/api/charts/proveedores-top", {"limit": 20})

if not contratos or not contratos.get("data"):
    st.error("No hay datos disponibles")
    st.stop()

df = pd.DataFrame(contratos["data"])

# Tabs para diferentes análisis
tab1, tab2, tab3, tab4, tab5 = st.tabs([
    "Análisis por Entidad",
    "Análisis por Valor",
    "Análisis Temporal",
    "Análisis por Proveedor",
    "Análisis por Modalidad"
])

with tab1:
    st.markdown("### Distribución por Entidad")
    
    if "entidad" in df.columns:
        entidad_counts = df["entidad"].value_counts().head(15).reset_index()
        entidad_counts.columns = ["Entidad", "Cantidad"]
        
        col1, col2 = st.columns(2)
        
        with col1:
            fig = px.bar(
                entidad_counts,
                x="Cantidad",
                y="Entidad",
                orientation="h",
                color="Cantidad",
                color_continuous_scale="Blues",
                title="Top 15 Entidades"
            )
            fig.update_layout(height=500, showlegend=False)
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            st.markdown("#### Estadísticas por Entidad")
            st.dataframe(entidad_counts, use_container_width=True, height=500)

with tab2:
    st.markdown("### Análisis de Valores Contractuales")
    
    if "valor_contrato" in df.columns:
        df["valor_contrato"] = pd.to_numeric(df["valor_contrato"], errors='coerce')
        
        col1, col2, col3 = st.columns(3)
        
        with col1:
            st.metric(
                "Valor Total",
                f"${df['valor_contrato'].sum():,.0f}".replace(",", "."),
                help="Suma total de todos los contratos"
            )
        
        with col2:
            st.metric(
                "Valor Promedio",
                f"${df['valor_contrato'].mean():,.0f}".replace(",", "."),
                help="Promedio por contrato"
            )
        
        with col3:
            st.metric(
                "Valor Mediano",
                f"${df['valor_contrato'].median():,.0f}".replace(",", "."),
                help="Valor mediano"
            )
        
        st.markdown("---")
        
        col1, col2 = st.columns(2)
        
        with col1:
            fig = px.histogram(
                df,
                x="valor_contrato",
                nbinsx=50,
                title="Distribución de Valores",
                labels={"valor_contrato": "Valor del Contrato (COP)"}
            )
            fig.update_layout(height=400)
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            df_top = df.nlargest(15, "valor_contrato")
            fig = px.bar(
                df_top,
                x="valor_contrato",
                y="numero_contrato",
                orientation="h",
                title="Top 15 Contratos por Valor",
                labels={"valor_contrato": "Valor", "numero_contrato": "Contrato"}
            )
            fig.update_layout(height=400)
            st.plotly_chart(fig, use_container_width=True)

with tab3:
    st.markdown("### Análisis Temporal")
    
    if "fecha_inicio" in df.columns:
        df["fecha_inicio"] = pd.to_datetime(df["fecha_inicio"], errors='coerce')
        df["año"] = df["fecha_inicio"].dt.year
        df["mes"] = df["fecha_inicio"].dt.month
        
        col1, col2 = st.columns(2)
        
        with col1:
            año_counts = df["año"].value_counts().sort_index().reset_index()
            año_counts.columns = ["Año", "Contratos"]
            
            fig = px.line(
                año_counts,
                x="Año",
                y="Contratos",
                markers=True,
                title="Contratos por Año"
            )
            fig.update_layout(height=400)
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            mes_counts = df["mes"].value_counts().sort_index().reset_index()
            mes_counts.columns = ["Mes", "Contratos"]
            mes_counts["Mes"] = mes_counts["Mes"].map({
                1: "Ene", 2: "Feb", 3: "Mar", 4: "Abr",
                5: "May", 6: "Jun", 7: "Jul", 8: "Ago",
                9: "Sep", 10: "Oct", 11: "Nov", 12: "Dic"
            })
            
            fig = px.bar(
                mes_counts,
                x="Mes",
                y="Contratos",
                title="Contratos por Mes",
                color="Contratos",
                color_continuous_scale="Blues"
            )
            fig.update_layout(height=400)
            st.plotly_chart(fig, use_container_width=True)

with tab4:
    st.markdown("### Análisis por Proveedor")
    
    if proveedores and len(proveedores) > 0:
        df_prov = pd.DataFrame(proveedores)
        
        col1, col2 = st.columns(2)
        
        with col1:
            fig = px.bar(
                df_prov.head(15),
                x="valor_total",
                y="proveedor",
                orientation="h",
                title="Top 15 Proveedores por Valor Total",
                color="valor_total",
                color_continuous_scale="Viridis"
            )
            fig.update_layout(height=500, showlegend=False)
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            fig = px.scatter(
                df_prov,
                x="total_contratos",
                y="valor_total",
                size="valor_total",
                hover_data=["proveedor"],
                title="Proveedores: Cantidad vs Valor",
                labels={"total_contratos": "Total Contratos", "valor_total": "Valor Total"}
            )
            fig.update_layout(height=500)
            st.plotly_chart(fig, use_container_width=True)

with tab5:
    st.markdown("### Análisis por Modalidad de Contratación")
    
    if por_modalidad and len(por_modalidad) > 0:
        df_modalidad = pd.DataFrame(por_modalidad)
        
        col1, col2 = st.columns(2)
        
        with col1:
            fig = px.pie(
                df_modalidad,
                values="cantidad",
                names="modalidad",
                title="Distribución por Modalidad",
                hole=0.4
            )
            fig.update_traces(textposition="inside", textinfo="percent+label")
            fig.update_layout(height=500)
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            fig = px.bar(
                df_modalidad,
                x="modalidad",
                y="valor",
                title="Valor por Modalidad",
                color="valor",
                color_continuous_scale="Blues"
            )
            fig.update_layout(height=500, xaxis_tickangle=-45)
            st.plotly_chart(fig, use_container_width=True)

# Footer
st.markdown("---")
st.caption(f"Actualizado: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")