import streamlit as st
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
from plotly.subplots import make_subplots
import requests
from datetime import datetime
import sys
sys.path.append('..')
sys.path.append('../utils')
from utils.styling import get_custom_css

st.set_page_config(
    page_title="Tendencias | SECOP",
    page_icon="📈",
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
        <h1 style="margin: 0;">Análisis de Tendencias</h1>
        <p style="margin: 0.5rem 0 0 0;">Evolución temporal de la contratación</p>
    </div>
""", unsafe_allow_html=True)

# Cargar datos
with st.spinner("Cargando datos..."):
    tendencia = fetch_data("/api/charts/tendencia-mensual")
    contratos = fetch_data("/api/contracts", {"limit": 1000})

# Tabs
tab1, tab2, tab3 = st.tabs(["Tendencia Mensual", "Análisis Anual", "Proyecciones"])

with tab1:
    st.markdown("### Evolución Mensual de Contratos")
    
    if tendencia and len(tendencia) > 0:
        df = pd.DataFrame(tendencia)
        df["mes"] = pd.to_datetime(df["mes"])
        df = df.sort_values("mes")
        df["mes_fmt"] = df["mes"].dt.strftime("%Y-%m")
        
        # Gráfico combinado
        fig = make_subplots(specs=[[{"secondary_y": True}]])
        
        fig.add_trace(
            go.Bar(
                x=df["mes_fmt"],
                y=df["cantidad"],
                name="Cantidad",
                marker_color="#667eea"
            ),
            secondary_y=False
        )
        
        fig.add_trace(
            go.Scatter(
                x=df["mes_fmt"],
                y=df["valor"],
                name="Valor Total",
                mode="lines+markers",
                line=dict(color="#48bb78", width=3)
            ),
            secondary_y=True
        )
        
        fig.update_layout(
            title="Cantidad y Valor de Contratos por Mes",
            xaxis_title="Mes",
            height=500,
            legend=dict(orientation="h", y=1.02)
        )
        
        fig.update_yaxes(title_text="Número de Contratos", secondary_y=False)
        fig.update_yaxes(title_text="Valor (COP)", secondary_y=True)
        
        st.plotly_chart(fig, use_container_width=True)
        
        # Métricas
        st.markdown("---")
        col1, col2, col3 = st.columns(3)
        
        with col1:
            total_contratos = df["cantidad"].sum()
            st.metric("Total Contratos", f"{total_contratos:,}".replace(",", "."))
        
        with col2:
            total_valor = df["valor"].sum()
            st.metric("Valor Total", f"${total_valor:,.0f}".replace(",", "."))
        
        with col3:
            promedio_mensual = df["cantidad"].mean()
            st.metric("Promedio Mensual", f"{promedio_mensual:.1f}")
        
        # Tabla de datos
        st.markdown("---")
        st.markdown("#### Datos Detallados por Mes")
        st.dataframe(
            df[["mes_fmt", "cantidad", "valor"]],
            use_container_width=True,
            height=300
        )
    else:
        st.info("No hay datos de tendencia disponibles")

with tab2:
    st.markdown("### Análisis por Año")
    
    if tendencia and len(tendencia) > 0:
        df = pd.DataFrame(tendencia)
        df["año"] = df["mes"].apply(lambda x: str(x)[:4])
        
        df_anual = df.groupby("año").agg({
            "cantidad": "sum",
            "valor": "sum"
        }).reset_index()
        
        col1, col2 = st.columns(2)
        
        with col1:
            fig = px.bar(
                df_anual,
                x="año",
                y="cantidad",
                title="Contratos por Año",
                color="cantidad",
                color_continuous_scale="Blues"
            )
            fig.update_layout(height=400)
            st.plotly_chart(fig, use_container_width=True)
        
        with col2:
            fig = px.line(
                df_anual,
                x="año",
                y="valor",
                title="Valor Total por Año",
                markers=True
            )
            fig.update_layout(height=400)
            st.plotly_chart(fig, use_container_width=True)
    else:
        st.info("No hay datos disponibles")

with tab3:
    st.markdown("### Proyecciones y Análisis Predictivo")
    
    st.info("🔮 Módulo de proyecciones en desarrollo")
    
    st.markdown("""
    #### Próximas funcionalidades:
    
    - **Proyección de contratación** para los próximos meses
    - **Detección de tendencias** estacionales
    - **Alertas tempranas** de desviaciones
    - **Análisis comparativo** año vs año
    - **Predicción de valores** contractuales
    """)

# Footer
st.markdown("---")
st.caption(f"Actualizado: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")