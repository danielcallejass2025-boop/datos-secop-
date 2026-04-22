import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import requests
from datetime import datetime
import sys
sys.path.append('..')
sys.path.append('../utils')
from utils.styling import get_custom_css

st.set_page_config(
    page_title="Análisis Geográfico | SECOP",
    page_icon="🗺️",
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
        <h1 style="margin: 0;">Análisis Geográfico</h1>
        <p style="margin: 0.5rem 0 0 0;">Distribución territorial de contratos</p>
    </div>
""", unsafe_allow_html=True)

# Cargar datos
with st.spinner("Cargando datos..."):
    por_municipio = fetch_data("/api/charts/por-municipio")
    contratos = fetch_data("/api/contracts", {"limit": 1000})

# Tabs
tab1, tab2 = st.tabs(["Mapa de Calor", "Análisis por Departamento"])

with tab1:
    st.markdown("### Distribución por Municipio")
    
    if por_municipio and len(por_municipio) > 0:
        df_mun = pd.DataFrame(por_municipio)
        
        col1, col2 = st.columns([2, 1])
        
        with col1:
            # Mapa de calor simulado (barras horizontales)
            fig = px.bar(
                df_mun.head(20),
                x="cantidad",
                y="municipio",
                orientation="h",
                color="cantidad",
                color_continuous_scale="Reds",
                title="Top 20 Municipios por Número de Contratos"
            )
            fig.update_layout(
                height=600,
                showlegend=False,
                xaxis_title="Número de Contratos",
                yaxis_title="Municipio"
            )
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            st.markdown("#### Estadísticas por Municipio")
            
            st.metric(
                "Total Municipios",
                len(df_mun),
                help="Municipios con contratos registrados"
            )
            
            st.markdown("---")
            
            top_mun = df_mun.iloc[0] if len(df_mun) > 0 else None
            if top_mun is not None:
                st.metric(
                    "Municipio líder",
                    top_mun["municipio"],
                    f"{top_mun['cantidad']} contratos"
                )
            
            st.markdown("---")
            st.dataframe(
                df_mun.head(10),
                use_container_width=True,
                height=400
            )
    else:
        st.info("No hay datos geográficos disponibles")

with tab2:
    st.markdown("### Análisis por Departamento")
    
    if contratos and contratos.get("data"):
        df = pd.DataFrame(contratos["data"])
        
        if "departamento" in df.columns:
            depto_counts = df["departamento"].value_counts().reset_index()
            depto_counts.columns = ["Departamento", "Contratos"]
            
            col1, col2 = st.columns(2)
            
            with col1:
                fig = px.pie(
                    depto_counts,
                    values="Contratos",
                    names="Departamento",
                    title="Distribución por Departamento",
                    hole=0.4
                )
                fig.update_traces(textposition="inside", textinfo="percent+label")
                fig.update_layout(height=500)
                st.plotly_chart(fig, use_container_width=True)
            
            with col2:
                fig = px.bar(
                    depto_counts,
                    x="Departamento",
                    y="Contratos",
                    color="Contratos",
                    color_continuous_scale="Blues",
                    title="Contratos por Departamento"
                )
                fig.update_layout(height=500, xaxis_tickangle=-45)
                st.plotly_chart(fig, use_container_width=True)
            
            # Tabla detallada
            st.markdown("---")
            st.markdown("#### Detalle por Departamento")
            st.dataframe(depto_counts, use_container_width=True)
    else:
        st.info("No hay datos disponibles")

# Footer
st.markdown("---")
st.caption(f"Actualizado: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")