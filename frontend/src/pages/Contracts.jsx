import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, Filter, ChevronLeft, ChevronRight, 
  Eye, X, ArrowUpDown, FileText, Database, AlertCircle, RefreshCw,
  Building2, Users, DollarSign, FileSpreadsheet, Table as TableIcon
} from 'lucide-react';
import { dashboardAPI } from '../services/api';
import { formatCurrency, formatNumber } from '../utils/formatters';
import * as XLSX from 'xlsx';

const Contracts = ({ onDataLoad }) => {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    estado: '',
    municipio: '',
    proveedor: ''
  });
  const [showFilters, setShowFilters] = useState(false);

  // Estado para el modal de detalle
  const [selectedContract, setSelectedContract] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadContracts = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const params = {
        page,
        limit,
        ...(search && { search }),
        ...(filters.estado && { estado: filters.estado }),
        ...(filters.municipio && { municipio: filters.municipio }),
        ...(filters.proveedor && { proveedor: filters.proveedor })
      };

      const response = await dashboardAPI.getContracts(params);
      
      if (response.data && Array.isArray(response.data)) {
        setContracts(response.data);
        setTotal(response.total || 0);

        if (onDataLoad) {
          const stats = {
            total_contratos: response.total || 0,
            valor_total: response.data.reduce((sum, c) => sum + (c.valor_contrato || 0), 0),
            total_proveedores: new Set(response.data.map(c => c.proveedor).filter(Boolean)).size
          };

          const metricasAvanzadas = {
            totalContratos: stats.total_contratos,
            valorTotal: stats.valor_total,
            crecimientoInteranual: 0,
            concentracionTop10: 0,
            valorPromedio: stats.total_contratos > 0 ? stats.valor_total / stats.total_contratos : 0,
            eficiencia: stats.total_proveedores > 0 ? (stats.total_contratos / stats.total_proveedores).toFixed(1) : 0,
            totalProveedores: stats.total_proveedores
          };

          onDataLoad({
            analyticsData: {
              stats,
              tendencia: [],
              proveedores: response.data.reduce((acc, c) => {
                const existing = acc.find(p => p.proveedor === c.proveedor);
                if (existing) {
                  existing.valor_total += c.valor_contrato || 0;
                  existing.total_contratos += 1;
                } else {
                  acc.push({
                    proveedor: c.proveedor || 'N/A',
                    valor_total: c.valor_contrato || 0,
                    total_contratos: 1
                  });
                }
                return acc;
              }, []).sort((a, b) => b.valor_total - a.valor_total),
              porEstado: response.data.reduce((acc, c) => {
                const existing = acc.find(e => e.estado === c.estado);
                if (existing) {
                  existing.cantidad += 1;
                } else {
                  acc.push({ estado: c.estado || 'N/A', cantidad: 1 });
                }
                return acc;
              }, []),
              porMunicipio: response.data.reduce((acc, c) => {
                const existing = acc.find(m => m.municipio === c.municipio);
                if (existing) {
                  existing.cantidad += 1;
                } else {
                  acc.push({ municipio: c.municipio || 'N/A', cantidad: 1 });
                }
                return acc;
              }, []).sort((a, b) => b.cantidad - a.cantidad),
              porAnio: [],
              distribucionValores: []
            },
            metricasAvanzadas
          });
        }
      } else {
        setError('La respuesta del servidor no es válida');
      }
      
    } catch (err) {
      let errorMessage = 'Error al cargar los datos';
      
      if (err.code === 'ECONNREFUSED') {
        errorMessage = 'No se puede conectar con el backend';
      } else if (err.response?.status === 404) {
        errorMessage = 'Endpoint no encontrado';
      } else if (err.response?.status === 500) {
        errorMessage = 'Error del servidor';
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [onDataLoad, page, limit, search, filters]);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  const totalPages = Math.ceil(total / limit);

  // Función para exportar a Excel
  const handleExportExcel = () => {
    try {
      const excelData = contracts.map(contract => ({
        'NÚMERO CONTRATO': contract.numero_contrato || 'N/A',
        'PROVEEDOR': contract.proveedor || 'No definido',
        'OBJETO CONTRATACIÓN': contract.objeto_contratacion || 'Sin objeto',
        'VALOR': contract.valor_contrato || 0,
        'ESTADO': contract.estado || 'N/A',
        'MUNICIPIO': contract.municipio || 'N/A',
        'DEPARTAMENTO': contract.departamento || 'N/A',
        'MODALIDAD': contract.modalidad_contratacion || 'N/A',
        'FECHA INICIO': contract.fecha_inicio ? new Date(contract.fecha_inicio).toLocaleDateString('es-CO') : 'N/A',
        'FECHA FIN': contract.fecha_fin ? new Date(contract.fecha_fin).toLocaleDateString('es-CO') : 'N/A'
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      worksheet['!cols'] = [
        { wch: 25 }, { wch: 40 }, { wch: 60 }, { wch: 20 },
        { wch: 15 }, { wch: 20 }, { wch: 20 }, { wch: 25 },
        { wch: 15 }, { wch: 15 }
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Contratos");
      
      const fileName = `Reporte_Contratos_${new Date().toISOString().slice(0,10)}.xlsx`;
      XLSX.writeFile(workbook, fileName);
      
    } catch (error) {
      console.error('Error exportando a Excel:', error);
      alert('Error al exportar el archivo Excel');
    }
  };

  // Funciones para el modal
  const openModal = (contract) => {
    setSelectedContract(contract);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setTimeout(() => setSelectedContract(null), 300);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // ✅ NUEVA FUNCIÓN: Obtener campos adicionales excluyendo los principales
  const getAdditionalFields = (contract) => {
    const excludedFields = [
      'id', 'numero_contrato', 'proveedor', 'objeto_contratacion', 
      'valor_contrato', 'estado', 'municipio', 'departamento', 
      'fecha_inicio', 'fecha_fin', 'modalidad_contratacion'
    ];
    
    return Object.entries(contract).filter(([key]) => !excludedFields.includes(key));
  };

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white">Explorador de Contratos</h1>
              <p className="text-gray-400 mt-1">Visualización completa de {formatNumber(total)} registros</p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={handleExportExcel}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2 transition"
              >
                <FileSpreadsheet className="w-4 h-4" /> Excel
              </button>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-900 border border-red-700 rounded-xl p-6 flex items-start gap-4">
            <AlertCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-white mb-2">Error</h3>
              <p className="text-red-200 mb-4">{error}</p>
              <button onClick={loadContracts} className="px-4 py-2 bg-red-700 text-white rounded-lg hover:bg-red-600 flex items-center gap-2">
                <RefreshCw className="w-4 h-4" /> Reintentar
              </button>
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div className="bg-gray-800 rounded-xl p-6 mb-6 border border-gray-700">
          <div className="flex gap-4 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por número, proveedor, objeto..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="w-full pl-10 pr-4 py-3 border border-gray-700 rounded-lg bg-gray-700 text-white focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`px-6 py-3 rounded-lg flex items-center gap-2 ${showFilters ? 'bg-cyan-600' : 'bg-gray-700'} text-white`}
            >
              <Filter className="w-5 h-5" /> Filtros
              {showFilters && <X className="w-4 h-4" />}
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-700">
              <div>
                <label className="block text-sm text-gray-300 mb-2">Estado</label>
                <select
                  value={filters.estado}
                  onChange={(e) => { setFilters({...filters, estado: e.target.value}); setPage(1); }}
                  className="w-full px-4 py-2 border border-gray-700 rounded-lg bg-gray-700 text-white"
                >
                  <option value="">Todos</option>
                  <option value="Adjudicado">Adjudicado</option>
                  <option value="Seleccionado">Seleccionado</option>
                  <option value="Evaluación">Evaluación</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-2">Municipio</label>
                <input
                  type="text"
                  placeholder="Ej: Pereira"
                  value={filters.municipio}
                  onChange={(e) => { setFilters({...filters, municipio: e.target.value}); setPage(1); }}
                  className="w-full px-4 py-2 border border-gray-700 rounded-lg bg-gray-700 text-white"
                />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-2">Proveedor</label>
                <input
                  type="text"
                  placeholder="Nombre del proveedor"
                  value={filters.proveedor}
                  onChange={(e) => { setFilters({...filters, proveedor: e.target.value}); setPage(1); }}
                  className="w-full px-4 py-2 border border-gray-700 rounded-lg bg-gray-700 text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Tabla */}
        <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-700 bg-gray-900 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-cyan-400" />
              <h3 className="text-lg font-semibold text-white">Registros ({formatNumber(total)})</h3>
            </div>
            <select
              value={limit}
              onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
              className="px-3 py-1 border border-gray-700 rounded-lg bg-gray-700 text-white"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={500}>500</option>
              <option value={1000}>1,000</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-cyan-700 text-white">
                <tr>
                  <th className="px-4 py-4 text-left text-xs font-semibold uppercase">Número Contrato</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold uppercase">Proveedor</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold uppercase">Objeto</th>
                  <th className="px-4 py-4 text-right text-xs font-semibold uppercase">Valor</th>
                  <th className="px-4 py-4 text-center text-xs font-semibold uppercase">Estado</th>
                  <th className="px-4 py-4 text-center text-xs font-semibold uppercase">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500 mx-auto"></div>
                      <p className="mt-4">Cargando contratos...</p>
                    </td>
                  </tr>
                ) : contracts.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p className="text-lg">No se encontraron contratos</p>
                      <p className="text-sm mt-2">Total en BD: {formatNumber(total)}</p>
                    </td>
                  </tr>
                ) : (
                  contracts.map((contract, index) => (
                    <tr key={contract.id || index} className="hover:bg-gray-700 transition">
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="text-sm font-semibold text-cyan-400">{contract.numero_contrato || 'N/A'}</span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-blue-900 flex items-center justify-center">
                            <Users className="w-4 h-4 text-blue-400" />
                          </div>
                          <span className="text-sm text-gray-300 truncate max-w-xs">{contract.proveedor || 'N/A'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-sm text-gray-300 truncate max-w-xs block">{contract.objeto_contratacion || 'N/A'}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-white">{formatCurrency(contract.valor_contrato)}</span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-center">
                        <span className="px-2 py-1 text-xs rounded-full bg-green-900 text-green-300 border border-green-700">
                          {contract.estado || 'N/A'}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-center">
                        <button 
                          onClick={() => openModal(contract)}
                          className="text-cyan-400 hover:text-cyan-300 text-sm font-medium flex items-center justify-center gap-1"
                        >
                          <Eye className="w-4 h-4" /> Ver
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {contracts.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-700 bg-gray-900 flex items-center justify-between">
              <span className="text-sm text-gray-400">
                Mostrando {((page - 1) * limit) + 1} a {Math.min(page * limit, total)} de {formatNumber(total)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 border border-gray-700 rounded-lg disabled:opacity-50 hover:bg-gray-700 transition"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm text-gray-300">Página {page} de {totalPages || 1}</span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-4 py-2 border border-gray-700 rounded-lg disabled:opacity-50 hover:bg-gray-700 transition"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Resumen rápido */}
        {!loading && contracts.length > 0 && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
              <div className="flex items-center gap-3">
                <Building2 className="w-5 h-5 text-cyan-400" />
                <div>
                  <p className="text-xs text-gray-400">Total en página</p>
                  <p className="text-lg font-bold text-white">{formatNumber(contracts.length)}</p>
                </div>
              </div>
            </div>
            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
              <div className="flex items-center gap-3">
                <DollarSign className="w-5 h-5 text-green-400" />
                <div>
                  <p className="text-xs text-gray-400">Valor en página</p>
                  <p className="text-lg font-bold text-white">{formatCurrency(contracts.reduce((sum, c) => sum + (c.valor_contrato || 0), 0))}</p>
                </div>
              </div>
            </div>
            <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
              <div className="flex items-center gap-3">
                <Users className="w-5 h-5 text-purple-400" />
                <div>
                  <p className="text-xs text-gray-400">Proveedores únicos</p>
                  <p className="text-lg font-bold text-white">{formatNumber(new Set(contracts.map(c => c.proveedor).filter(Boolean)).size)}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL DE DETALLE DEL CONTRATO - MEJORADO */}
      {isModalOpen && selectedContract && (
        <div className="fixed inset-0 z-[60] overflow-y-auto" role="dialog" aria-modal="true">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            
            <div 
              className="fixed inset-0 bg-gray-900 bg-opacity-75 transition-opacity" 
              onClick={closeModal}
            ></div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen">&#8203;</span>

            <div className="inline-block align-bottom bg-gray-800 rounded-2xl text-left overflow-hidden shadow-2xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl w-full border border-gray-700 max-h-[90vh] overflow-y-auto">
              
              {/* Header del Modal */}
              <div className="bg-gradient-to-r from-cyan-700 to-blue-800 px-6 py-4 flex justify-between items-center sticky top-0">
                <div>
                  <h3 className="text-xl font-bold text-white">Detalle del Contrato</h3>
                  <p className="text-sm text-cyan-100 mt-1 font-mono">{selectedContract.numero_contrato}</p>
                </div>
                <button onClick={closeModal} className="text-cyan-200 hover:text-white transition p-1">
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Body del Modal */}
              <div className="bg-gray-800 px-6 py-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Sección Información General */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-cyan-400 uppercase tracking-wider border-b border-gray-700 pb-2 mb-3 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Información Principal
                    </h4>
                    
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Proveedor</p>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-blue-400" />
                        <p className="text-sm font-medium text-white">{selectedContract.proveedor || 'No definido'}</p>
                      </div>
                    </div>
                    
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Objeto del Contrato</p>
                      <p className="text-sm text-gray-300 leading-relaxed bg-gray-700/50 p-3 rounded-lg">
                        {selectedContract.objeto_contratacion || 'Sin descripción'}
                      </p>
                    </div>
                    
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Estado Actual</p>
                      <span className="px-3 py-1.5 text-xs rounded-full bg-green-900/50 text-green-300 border border-green-700 inline-flex items-center gap-2">
                        <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                        {selectedContract.estado || 'Pendiente'}
                      </span>
                    </div>
                  </div>

                  {/* Sección Financiera y Ubicación */}
                  <div className="space-y-4">
                    <h4 className="text-sm font-bold text-purple-400 uppercase tracking-wider border-b border-gray-700 pb-2 mb-3 flex items-center gap-2">
                      <DollarSign className="w-4 h-4" />
                      Datos Económicos y Geográficos
                    </h4>
                    
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Valor Total del Contrato</p>
                      <p className="text-2xl font-bold text-green-400">
                        {formatCurrency(selectedContract.valor_contrato)}
                      </p>
                    </div>
                    
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Ubicación</p>
                      <div className="flex items-center gap-2 text-white">
                        <Users className="w-4 h-4 text-orange-400" />
                        <p className="text-sm">{selectedContract.municipio || 'N/A'}</p>
                      </div>
                      {selectedContract.departamento && (
                        <p className="text-xs text-gray-400 mt-1 ml-6">{selectedContract.departamento}</p>
                      )}
                    </div>
                    
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Fecha de Inicio</p>
                      <div className="flex items-center gap-2 text-white">
                        <FileText className="w-4 h-4 text-cyan-400" />
                        <p className="text-sm">{formatDate(selectedContract.fecha_inicio)}</p>
                      </div>
                    </div>
                    
                    {selectedContract.fecha_fin && (
                      <div>
                        <p className="text-xs text-gray-400 mb-1">Fecha de Fin</p>
                        <div className="flex items-center gap-2 text-white">
                          <FileText className="w-4 h-4 text-red-400" />
                          <p className="text-sm">{formatDate(selectedContract.fecha_fin)}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ✅ NUEVA SECCIÓN: Detalles adicionales como TABLA */}
                {getAdditionalFields(selectedContract).length > 0 && (
                  <div className="mt-6 pt-6 border-t border-gray-700">
                    <h4 className="text-sm font-bold text-yellow-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <TableIcon className="w-4 h-4" />
                      Detalles Adicionales
                    </h4>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-700/50">
                          <tr>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-gray-300 uppercase">Campo</th>
                            <th className="text-left px-4 py-2 text-xs font-semibold text-gray-300 uppercase">Valor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-700">
                          {getAdditionalFields(selectedContract).map(([key, value]) => (
                            <tr key={key} className="hover:bg-gray-700/30 transition">
                              <td className="px-4 py-3 text-gray-400 font-medium capitalize whitespace-nowrap">
                                {key.replace(/_/g, ' ')}
                              </td>
                              <td className="px-4 py-3 text-gray-200">
                                {value === null || value === '' ? (
                                  <span className="text-gray-500 italic">No disponible</span>
                                ) : typeof value === 'boolean' ? (
                                  <span className={value ? 'text-green-400' : 'text-red-400'}>
                                    {value ? 'Sí' : 'No'}
                                  </span>
                                ) : (
                                  String(value)
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Footer Modal */}
              <div className="bg-gray-900/50 px-6 py-4 flex justify-end border-t border-gray-700 sticky bottom-0">
                <button 
                  onClick={closeModal} 
                  className="px-6 py-2.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition text-sm font-medium shadow-lg"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Contracts;