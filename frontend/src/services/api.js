import axios from 'axios';

// URL CORRECTA del backend
const API_BASE_URL = 'http://127.0.0.1:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  // Agregar timeout y credenciales
  timeout: 30000,
  withCredentials: false,
});

// Endpoints del dashboard
export const dashboardAPI = {
  // Obtener estadísticas
  getDataStats: async () => {
    const response = await api.get('/api/data-stats');
    return response.data;
  },
  
  // Obtener KPIs
  getKPIs: async () => {
    const response = await api.get('/api/kpis');
    return response.data;
  },
  
  // Obtener contratos - CORREGIDO
  getContracts: async (params = {}) => {
    console.log('📡 getContracts params:', params);
    const response = await api.get('/api/contracts', { params });
    console.log('✅ getContracts response:', response.data);
    return response.data;
  },
  
  // Gráficos
  getTendenciaMensual: async () => {
    const response = await api.get('/api/charts/tendencia-mensual');
    return response.data;
  },
  
  getProveedoresTop: async (limit = 10) => {
    const response = await api.get(`/api/charts/proveedores-top?limit=${limit}`);
    return response.data;
  },
  
  getPorEstado: async () => {
    const response = await api.get('/api/charts/por-estado');
    return response.data;
  },
  
  getPorMunicipio: async () => {
    const response = await api.get('/api/charts/por-municipio');
    return response.data;
  },
};

// URLs de exportación
export const exportURLs = {
  excel: `${API_BASE_URL}/api/export/excel`,
  csv: `${API_BASE_URL}/api/export/csv`,
};

export default api;