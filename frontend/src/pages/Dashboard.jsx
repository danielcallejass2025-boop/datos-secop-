import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  TrendingUp, Building2, Users, DollarSign, 
  Calendar, Award, MapPin, PieChart as PieChartIcon,
  ArrowUpRight, ArrowDownRight, RefreshCw, Download,
  Filter, Eye, TrendingDown, Activity,
  ChevronDown, ChevronUp, X, Maximize2,
  Bell, BarChart2, FileText, CheckCircle, AlertCircle
} from 'lucide-react';
import { dashboardAPI } from '../services/api';
import { formatCurrency, formatNumber } from '../utils/formatters';

// Gráficos de Recharts
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  Legend, ResponsiveContainer, FunnelChart, Funnel, ComposedChart
} from 'recharts';

const Dashboard = ({ onDataLoad }) => {
  const [stats, setStats] = useState(null);
  const [tendencia, setTendencia] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [porEstado, setPorEstado] = useState([]);
  const [porMunicipio, setPorMunicipio] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPeriod, setSelectedPeriod] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedEstado, setSelectedEstado] = useState('all');

  // Notificaciones
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const prevStatsRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    loadDashboardData();
  }, [selectedPeriod, selectedEstado]);

  // Cerrar notificaciones al click fuera
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const [statsData, tendenciaData, proveedoresData, estadoData, municipioData] = await Promise.all([
        dashboardAPI.getDataStats(),
        dashboardAPI.getTendenciaMensual(),
        dashboardAPI.getProveedoresTop(10),
        dashboardAPI.getPorEstado(),
        dashboardAPI.getPorMunicipio()
      ]);
      
      // Detectar nuevos datos y generar notificaciones
      if (prevStatsRef.current && statsData) {
        const newNotifs = [];
        const prev = prevStatsRef.current;

        if (statsData.total_contratos > prev.total_contratos) {
          const diff = statsData.total_contratos - prev.total_contratos;
          newNotifs.push({
            id: Date.now(),
            type: 'success',
            message: `${formatNumber(diff)} nuevo${diff > 1 ? 's' : ''} contrato${diff > 1 ? 's' : ''} registrado${diff > 1 ? 's' : ''}`,
            time: new Date().toLocaleTimeString('es-CO'),
            read: false
          });
        }
        if (statsData.total_proveedores > prev.total_proveedores) {
          const diff = statsData.total_proveedores - prev.total_proveedores;
          newNotifs.push({
            id: Date.now() + 1,
            type: 'info',
            message: `${formatNumber(diff)} nuevo${diff > 1 ? 's' : ''} proveedor${diff > 1 ? 'es' : ''} registrado${diff > 1 ? 's' : ''}`,
            time: new Date().toLocaleTimeString('es-CO'),
            read: false
          });
        }
        if (statsData.valor_total > prev.valor_total) {
          newNotifs.push({
            id: Date.now() + 2,
            type: 'success',
            message: `Valor total actualizado: ${formatCurrency(statsData.valor_total)}`,
            time: new Date().toLocaleTimeString('es-CO'),
            read: false
          });
        }

        if (newNotifs.length > 0) {
          setNotifications(prev => [...newNotifs, ...prev].slice(0, 20));
          setUnreadCount(c => c + newNotifs.length);
        }
      } else if (!prevStatsRef.current && statsData) {
        // Primera carga
        setNotifications([{
          id: Date.now(),
          type: 'info',
          message: `Dashboard cargado: ${formatNumber(statsData.total_contratos)} contratos disponibles`,
          time: new Date().toLocaleTimeString('es-CO'),
          read: false
        }]);
        setUnreadCount(1);
      }

      prevStatsRef.current = statsData;

      setStats(statsData);
      setTendencia(tendenciaData || []);
      setProveedores(proveedoresData || []);
      setPorEstado(estadoData || []);
      setPorMunicipio(municipioData || []);
      setError(null);

      // Pasar datos al padre para ChatBot global
      if (onDataLoad && statsData) {
        const totalContratos = statsData.total_contratos || 0;
        const valorTotal = statsData.valor_total || 0;
        const crecimientoInteranual = tendenciaData?.length >= 2 
          ? ((tendenciaData[tendenciaData.length - 1].cantidad - tendenciaData[tendenciaData.length - 2].cantidad) / tendenciaData[tendenciaData.length - 2].cantidad * 100).toFixed(1)
          : 0;
        const distribucionValores = proveedoresData?.map(p => ({
          name: p.proveedor?.substring(0, 30) || 'N/A',
          value: p.valor_total,
          contratos: p.total_contratos || 1
        })).sort((a, b) => b.value - a.value) || [];
        const top10Valor = distribucionValores.slice(0, 10).reduce((sum, p) => sum + p.value, 0);
        const concentracionTop10 = valorTotal > 0 ? ((top10Valor / valorTotal) * 100).toFixed(1) : 0;
        const valorPromedio = totalContratos > 0 ? valorTotal / totalContratos : 0;
        const eficiencia = statsData.total_proveedores > 0 
          ? (totalContratos / statsData.total_proveedores).toFixed(1)
          : 0;

        onDataLoad({
          analyticsData: {
            stats: statsData,
            tendencia: tendenciaData || [],
            proveedores: proveedoresData || [],
            porEstado: estadoData || [],
            porMunicipio: municipioData || [],
            porAnio: [],
            distribucionValores
          },
          metricasAvanzadas: {
            totalContratos,
            valorTotal,
            crecimientoInteranual,
            concentracionTop10,
            valorPromedio,
            eficiencia,
            totalProveedores: statsData.total_proveedores
          }
        });
      }
    } catch (err) {
      setError('Error cargando datos.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [onDataLoad, selectedPeriod, selectedEstado]);

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setUnreadCount(0);
  };

  // PALETA DE COLORES
  const COLORS = [
    '#00E5FF', '#FF3D00', '#76FF03', '#D500F9',
    '#FFEA00', '#2979FF', '#FF1744', '#00E676',
    '#F50057', '#1DE9B6'
  ];

  const calcularMetricas = () => {
    if (!stats) return {};
    const valorPromedio = stats.total_contratos > 0 ? stats.valor_total / stats.total_contratos : 0;
    const topProveedor = proveedores[0];
    const topMunicipio = porMunicipio[0];
    return {
      valorPromedio,
      topProveedor: topProveedor?.proveedor || 'N/A',
      topMunicipio: topMunicipio?.municipio || 'N/A',
      crecimiento: tendencia.length >= 2 ? 
        ((tendencia[tendencia.length - 1].cantidad - tendencia[tendencia.length - 2].cantidad) / tendencia[tendencia.length - 2].cantidad * 100).toFixed(1) : 0
    };
  };

  const metricas = calcularMetricas();

  const filteredContratos = stats?.ultimos_contratos?.filter(c => 
    c.numero?.toLowerCase() || c.proveedor?.toLowerCase()
  ) || [];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-20 w-20 border-4 border-cyan-500 border-t-transparent mx-auto"></div>
          <p className="mt-6 text-xl text-gray-300 font-semibold animate-pulse">Cargando dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl max-w-md text-center border border-gray-700">
          <div className="w-16 h-16 bg-red-900 rounded-full flex items-center justify-center mx-auto mb-4">
            <RefreshCw className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Error</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <button onClick={loadDashboardData} className="px-6 py-3 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition font-semibold">
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 transition-colors duration-300">

      {/* HEADER OSCURO */}
      <header className="bg-gray-800 border-b border-gray-700 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo y título */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-cyan-600 rounded-lg flex items-center justify-center">
                <BarChart2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white font-bold text-base leading-tight">Dashboard SECOP</p>
                <p className="text-gray-400 text-xs leading-tight">Gobernación de Risaralda</p>
              </div>
            </div>

            {/* Acciones del header - BOTÓN CSV ELIMINADO */}
            <div className="flex items-center gap-3">
              {/* Campana de notificaciones */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    if (!showNotifications) markAllRead();
                  }}
                  className="relative p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[10px] text-white flex items-center justify-center font-bold">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {/* Panel de notificaciones */}
                {showNotifications && (
                  <div className="absolute right-0 top-12 w-80 bg-gray-800 border border-gray-700 rounded-xl shadow-2xl z-50">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
                      <p className="text-white font-semibold text-sm">Notificaciones</p>
                      <button onClick={markAllRead} className="text-xs text-cyan-400 hover:text-cyan-300">
                        Marcar todo como leído
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-6 text-center text-gray-500 text-sm">
                          Sin notificaciones
                        </div>
                      ) : (
                        notifications.map(n => (
                          <div key={n.id} className={`flex items-start gap-3 px-4 py-3 border-b border-gray-700 last:border-0 ${n.read ? 'opacity-60' : ''}`}>
                            {n.type === 'success' ? (
                              <CheckCircle className="w-4 h-4 text-green-400 mt-0.5 shrink-0" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-gray-200 text-xs">{n.message}</p>
                              <p className="text-gray-500 text-[10px] mt-1">{n.time}</p>
                            </div>
                            {!n.read && <div className="w-2 h-2 bg-cyan-500 rounded-full mt-1 shrink-0"></div>}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              {/* ✅ BOTÓN CSV ELIMINADO - Solo quedan las notificaciones */}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header Panel */}
        <div className="mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
            <div>
              <h2 className="text-3xl font-bold text-white">Panel de Control</h2>
              <p className="text-gray-400 mt-1">Visualización avanzada de contratación pública</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="px-4 py-2 border border-gray-700 rounded-lg focus:ring-2 focus:ring-cyan-500 bg-gray-800 text-white"
              >
                <option value="all">Todo el período</option>
                <option value="year">Último año</option>
                <option value="month">Último mes</option>
              </select>
              
              <button
                onClick={loadDashboardData}
                className="p-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700 transition"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Filtros */}
          <div className="bg-gray-800 rounded-xl shadow-lg p-4 mb-6 border border-gray-700">
            <div className="flex flex-col md:flex-row gap-4">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`px-4 py-2 rounded-lg flex items-center gap-2 transition ${showFilters ? 'bg-cyan-600 text-white' : 'bg-gray-700 text-white'}`}
              >
                <Filter className="w-5 h-5" />
                Filtros
                {showFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>

            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-700 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-300">Estado</label>
                  <select
                    value={selectedEstado}
                    onChange={(e) => setSelectedEstado(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-700 rounded-lg bg-gray-700 text-white"
                  >
                    <option value="all">Todos</option>
                    {porEstado.map((e, idx) => (
                      <option key={idx} value={e.estado}>{e.estado}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* KPIs Principales */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl shadow-xl p-6 text-white transform hover:scale-105 transition-all duration-300 border border-blue-500">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-white bg-opacity-20 rounded-lg">
                <Building2 className="w-8 h-8" />
              </div>
              {metricas.crecimiento > 0 ? <ArrowUpRight className="w-6 h-6" /> : <ArrowDownRight className="w-6 h-6" />}
            </div>
            <p className="text-blue-100 text-sm font-medium mb-1">Total Contratos</p>
            <p className="text-4xl font-bold mb-2">{formatNumber(stats?.total_contratos || 0)}</p>
            <div className="flex items-center text-sm">
              <span className={metricas.crecimiento > 0 ? 'text-green-300' : 'text-red-300'}>
                {metricas.crecimiento > 0 ? '+' : ''}{metricas.crecimiento}%
              </span>
              <span className="text-blue-200 ml-2">vs período anterior</span>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-600 to-green-800 rounded-2xl shadow-xl p-6 text-white transform hover:scale-105 transition-all duration-300 border border-green-500">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-white bg-opacity-20 rounded-lg"><DollarSign className="w-8 h-8" /></div>
              <Activity className="w-6 h-6 opacity-80" />
            </div>
            <p className="text-green-100 text-sm font-medium mb-1">Valor Total</p>
            <p className="text-2xl font-bold mb-2">{formatCurrency(stats?.valor_total || 0)}</p>
            <p className="text-green-200 text-xs">Promedio: {formatCurrency(metricas.valorPromedio || 0)}</p>
          </div>

          <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-2xl shadow-xl p-6 text-white transform hover:scale-105 transition-all duration-300 border border-purple-500">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-white bg-opacity-20 rounded-lg"><Users className="w-8 h-8" /></div>
              <Award className="w-6 h-6 opacity-80" />
            </div>
            <p className="text-purple-100 text-sm font-medium mb-1">Proveedores</p>
            <p className="text-4xl font-bold mb-2">{formatNumber(stats?.total_proveedores || 0)}</p>
            <p className="text-purple-200 text-xs">Top: {metricas.topProveedor?.substring(0, 20)}...</p>
          </div>

          <div className="bg-gradient-to-br from-orange-600 to-orange-800 rounded-2xl shadow-xl p-6 text-white transform hover:scale-105 transition-all duration-300 border border-orange-500">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 bg-white bg-opacity-20 rounded-lg"><MapPin className="w-8 h-8" /></div>
              <TrendingUp className="w-6 h-6 opacity-80" />
            </div>
            <p className="text-orange-100 text-sm font-medium mb-1">Top Municipio</p>
            <p className="text-2xl font-bold mb-2">{metricas.topMunicipio}</p>
            <p className="text-orange-200 text-xs">{porMunicipio[0]?.cantidad || 0} contratos</p>
          </div>
        </div>

        {/* Gráficos - Primera Fila */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Tendencia Mensual */}
          <div className="bg-gray-800 rounded-2xl shadow-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-white">Tendencia de Contratación</h3>
                <p className="text-sm text-gray-400 mt-1">Evolución mensual</p>
              </div>
              <button className="p-2 rounded-lg hover:bg-gray-700">
                <Maximize2 className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={tendencia}>
                <defs>
                  <linearGradient id="colorCantidad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="mes" stroke="#9ca3af" />
                <YAxis stroke="#9ca3af" />
                <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px', color: '#fff' }} formatter={(value) => formatNumber(value)} />
                <Area type="monotone" dataKey="cantidad" stroke="#06b6d4" fillOpacity={1} fill="url(#colorCantidad)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Top Proveedores */}
          <div className="bg-gray-800 rounded-2xl shadow-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-white">Top Proveedores</h3>
                <p className="text-sm text-gray-400 mt-1">Mayores contratistas</p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={450}>
              <BarChart data={proveedores} layout="vertical" margin={{ top: 5, right: 40, left: 20, bottom: 5 }} barSize={24}>
                <defs>
                  <linearGradient id="barGradient" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#00BCD4" />
                    <stop offset="100%" stopColor="#4DD0E1" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} />
                <XAxis type="number" stroke="#9ca3af" tickFormatter={(value) => `$${(value/1000000).toFixed(0)}M`} tick={{ fontSize: 11, fill: '#9ca3af' }} />
                <YAxis dataKey="proveedor" type="category" hide={false} width={150} tick={{ fontSize: 10, fill: '#E5E7EB', fontWeight: 'bold' }} />
                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.1)' }} contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px' }} formatter={(value) => formatCurrency(value)} />
                <Bar dataKey="valor_total" fill="url(#barGradient)" radius={[0, 4, 4, 0]} background={{ fill: '#374151', radius: [0, 4, 4, 0] }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráficos - Segunda Fila */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Donut Chart Por Estado */}
          <div className="bg-gray-800 rounded-2xl shadow-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-white">Por Estado</h3>
                <p className="text-sm text-gray-400 mt-1">Distribución</p>
              </div>
              <div className="p-3 bg-purple-900 rounded-lg">
                <PieChartIcon className="w-6 h-6 text-purple-400" />
              </div>
            </div>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={porEstado} cx="50%" cy="50%" innerRadius={75} outerRadius={105} paddingAngle={8} dataKey="cantidad" stroke="none">
                  {porEstado.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity cursor-pointer" />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px', color: '#fff' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {porEstado.map((entry, index) => (
                <div key={index} className="flex items-center gap-2 p-2 rounded bg-gray-900/50 border border-gray-700">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-gray-200 truncate uppercase">{entry.estado}</p>
                    <p className="text-[10px] text-cyan-400 font-mono">{formatNumber(entry.cantidad)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* TABLA Por Municipio — sin columna % del total */}
          <div className="bg-gray-800 rounded-2xl shadow-xl p-6 border border-gray-700 lg:col-span-2">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-white">Por Municipio</h3>
                <p className="text-sm text-gray-400 mt-1">Distribución geográfica</p>
              </div>
              <div className="p-3 bg-orange-900 rounded-lg">
                <MapPin className="w-6 h-6 text-orange-400" />
              </div>
            </div>
            <div className="overflow-y-auto max-h-80">
              <table className="w-full">
                <thead className="sticky top-0 bg-gray-900">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">#</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Municipio</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Contratos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {porMunicipio.slice(0, 8).map((item, index) => (
                    <tr key={index} className="hover:bg-gray-700 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold
                          ${index === 0 ? 'bg-yellow-500 text-gray-900' :
                            index === 1 ? 'bg-gray-400 text-gray-900' :
                            index === 2 ? 'bg-orange-600 text-white' :
                            'bg-gray-700 text-gray-300'}`}>
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-orange-400 shrink-0" />
                          <span className="text-sm font-medium text-white">{item.municipio}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-cyan-400">{formatNumber(item.cantidad)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Tabla de Contratos */}
        <div className="bg-gray-800 rounded-2xl shadow-xl overflow-hidden border border-gray-700">
          <div className="px-6 py-5 border-b border-gray-700 bg-gray-900">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h3 className="text-xl font-bold text-white">Últimos Contratos</h3>
                <p className="text-sm text-gray-400 mt-1">Mostrando {filteredContratos.length} contratos</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-2 px-4 py-2 bg-green-900 text-green-300 rounded-lg border border-green-700">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  <span className="text-sm font-semibold">En vivo</span>
                </span>
                <button className="p-2 rounded-lg hover:bg-gray-700 transition">
                  <Download className="w-5 h-5 text-gray-400" />
                </button>
              </div>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-900">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Contrato</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Proveedor</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Valor</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Estado</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-gray-400 uppercase tracking-wider">Acciones</th>
                </tr>
              </thead>
              <tbody className="bg-gray-800 divide-y divide-gray-700">
                {filteredContratos.slice(0, 10).map((contract, index) => (
                  <tr key={index} className="hover:bg-gray-700 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-cyan-900 rounded-full flex items-center justify-center mr-3">
                          <Building2 className="w-5 h-5 text-cyan-400" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">{contract.numero || 'N/A'}</div>
                          <div className="text-xs text-gray-500">ID: {index + 1}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-10 h-10 bg-blue-900 rounded-full flex items-center justify-center mr-3">
                          <Users className="w-5 h-5 text-blue-400" />
                        </div>
                        <span className="text-sm text-gray-300">{contract.proveedor}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <span className="text-sm font-bold text-white">{formatCurrency(contract.valor)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-900 text-green-300 border border-green-700">
                        Activo
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <button className="text-cyan-400 hover:text-cyan-300 font-medium text-sm">Ver detalle</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Dashboard SECOP v3.0 Pro | Gobernación de Risaralda</p>
          <p className="mt-1">Actualizado: {new Date().toLocaleString('es-CO')}</p>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;