import streamlit as st
import pandas as pd
import requests
from datetime import datetime
import sys
sys.path.append('..')
sys.path.append('../utils')
from utils.styling import get_custom_css

st.set_page_config(
    page_title="Explorador de Contratos | SECOP",
    page_icon="📋",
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
        <h1 style="margin: 0;">Explorador de Contratos</h1>
        <p style="margin: 0.5rem 0 0 0;">Búsqueda y filtrado avanzado</p>
    </div>
""", unsafe_allow_html=True)

# Sidebar de filtros
with st.sidebar:
    st.markdown("### Filtros Avanzados")
    st.markdown("---")
    
    # Búsqueda textual
    search_term = st.text_input("🔍 Buscar", placeholder="Número, proveedor, objeto...")
    
    # Filtro por estado
    estados_data = fetch_data("/api/charts/por-estado")
    if estados_data:
        estado_filter = st.selectbox(
            "Estado",
            ["Todos"] + [e["estado"] for e in estados_data if e["estado"]]
        )
    else:
        estado_filter = "Todos"
    
    # Filtro por municipio
    municipios_data = fetch_data("/api/charts/por-municipio")
    if municipios_data:
        municipio_filter = st.selectbox(
            "Municipio",
            ["Todos"] + [m["municipio"] for m in municipios_data if m["municipio"]]
        )
    else:
        municipio_filter = "Todos"
    
    # Filtro por valor
    st.markdown("---")
    st.markdown("#### Filtro por Valor")
    min_valor = st.slider(
        "Valor mínimo (COP)",
        min_value=0,
        max_value=100_000_000,
        value=0,
        step=1_000_000
    )
    
    max_valor = st.slider(
        "Valor máximo (COP)",
        min_value=0,
        max_value=1_000_000_000,
        value=1_000_000_000,
        step=1_000_000
    )
    
    # Filtro por fecha
    st.markdown("---")
    st.markdown("#### Filtro por Fecha")
    fecha_inicio = st.date_input("Fecha inicio", value=None)
    fecha_fin = st.date_input("Fecha fin", value=None)
    
    # Botón aplicar filtros
    st.markdown("---")
    if st.button("Aplicar Filtros", use_container_width=True, type="primary"):
        st.rerun()

# Cargar datos
with st.spinner("Cargando contratos..."):
    contratos = fetch_data("/api/contracts", {"limit": 1000})

if not contratos or not contratos.get("data"):
    st.error("No hay datos disponibles")
    st.stop()

df = pd.DataFrame(contratos["data"])

# Aplicar filtros
df_filtered = df.copy()

if search_term:
    mask = df_filtered.apply(lambda row: row.astype(str).str.contains(search_term, case=False, na=False).any(), axis=1)
    df_filtered = df_filtered[mask]

if estado_filter != "Todos":
    df_filtered = df_filtered[df_filtered["estado"].astype(str).str.contains(estado_filter, case=False, na=False)]

if municipio_filter != "Todos":
    df_filtered = df_filtered[df_filtered["municipio"].astype(str).str.contains(municipio_filter, case=False, na=False)]

if "valor_contrato" in df_filtered.columns:
    df_filtered["valor_contrato"] = pd.to_numeric(df_filtered["valor_contrato"], errors='coerce')
    df_filtered = df_filtered[
        (df_filtered["valor_contrato"] >= min_valor) & 
        (df_filtered["valor_contrato"] <= max_valor)
    ]

# Mostrar resultados
st.markdown(f"### Resultados: {len(df_filtered)} contratos encontrados")

if len(df_filtered) > 0:
    # Selector de columnas
    todas_columnas = df_filtered.columns.tolist()
    columnas_principales = [
        "numero_contrato", "proceso_id", "objeto_contratacion",
        "valor_contrato", "proveedor", "entidad", "estado",
        "municipio", "departamento", "fecha_inicio", "fecha_fin",
        "modalidad_contratacion"
    ]
    
    columnas_disponibles = [c for c in columnas_principales if c in todas_columnas]
    
    columnas_seleccionadas = st.multiselect(
        "Seleccionar columnas",
        options=todas_columnas,
        default=columnas_disponibles if columnas_disponibles else todas_columnas[:5]
    )
    
    if columnas_seleccionadas:
        df_display = df_filtered[columnas_seleccionadas].copy()
        
        # Formatear valor
        if "valor_contrato" in df_display.columns:
            df_display["valor_contrato"] = df_display["valor_contrato"].apply(
                lambda x: f"${int(x):,}".replace(",", ".") if pd.notna(x) else "$0"
            )
        
        # Paginación
        st.markdown("---")
        col1, col2 = st.columns([3, 1])
        with col2:
            page_size = st.selectbox("Registros por página", [20, 50, 100], index=1)
        
        total_pages = (len(df_display) - 1) // page_size + 1
        page = st.slider("Página", 1, total_pages, 1)
        
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        
        df_page = df_display.iloc[start_idx:end_idx]
        
        st.dataframe(
            df_page,
            use_container_width=True,
            hide_index=True,
            height=500
        )
        
        # Estadísticas
        st.markdown("---")
        col1, col2, col3 = st.columns(3)
        with col1:
            st.metric("Total filtrados", len(df_display))
        with col2:
            if "valor_contrato" in df_display.columns:
                total_valor = df_filtered["valor_contrato"].sum()
                st.metric("Valor total", f"${total_valor:,.0f}".replace(",", "."))
        with col3:
            st.metric("Página actual", f"{page} de {total_pages}")
        
        # Exportar
        st.markdown("---")
        csv = df_display.to_csv(index=False).encode('utf-8')
        st.download_button(
            label="📥 Descargar CSV completo",
            data=csv,
            file_name=f"contratos_filtrados_{datetime.now().strftime('%Y%m%d')}.csv",
            mime="text/csv",
            use_container_width=True
        )
    else:
        st.warning("Seleccione al menos una columna")
else:
    st.info("No se encontraron contratos con los filtros seleccionados")

# Footer
st.markdown("---")
st.caption(f"Actualizado: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")