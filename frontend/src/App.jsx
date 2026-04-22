import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Contracts from './pages/Contracts';
import Analytics from './pages/Analytics';
import Sidebar from './components/Layout/Sidebar';
import ChatBot from './components/ChatBot';
import { dashboardAPI } from './services/api';

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  // Datos globales para el chatbot
  const [globalData, setGlobalData] = useState({
    analyticsData: {
      stats: null,
      tendencia: [],
      proveedores: [],
      porEstado: [],
      porMunicipio: [],
      porAnio: [],
      distribucionValores: []
    },
    metricasAvanzadas: null
  });

  // Cargar datos iniciales para el chatbot (se ejecuta una vez al montar)
  const loadInitialData = useCallback(async () => {
    try {
      const [stats, tendencia, proveedores, porEstado, porMunicipio] = await Promise.all([
        dashboardAPI.getDataStats(),
        dashboardAPI.getTendenciaMensual(),
        dashboardAPI.getProveedoresTop(20),
        dashboardAPI.getPorEstado(),
        dashboardAPI.getPorMunicipio()
      ]);

      // Procesar datos por año
      const porAnio = tendencia.reduce((acc, item) => {
        const year = item.mes?.split('-')[0];
        if (year) {
          const existing = acc.find(a => a.year === year);
          if (existing) {
            existing.cantidad += item.cantidad;
            existing.valor += item.valor || 0;
          } else {
            acc.push({
              year,
              cantidad: item.cantidad,
              valor: item.valor || 0
            });
          }
        }
        return acc;
      }, []).sort((a, b) => a.year - b.year);

      // Distribución de valores para análisis
      const distribucionValores = proveedores.map(p => ({
        name: p.proveedor?.substring(0, 30) || 'N/A',
        value: p.valor_total,
        contratos: p.total_contratos || 1
      })).sort((a, b) => b.value - a.value);

      // Calcular métricas avanzadas
      const totalContratos = stats?.total_contratos || 0;
      const valorTotal = stats?.valor_total || 0;
      const crecimientoInteranual = porAnio.length >= 2 
        ? ((porAnio[porAnio.length - 1].cantidad - porAnio[porAnio.length - 2].cantidad) / porAnio[porAnio.length - 2].cantidad * 100).toFixed(1)
        : 0;
      const top10Valor = distribucionValores.slice(0, 10).reduce((sum, p) => sum + p.value, 0);
      const concentracionTop10 = valorTotal > 0 ? ((top10Valor / valorTotal) * 100).toFixed(1) : 0;
      const valorPromedio = totalContratos > 0 ? valorTotal / totalContratos : 0;
      const eficiencia = stats?.total_proveedores > 0 
        ? (totalContratos / stats.total_proveedores).toFixed(1)
        : 0;

      setGlobalData({
        analyticsData: {
          stats,
          tendencia,
          proveedores,
          porEstado,
          porMunicipio,
          porAnio,
          distribucionValores
        },
        metricasAvanzadas: {
          totalContratos,
          valorTotal,
          crecimientoInteranual,
          concentracionTop10,
          valorPromedio,
          eficiencia,
          totalProveedores: stats?.total_proveedores
        }
      });
    } catch (error) {
      console.error('Error cargando datos iniciales para ChatBot:', error);
    }
  }, []);

  // Cargar datos al montar el componente
  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Función para actualizar datos desde cualquier página
  const handleDataLoad = useCallback((data) => {
    setGlobalData(prev => ({
      ...prev,
      ...data,
      analyticsData: {
        ...prev.analyticsData,
        ...(data.analyticsData || {})
      }
    }));
  }, []);

  return (
    <Router>
      <div className={`min-h-screen ${darkMode ? 'dark' : ''}`}>
        <div className="flex h-screen overflow-hidden bg-gray-900">
          {/* Sidebar de Navegación */}
          <Sidebar 
            isOpen={sidebarOpen} 
            onClose={() => setSidebarOpen(false)}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode(!darkMode)}
          />
          
          {/* Contenido Principal */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <main className="flex-1 overflow-y-auto">
              <Routes>
                {/* Dashboard Principal */}
                <Route 
                  path="/" 
                  element={
                    <Dashboard 
                      darkMode={darkMode} 
                      onDataLoad={handleDataLoad}
                    /> 
                  } 
                />
                
                {/* Explorador de Contratos */}
                <Route 
                  path="/contracts" 
                  element={
                    <Contracts 
                      onDataLoad={handleDataLoad}
                    /> 
                  } 
                />
                
                {/* Analytics Avanzado */}
                <Route 
                  path="/analytics" 
                  element={
                    <Analytics 
                      onDataLoad={handleDataLoad}
                    /> 
                  } 
                />
                
                {/* Configuración */}
                <Route 
                  path="/settings" 
                  element={
                    <div className="p-8 text-2xl text-white flex items-center justify-center min-h-[200px]">
                      ⚙️ Configuración (Próximamente)
                    </div>
                  } 
                />
                
                {/* Ruta por defecto - Redirigir a Dashboard */}
                <Route path="*" element={
                  <div className="p-8 text-center text-gray-400">
                    <p className="text-xl mb-4">🔍 Página no encontrada</p>
                    <a href="/" className="text-cyan-400 hover:text-cyan-300 underline">
                      Volver al Dashboard
                    </a>
                  </div>
                } />
              </Routes>
            </main>
          </div>
        </div>
        { }
        { }
      </div>
    </Router>
  );
}

export default App;