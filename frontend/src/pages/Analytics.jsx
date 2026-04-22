import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  BarChart3, TrendingUp, TrendingDown, DollarSign, Building2, 
  Users, Award, Calendar, Target, Filter, Download, RefreshCw,
  Info, PieChart as PieChartIcon, Activity, Zap, Table, MapPin,
  Sparkles, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { dashboardAPI } from '../services/api';
import { formatCurrency, formatNumber } from '../utils/formatters';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, Line, FunnelChart, Funnel,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, RadialBarChart, RadialBar,
  Brush, ReferenceLine
} from 'recharts';
import ChatBot from '../components/ChatBot';

const Analytics = ({ onDataLoad }) => {
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState('all');
  const [analyticsData, setAnalyticsData] = useState({
    stats: null,
    tendencia: [],
    proveedores: [],
    porEstado: [],
    porMunicipio: [],
    porAnio: [],
    distribucionValores: []
  });
  const [activeTab, setActiveTab] = useState('overview');

  const loadAnalyticsData = useCallback(async () => {
    try {
      setLoading(true);
      
      const [stats, tendencia, proveedores, porEstado, porMunicipio] = await Promise.all([
        dashboardAPI.getDataStats(),
        dashboardAPI.getTendenciaMensual(),
        dashboardAPI.getProveedoresTop(20),
        dashboardAPI.getPorEstado(),
        dashboardAPI.getPorMunicipio()
      ]);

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

      const distribucionValores = proveedores.map(p => ({
        name: p.proveedor?.substring(0, 30) || 'N/A',
        value: p.valor_total,
        contratos: p.total_contratos || 1
      })).sort((a, b) => b.value - a.value);

      const newData = {
        stats,
        tendencia,
        proveedores,
        porEstado,
        porMunicipio,
        porAnio,
        distribucionValores
      };

      setAnalyticsData(newData);
      
      // Pasar datos al padre para ChatBot global
      if (onDataLoad) {
        const totalContratos = stats?.total_contratos || 0;
        const valorTotal = stats?.valor_total || 0;
        const anios = porAnio;
        const crecimientoInteranual = anios.length >= 2 
          ? ((anios[anios.length - 1].cantidad - anios[anios.length - 2].cantidad) / anios[anios.length - 2].cantidad * 100).toFixed(1)
          : 0;
        const top10Valor = distribucionValores.slice(0, 10).reduce((sum, p) => sum + p.value, 0);
        const concentracionTop10 = valorTotal > 0 ? ((top10Valor / valorTotal) * 100).toFixed(1) : 0;
        const valorPromedio = totalContratos > 0 ? valorTotal / totalContratos : 0;
        const eficiencia = stats?.total_proveedores > 0 ? (totalContratos / stats.total_proveedores).toFixed(1) : 0;

        onDataLoad({
          analyticsData: newData,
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
      }
      
      setLoading(false);
    } catch (error) {
      console.error('Error cargando analytics:', error);
      setLoading(false);
    }
  }, [onDataLoad]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData, selectedYear]);

  const metricasAvanzadas = useMemo(() => {
    if (!analyticsData.stats) return null;

    const totalContratos = analyticsData.stats.total_contratos || 0;
    const valorTotal = analyticsData.stats.valor_total || 0;
    
    const anios = analyticsData.porAnio;
    const crecimientoInteranual = anios.length >= 2 
      ? ((anios[anios.length - 1].cantidad - anios[anios.length - 2].cantidad) / anios[anios.length - 2].cantidad * 100).toFixed(1)
      : 0;

    const top10Valor = analyticsData.distribucionValores.slice(0, 10).reduce((sum, p) => sum + p.value, 0);
    const concentracionTop10 = valorTotal > 0 ? ((top10Valor / valorTotal) * 100).toFixed(1) : 0;

    const valorPromedio = totalContratos > 0 ? valorTotal / totalContratos : 0;

    const eficiencia = analyticsData.stats.total_proveedores > 0 
      ? (totalContratos / analyticsData.stats.total_proveedores).toFixed(1)
      : 0;

    return {
      totalContratos,
      valorTotal,
      crecimientoInteranual,
      concentracionTop10,
      valorPromedio,
      eficiencia,
      totalProveedores: analyticsData.stats.total_proveedores
    };
  }, [analyticsData]);

  const datosFiltrados = useMemo(() => {
    let data = { ...analyticsData };
    if (selectedYear !== 'all') {
      data.tendencia = analyticsData.tendencia.filter(t => t.mes?.startsWith(selectedYear));
    }
    return data;
  }, [analyticsData, selectedYear]);

  // ── PROYECCIONES: regresión lineal ──────────────────────────────────────────
  const proyecciones = useMemo(() => {
    const anios     = analyticsData.porAnio;
    const tendencia = analyticsData.tendencia;
    const proveedores = analyticsData.proveedores;

    if (anios.length < 2) return null;

    const n      = anios.length;
    const xMean  = (n - 1) / 2;
    const yMeanC = anios.reduce((s, a) => s + a.cantidad, 0) / n;
    const yMeanV = anios.reduce((s, a) => s + a.valor, 0) / n;

    let numC = 0, numV = 0, den = 0;
    anios.forEach((a, i) => {
      numC += (i - xMean) * (a.cantidad - yMeanC);
      numV += (i - xMean) * (a.valor    - yMeanV);
      den  += (i - xMean) ** 2;
    });
    const slopeC = den !== 0 ? numC / den : 0;
    const slopeV = den !== 0 ? numV / den : 0;
    const interceptC = yMeanC - slopeC * xMean;
    const interceptV = yMeanV - slopeV * xMean;

    // R² → confianza
    const ssTot = anios.reduce((s, a) => s + (a.cantidad - yMeanC) ** 2, 0);
    const ssRes = anios.reduce((s, a, i) => {
      const p = slopeC * i + interceptC;
      return s + (a.cantidad - p) ** 2;
    }, 0);
    const r2       = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 0;
    const confianza = Math.round(r2 * 100);

    // Histórico + 3 años futuros para gráfico
    const lastYear = parseInt(anios[anios.length - 1]?.year || new Date().getFullYear());
    const historico = anios.map(a => ({ year: a.year, cantidad: a.cantidad, valor: a.valor }));
    const futuros   = [1, 2, 3].map(off => ({
      year:         String(lastYear + off),
      proyCantidad: Math.max(0, Math.round(slopeC * (n + off - 1) + interceptC)),
      proyValor:    Math.max(0, Math.round(slopeV * (n + off - 1) + interceptV)),
    }));
    const dataAnual = [...historico, ...futuros];

    // Proyección mensual: promedio móvil últimos 12 + tendencia
    const ult12 = tendencia.slice(-12);
    const promMes = ult12.length > 0 ? ult12.reduce((s, m) => s + m.cantidad, 0) / ult12.length : 0;
    const tendMes = ult12.length >= 2
      ? (ult12[ult12.length - 1].cantidad - ult12[0].cantidad) / (ult12.length - 1) : 0;

    const MESES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    const hoy   = new Date();
    const dataMensual = Array.from({ length: 6 }, (_, i) => {
      const fecha      = new Date(hoy.getFullYear(), hoy.getMonth() + i + 1, 1);
      const proyectado = Math.max(0, Math.round(promMes + tendMes * (i + 1)));
      const variacion  = tendMes >= 0 ? '+' : '';
      return {
        mes:       `${MESES[fecha.getMonth()]} ${fecha.getFullYear()}`,
        proyectado,
        inferior:  Math.max(0, Math.round(proyectado * 0.85)),
        superior:  Math.round(proyectado * 1.15),
        variacion: `${variacion}${((tendMes / (promMes || 1)) * 100 * (i + 1)).toFixed(1)}%`
      };
    });

    // Proyección por entidad: top 5
    const valorTotal = analyticsData.stats?.valor_total || 1;
    const dataEntidad = proveedores.slice(0, 5).map(p => {
      const part  = (p.valor_total / valorTotal) * 100;
      const proy  = slopeC >= 0 ? Math.min(part * 1.1, 100) : Math.max(part * 0.9, 0);
      return {
        nombre:     p.proveedor?.substring(0, 25) || 'N/A',
        actual:     Math.round(part * 10) / 10,
        proyectado: Math.round(proy * 10) / 10,
        contratos:  p.total_contratos || 1,
        valor:      p.valor_total
      };
    });

    return { dataAnual, dataMensual, dataEntidad, confianza, futuros, slopeC };
  }, [analyticsData]);

  const COLORS = ['#00f2ff', '#00ff88', '#ff00ff', '#ff8800', '#ff0066', '#00ffcc', '#ffff00', '#ff3399', '#6600ff', '#cc00ff'];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-cyan-500 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-300 text-xl animate-pulse">Cargando Analytics Avanzado...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header con Filtros Interactivos */}
      <div className="bg-gray-800 border-b border-gray-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl">
                <BarChart3 className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Analytics Avanzado</h1>
                <p className="text-sm text-gray-400">Análisis profundo de datos de contratación</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 px-4 py-2 bg-gray-700 rounded-lg border border-gray-600">
                <Filter className="w-4 h-4 text-cyan-400" />
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="bg-transparent text-white text-sm outline-none"
                >
                  <option value="all">Todos los años</option>
                  {datosFiltrados.porAnio.map(year => (
                    <option key={year.year} value={year.year}>{year.year}</option>
                  ))}
                </select>
              </div>

              <button 
                onClick={loadAnalyticsData}
                className="p-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Actualizar
              </button>

              <button className="p-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition flex items-center gap-2">
                <Download className="w-4 h-4" />
                Exportar
              </button>
            </div>
          </div>

          {/* Tabs de Navegación */}
          <div className="flex gap-2 mt-4 border-t border-gray-700 pt-4">
            {['overview', 'providers', 'projections', 'concentration'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  activeTab === tab 
                    ? 'bg-cyan-600 text-white' 
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                }`}
              >
                {tab === 'overview'      && 'Resumen General'}
                {tab === 'providers'     && 'Proveedores'}
                {tab === 'projections'   && '📈 Proyecciones'}
                {tab === 'concentration' && 'Concentración'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-6 py-6">
        {/* KPIs Avanzados */}
        {metricasAvanzadas && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
            <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-xl p-4 text-white border border-blue-500 hover:scale-105 transition-transform">
              <div className="flex items-center justify-between mb-2">
                <Building2 className="w-5 h-5 opacity-80" />
                <TrendingUp className="w-4 h-4 text-green-300" />
              </div>
              <p className="text-xs text-blue-100">Total Contratos</p>
              <p className="text-2xl font-bold">{formatNumber(metricasAvanzadas.totalContratos)}</p>
              <p className="text-xs text-blue-200 mt-1">+{metricasAvanzadas.crecimientoInteranual}% vs año anterior</p>
            </div>

            <div className="bg-gradient-to-br from-green-600 to-green-800 rounded-xl p-4 text-white border border-green-500 hover:scale-105 transition-transform">
              <div className="flex items-center justify-between mb-2">
                <DollarSign className="w-5 h-5 opacity-80" />
                <Activity className="w-4 h-4 opacity-80" />
              </div>
              <p className="text-xs text-green-100">Valor Total</p>
              <p className="text-lg font-bold">{formatCurrency(metricasAvanzadas.valorTotal)}</p>
              <p className="text-xs text-green-200 mt-1">Prom: {formatCurrency(metricasAvanzadas.valorPromedio)}</p>
            </div>

            <div className="bg-gradient-to-br from-purple-600 to-purple-800 rounded-xl p-4 text-white border border-purple-500 hover:scale-105 transition-transform">
              <div className="flex items-center justify-between mb-2">
                <Users className="w-5 h-5 opacity-80" />
                <Award className="w-4 h-4 opacity-80" />
              </div>
              <p className="text-xs text-purple-100">Proveedores</p>
              <p className="text-2xl font-bold">{formatNumber(metricasAvanzadas.totalProveedores)}</p>
              <p className="text-xs text-purple-200 mt-1">Eficiencia: {metricasAvanzadas.eficiencia}</p>
            </div>

            <div className="bg-gradient-to-br from-orange-600 to-orange-800 rounded-xl p-4 text-white border border-orange-500 hover:scale-105 transition-transform">
              <div className="flex items-center justify-between mb-2">
                <Target className="w-5 h-5 opacity-80" />
                <PieChartIcon className="w-4 h-4 opacity-80" />
              </div>
              <p className="text-xs text-orange-100">Concentración Top 10</p>
              <p className="text-2xl font-bold">{metricasAvanzadas.concentracionTop10}%</p>
              <p className="text-xs text-orange-200 mt-1">del valor total</p>
            </div>

            <div className="bg-gradient-to-br from-pink-600 to-pink-800 rounded-xl p-4 text-white border border-pink-500 hover:scale-105 transition-transform">
              <div className="flex items-center justify-between mb-2">
                <Zap className="w-5 h-5 opacity-80" />
                <TrendingUp className="w-4 h-4 opacity-80" />
              </div>
              <p className="text-xs text-pink-100">Años Activos</p>
              <p className="text-2xl font-bold">{datosFiltrados.porAnio.length}</p>
              <p className="text-xs text-pink-200 mt-1">período analizado</p>
            </div>
          </div>
        )}

        {/* ── OVERVIEW ── */}
        {activeTab === 'overview' && (
          <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-400" />
                  Evolución Temporal Detallada
                </h3>
                <p className="text-sm text-gray-400 mt-1">Contratos por año con proyección de valor</p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={500}>
              <ComposedChart data={datosFiltrados.porAnio}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis dataKey="year" stroke="#9ca3af" />
                <YAxis yAxisId="left" stroke="#9ca3af" />
                <YAxis yAxisId="right" orientation="right" stroke="#9ca3af" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                  formatter={(value) => formatNumber(value)}
                />
                <Legend />
                <Bar yAxisId="left" dataKey="cantidad" fill="#06b6d4" name="Cantidad Contratos" />
                <Line yAxisId="right" type="monotone" dataKey="valor" stroke="#22c55e" strokeWidth={3} name="Valor Total" />
                <Brush dataKey="year" height={30} stroke="#06b6d4" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* ── PROVIDERS ── */}
        {activeTab === 'providers' && (
          <div className="space-y-6">
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                <Table className="w-5 h-5 text-green-400" />
                Ranking Detallado de Proveedores
              </h3>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left py-3 px-4 text-gray-400 font-semibold">Posición</th>
                      <th className="text-left py-3 px-4 text-gray-400 font-semibold">Proveedor</th>
                      <th className="text-right py-3 px-4 text-gray-400 font-semibold">Valor Total</th>
                      <th className="text-center py-3 px-4 text-gray-400 font-semibold">Contratos</th>
                      <th className="text-right py-3 px-4 text-gray-400 font-semibold">Promedio</th>
                      <th className="text-right py-3 px-4 text-gray-400 font-semibold">% del Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {datosFiltrados.distribucionValores.map((provider, index) => {
                      const porcentaje = metricasAvanzadas?.valorTotal 
                        ? ((provider.value / metricasAvanzadas.valorTotal) * 100).toFixed(2)
                        : 0;
                      const promedio = provider.contratos > 0 ? provider.value / provider.contratos : 0;
                      
                      return (
                        <tr key={index} className="border-b border-gray-700 hover:bg-gray-700 transition">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              {index === 0 && <span className="text-yellow-400 text-lg">🥇</span>}
                              {index === 1 && <span className="text-gray-400 text-lg">🥈</span>}
                              {index === 2 && <span className="text-orange-400 text-lg">🥉</span>}
                              <span className="text-gray-300 font-mono">#{index + 1}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold">
                                {provider.name.charAt(0)}
                              </div>
                              <span className="text-white font-medium">{provider.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="text-green-400 font-bold">{formatCurrency(provider.value)}</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="bg-gray-700 text-gray-300 px-2 py-1 rounded">{provider.contratos}</span>
                          </td>
                          <td className="py-3 px-4 text-right text-gray-300">
                            {formatCurrency(promedio)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-2 bg-gray-700 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-gradient-to-r from-cyan-500 to-blue-600"
                                  style={{ width: `${Math.min(porcentaje * 3, 100)}%` }}
                                ></div>
                              </div>
                              <span className="text-cyan-400 font-semibold">{porcentaje}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── PROYECCIONES ── */}
        {activeTab === 'projections' && (
          <div className="space-y-6">
            {proyecciones && (
              <div className="flex items-center gap-3 p-4 bg-gray-800 rounded-xl border border-cyan-800">
                <Sparkles className="w-5 h-5 text-cyan-400 shrink-0" />
                <div>
                  <p className="text-white font-semibold text-sm">Modelo: Regresión Lineal sobre datos históricos</p>
                  <p className="text-gray-400 text-xs mt-0.5">
                    Confianza:&nbsp;
                    <span className={`font-bold ${proyecciones.confianza >= 70 ? 'text-green-400' : proyecciones.confianza >= 40 ? 'text-yellow-400' : 'text-red-400'}`}>
                      {proyecciones.confianza}%
                    </span>
                    &nbsp;·&nbsp; Tendencia anual:&nbsp;
                    <span className={`font-bold ${proyecciones.slopeC >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {proyecciones.slopeC >= 0 ? '+' : ''}{Math.round(proyecciones.slopeC)} contratos/año
                    </span>
                  </p>
                </div>
              </div>
            )}

            {/* Proyección Anual */}
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-cyan-400" />
                Proyección Anual — Próximos 3 Años
              </h3>
              <p className="text-sm text-gray-400 mb-6">Barras en azul = datos reales · Barras en violeta = estimación futura</p>

              <ResponsiveContainer width="100%" height={360}>
                <ComposedChart data={proyecciones?.dataAnual || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="year" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                    formatter={(value, name) => [formatNumber(value), name]}
                  />
                  <Legend />
                  <Bar dataKey="cantidad"     fill="#06b6d4" name="Contratos Reales"    radius={[4,4,0,0]} />
                  <Bar dataKey="proyCantidad" fill="#a78bfa" name="Proyección Contratos" radius={[4,4,0,0]} opacity={0.85} />
                  {analyticsData.porAnio.length > 0 && (
                    <ReferenceLine
                      x={String(analyticsData.porAnio[analyticsData.porAnio.length - 1]?.year)}
                      stroke="#f59e0b"
                      strokeDasharray="6 3"
                      label={{ value: 'Hoy', fill: '#f59e0b', fontSize: 12 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>

              {proyecciones && (
                <div className="grid grid-cols-3 gap-4 mt-6">
                  {proyecciones.futuros.map((f, i) => (
                    <div key={i} className="p-4 bg-gray-900 rounded-xl border border-purple-700">
                      <p className="text-purple-300 text-xs font-semibold mb-1">Año {f.year}</p>
                      <p className="text-white text-2xl font-bold">{formatNumber(f.proyCantidad)}</p>
                      <p className="text-gray-400 text-xs mt-1">contratos estimados</p>
                      <p className="text-green-400 text-xs mt-1">{formatCurrency(f.proyValor)} est.</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Proyección Mensual */}
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-400" />
                Proyección Mensual — Próximos 6 Meses
              </h3>
              <p className="text-sm text-gray-400 mb-6">Promedio móvil + tendencia reciente · banda de ±15% de incertidumbre</p>

              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={proyecciones?.dataMensual || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="mes" stroke="#9ca3af" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                    formatter={(value, name) => [formatNumber(value), name]}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="superior" stroke="none"    fill="#22c55e" fillOpacity={0.15} name="Banda superior" />
                  <Area type="monotone" dataKey="inferior" stroke="none"    fill="#1f2937" fillOpacity={1}    name="Banda inferior" />
                  <Line type="monotone" dataKey="proyectado" stroke="#22c55e" strokeWidth={3} dot={{ fill: '#22c55e', r: 5 }} name="Proyección" />
                </ComposedChart>
              </ResponsiveContainer>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-700">
                      <th className="text-left  py-2 px-3 text-gray-400 text-xs uppercase">Mes</th>
                      <th className="text-right py-2 px-3 text-gray-400 text-xs uppercase">Mín. Est.</th>
                      <th className="text-right py-2 px-3 text-gray-400 text-xs uppercase">Proyectado</th>
                      <th className="text-right py-2 px-3 text-gray-400 text-xs uppercase">Máx. Est.</th>
                      <th className="text-right py-2 px-3 text-gray-400 text-xs uppercase">Var. acum.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(proyecciones?.dataMensual || []).map((m, i) => (
                      <tr key={i} className="border-b border-gray-700 hover:bg-gray-700 transition">
                        <td className="py-2 px-3 text-white text-sm font-medium">{m.mes}</td>
                        <td className="py-2 px-3 text-right text-gray-400 text-sm">{formatNumber(m.inferior)}</td>
                        <td className="py-2 px-3 text-right text-green-400 font-bold text-sm">{formatNumber(m.proyectado)}</td>
                        <td className="py-2 px-3 text-right text-gray-400 text-sm">{formatNumber(m.superior)}</td>
                        <td className="py-2 px-3 text-right">
                          <span className={`text-xs font-semibold ${m.variacion.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>
                            {m.variacion}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Proyección por Entidad */}
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-400" />
                Proyección por Entidad — Top 5 Proveedores
              </h3>
              <p className="text-sm text-gray-400 mb-6">Participación actual vs participación estimada según tendencia del mercado</p>

              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={proyecciones?.dataEntidad || []} layout="vertical" margin={{ left: 10, right: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} />
                  <XAxis type="number" stroke="#9ca3af" tickFormatter={v => `${v}%`} />
                  <YAxis dataKey="nombre" type="category" stroke="#e5e7eb" width={180} tick={{ fontSize: 10, fill: '#E5E7EB' }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                    formatter={(value, name) => [`${value}%`, name]}
                  />
                  <Legend />
                  <Bar dataKey="actual"     fill="#06b6d4" name="Participación Actual %"  radius={[0,4,4,0]} barSize={14} />
                  <Bar dataKey="proyectado" fill="#a78bfa" name="Proyección %"             radius={[0,4,4,0]} barSize={14} opacity={0.85} />
                </BarChart>
              </ResponsiveContainer>

              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(proyecciones?.dataEntidad || []).map((e, i) => (
                  <div key={i} className="p-4 bg-gray-900 rounded-xl border border-gray-700 flex items-start gap-3">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                      style={{ backgroundColor: COLORS[i % COLORS.length] }}
                    >
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white text-xs font-semibold truncate">{e.nombre}</p>
                      <p className="text-gray-400 text-xs mt-1">{formatCurrency(e.valor)}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-cyan-400 text-xs">Actual: {e.actual}%</span>
                        <span className="text-gray-600">→</span>
                        <span className={`text-xs font-bold flex items-center gap-0.5 ${e.proyectado >= e.actual ? 'text-green-400' : 'text-red-400'}`}>
                          Est: {e.proyectado}%
                          {e.proyectado >= e.actual
                            ? <ArrowUpRight className="w-3 h-3" />
                            : <ArrowDownRight className="w-3 h-3" />}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── CONCENTRATION ── */}
        {activeTab === 'concentration' && (
          <div className="space-y-6">
            <div className="bg-gray-800 rounded-2xl p-6 border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                <Target className="w-5 h-5 text-orange-400" />
                Análisis de Concentración - Top 10 Proveedores
              </h3>
              <ResponsiveContainer width="100%" height={400}>
                <FunnelChart>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px' }}
                    formatter={(value) => formatCurrency(value)}
                  />
                  <Funnel
                    dataKey="value"
                    data={datosFiltrados.distribucionValores.slice(0, 10)}
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                  >
                    {datosFiltrados.distribucionValores.slice(0, 10).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Funnel>
                </FunnelChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <p className="text-sm text-gray-400 mb-2">Concentración Top 10</p>
                <p className="text-3xl font-bold text-cyan-400">{metricasAvanzadas?.concentracionTop10}%</p>
                <p className="text-xs text-gray-500 mt-1">del valor total</p>
              </div>
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <p className="text-sm text-gray-400 mb-2">Valor Promedio</p>
                <p className="text-2xl font-bold text-green-400">{formatCurrency(metricasAvanzadas?.valorPromedio || 0)}</p>
                <p className="text-xs text-gray-500 mt-1">por contrato</p>
              </div>
              <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
                <p className="text-sm text-gray-400 mb-2">Crecimiento Interanual</p>
                <p className={`text-3xl font-bold ${parseFloat(metricasAvanzadas?.crecimientoInteranual || 0) > 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {metricasAvanzadas?.crecimientoInteranual}%
                </p>
                <p className="text-xs text-gray-500 mt-1">vs año anterior</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* DataInsight Assistant - ChatBot Inteligente */}
      
    </div>
  );
};

export default Analytics;