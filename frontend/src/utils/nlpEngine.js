// ============================================
// DataInsight Assistant - Motor NLP Avanzado con Conocimiento de Secciones
// ============================================

const knowledgeBase = {
  contratos: ['contrato', 'contratos', 'registro', 'registros', 'proceso', 'procesos', 'licitacion', 'licitaciones'],
  valor: ['valor', 'dinero', 'peso', 'monto', 'costo', 'inversion', 'presupuesto', 'total', 'suma', 'cuanto', 'cuánto', 'precio'],
  proveedor: ['proveedor', 'contratista', 'empresa', 'compania', 'negocio', 'firma', 'entidad', 'organizacion', 'quien', 'quiénes'],
  municipio: ['municipio', 'ciudad', 'lugar', 'ubicacion', 'ubicación', 'zona', 'area', 'área', 'region', 'región', 'localidad'],
  tiempo: ['año', 'anio', 'tiempo', 'periodo', 'período', 'fecha', 'mes', 'dia', 'día', 'cuando', 'cuándo', 'momento'],
  estado: ['estado', 'situacion', 'situación', 'condicion', 'condición', 'fase', 'etapa', 'status', 'estatus'],
  seccion: ['seccion', 'sección', 'tab', 'pestaña', 'vista', 'pagina', 'página'],
  grafica: ['grafica', 'gráfica', 'gráfico', 'chart', 'visualizacion', 'visualización'],
  proyeccion: ['proyeccion', 'proyección', 'futuro', 'estimacion', 'estimación', 'prediccion', 'predicción'],
  concentracion: ['concentracion', 'concentración', 'participacion', 'participación', 'share', 'cuota', 'porcentaje'],
  resumen: ['resumen', 'overview', 'general', 'panorama', 'vista'],
  top: ['top', 'mejor', 'mayor', 'principal', 'lider', 'líder', 'primero', 'segundo', 'ranking']
};

export const tokenize = (text) => {
  return text.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 1);
};

export const detectCategory = (tokens) => {
  const categories = {};
  tokens.forEach(token => {
    Object.keys(knowledgeBase).forEach(category => {
      if (knowledgeBase[category].some(keyword => 
          token.includes(keyword) || keyword.includes(token))) {
        categories[category] = (categories[category] || 0) + 1;
      }
    });
  });
  return categories;
};

export const extractIntent = (tokens, data) => {
  const intent = {
    type: null,
    entities: {},
    confidence: 0,
    categories: detectCategory(tokens),
    activeTab: data.activeTab
  };

  const numbers = tokens.filter(t => /^\d+$/.test(t));
  if (numbers.length > 0) {
    intent.entities.numbers = numbers.map(n => parseInt(n));
  }

  const isQuestion = tokens.some(t => ['cuantos', 'cuántos', 'cual', 'cuál', 'como', 'cómo', 'donde', 'dónde'].includes(t));
  const cats = intent.categories;

  // Detección de intenciones mejorada
  if (cats.seccion || cats.grafica) {
    if (cats.valor) {
      intent.type = 'valor_por_seccion';
      intent.confidence = 0.95;
    } else if (cats.contratos) {
      intent.type = 'contratos_por_seccion';
      intent.confidence = 0.9;
    } else {
      intent.type = 'informacion_seccion';
      intent.confidence = 0.85;
    }
  }
  else if (cats.proyeccion) {
    intent.type = 'proyecciones';
    intent.confidence = 0.9;
  }
  else if (cats.contratos && cats.total) {
    intent.type = 'total_contratos';
    intent.confidence = 0.95;
  }
  else if (cats.valor && cats.total) {
    intent.type = 'valor_total';
    intent.confidence = 0.95;
  }
  else if (cats.proveedor && cats.top) {
    intent.type = 'top_proveedores';
    intent.confidence = 0.9;
    intent.entities.limit = numbers.find(n => n <= 10) || 5;
  }
  else if (cats.municipio && cats.top) {
    intent.type = 'municipios';
    intent.confidence = 0.9;
    intent.entities.limit = numbers.find(n => n <= 10) || 5;
  }
  else if (cats.estado) {
    intent.type = 'por_estado';
    intent.confidence = 0.85;
  }
  else if (cats.concentracion) {
    intent.type = 'concentracion';
    intent.confidence = 0.85;
  }
  else if (tokens.some(t => ['hola', 'buenos', 'hey', 'hi'].includes(t))) {
    intent.type = 'saludo';
    intent.confidence = 0.95;
  }

  if (!intent.type) {
    intent.type = 'desconocido';
    intent.confidence = 0.3;
  }

  return intent;
};

export const generateResponse = (intent, analyticsData, metricasAvanzadas, activeTab) => {
  const formatCurrency = (value) => {
    if (value === null || value === undefined) return '$0';
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatNumber = (value) => {
    if (value === null || value === undefined) return '0';
    return new Intl.NumberFormat('es-CO').format(value);
  };

  let suggestedQuestions = [];

  // Calcular valores por sección
  const totalContratos = metricasAvanzadas?.totalContratos || 0;
  const totalValor = metricasAvanzadas?.valorTotal || 0;
  
  const valorPorEstado = analyticsData.porEstado?.map(e => {
    const totalEstados = analyticsData.porEstado?.reduce((s, x) => s + x.cantidad, 0) || 1;
    return {
      estado: e.estado,
      contratos: e.cantidad,
      valorEstimado: Math.round(totalValor * (e.cantidad / totalEstados)),
      porcentaje: ((e.cantidad / totalContratos) * 100).toFixed(1)
    };
  }) || [];

  switch(intent.type) {
    case 'saludo':
      suggestedQuestions = ['Valor por sección', 'Total contratos', 'Proyecciones'];
      return {
        text: `👋 ¡Hola! Estoy en la sección **${activeTab}**.

**Puedo ayudarte con:**
• Valores por sección/estado
• Contratos por municipio
• Proyecciones futuras
• Análisis de concentración

¿Qué deseas saber?`,
        type: 'welcome',
        suggestedQuestions
      };

    case 'valor_por_seccion':
      const valorText = valorPorEstado.map(v => 
        `• **${v.estado}**: ${formatCurrency(v.valorEstimado)}\n  ${v.contratos} contratos (${v.porcentaje}%)`
      ).join('\n\n');

      return {
        text: `💰 **Valor Total por Estado**\n\n${valorText}\n\n**Total General:** ${formatCurrency(totalValor)}`,
        type: 'success',
        suggestedQuestions: ['Valor por municipio', 'Concentración', 'Top proveedores']
      };

    case 'contratos_por_seccion':
      const contratosText = analyticsData.porEstado?.map(e => 
        `• **${e.estado}**: ${formatNumber(e.cantidad)} contratos`
      ).join('\n') || 'Sin datos';

      return {
        text: `📊 **Contratos por Estado**\n\n${contratosText}\n\n**Total:** ${formatNumber(totalContratos)}`,
        type: 'info',
        suggestedQuestions: ['Valor por estado', 'Municipios', 'Proyecciones']
      };

    case 'proyecciones':
      const proyecciones = analyticsData.proyecciones;
      if (!proyecciones) {
        return {
          text: `📈 **Proyecciones**\n\nNo hay datos de proyección disponibles en este momento.\n\nNavega a la pestaña **Proyecciones** para ver el análisis completo.`,
          type: 'warning',
          suggestedQuestions: ['Ir a proyecciones', 'Tendencia actual', 'Crecimiento']
        };
      }

      return {
        text: `📈 **Proyecciones**\n\n**Confianza del modelo:** ${proyecciones.confianza}%\n\n**Tendencia:** ${proyecciones.slopeC >= 0 ? '🟢 Crecimiento' : '🔴 Disminución'}\n\n**Proyección anual:** ${proyecciones.slopeC >= 0 ? '+' : ''}${Math.round(proyecciones.slopeC)} contratos/año`,
        type: 'info',
        suggestedQuestions: ['Ver gráfico proyecciones', 'Proyección mensual', 'Confianza del modelo']
      };

    case 'informacion_seccion':
      const seccionInfo = {
        overview: '📊 **Resumen General**\n\nEsta sección muestra:\n• Evolución temporal\n• Distribución por estado\n• Top municipios\n\n¿Quieres saber algo específico?',
        providers: '🏆 **Proveedores**\n\nEsta sección muestra:\n• Ranking detallado\n• Valor por proveedor\n• Porcentaje de participación\n\n¿Necesitas información específica?',
        projections: '📈 **Proyecciones**\n\nEsta sección muestra:\n• Proyección anual (3 años)\n• Proyección mensual (6 meses)\n• Proyección por entidad\n\n¿Quieres detalles?',
        concentration: '🎯 **Concentración**\n\nEsta sección muestra:\n• Análisis Top 10\n• Índice de concentración\n• Comparativas\n\n¿Qué deseas saber?'
      };

      return {
        text: seccionInfo[activeTab] || '📊 **Información de la Sección**\n\nNavega por las diferentes pestañas para ver análisis específicos.',
        type: 'info',
        suggestedQuestions: ['Total contratos', 'Valor total', 'Top proveedores']
      };

    case 'total_contratos':
      suggestedQuestions = ['Valor total', 'Por estado', 'Crecimiento'];
      return {
        text: `📊 **Total Contratos**\n\n${formatNumber(totalContratos)} contratos registrados\n\n📈 Crecimiento: ${metricasAvanzadas?.crecimientoInteranual > 0 ? '+' : ''}${metricasAvanzadas?.crecimientoInteranual}%\n\n👥 Proveedores: ${formatNumber(metricasAvanzadas?.totalProveedores || 0)}`,
        type: 'success',
        suggestedQuestions
      };

    case 'valor_total':
      return {
        text: `💰 **Valor Total**\n\n${formatCurrency(totalValor)}\n\n📊 Promedio: ${formatCurrency(metricasAvanzadas?.valorPromedio || 0)}\n\n🎯 Concentración: ${metricasAvanzadas?.concentracionTop10}%`,
        type: 'success',
        suggestedQuestions: ['Valor por sección', 'Top proveedores', 'Concentración']
      };

    case 'top_proveedores':
      const limit = intent.entities.limit || 5;
      const topProviders = analyticsData.proveedores?.slice(0, limit) || [];
      const providersText = topProviders.map((p, i) => {
        const porcentaje = ((p.valor_total / totalValor) * 100).toFixed(1);
        return `${i + 1}. **${p.proveedor}**\n   ${formatCurrency(p.valor_total)} (${porcentaje}%)`;
      }).join('\n\n');

      return {
        text: `🏆 **Top ${limit} Proveedores**\n\n${providersText}`,
        type: 'info',
        suggestedQuestions: ['Concentración', 'Comparar', 'Municipios']
      };

    case 'municipios':
      const munLimit = intent.entities.limit || 5;
      const topMunicipios = analyticsData.porMunicipio?.slice(0, munLimit) || [];
      const totalMun = analyticsData.porMunicipio?.reduce((sum, m) => sum + m.cantidad, 0) || 1;
      
      const municipiosText = topMunicipios.map((m, i) => {
        const porcentaje = ((m.cantidad / totalMun) * 100).toFixed(1);
        return `${i + 1}. **${m.municipio}**: ${formatNumber(m.cantidad)} (${porcentaje}%)`;
      }).join('\n');

      return {
        text: `📍 **Top ${munLimit} Municipios**\n\n${municipiosText}`,
        type: 'info',
        suggestedQuestions: ['Comparar municipios', 'Valor por municipio', 'Estados']
      };

    case 'concentracion':
      return {
        text: `🎯 **Concentración**\n\nTop 10: ${metricasAvanzadas?.concentracionTop10}%\n\n${metricasAvanzadas?.concentracionTop10 > 50 ? '⚠️ Alta' : metricasAvanzadas?.concentracionTop10 > 30 ? '🟡 Moderada' : '✅ Bien distribuido'}`,
        type: metricasAvanzadas?.concentracionTop10 > 50 ? 'warning' : 'info',
        suggestedQuestions: ['Top proveedores', 'Diversificación', 'Comparar']
      };

    case 'por_estado':
      const estadosText = analyticsData.porEstado?.map(e => 
        `• **${e.estado}**: ${formatNumber(e.cantidad)} contratos`
      ).join('\n') || 'Sin datos';

      return {
        text: `📋 **Por Estado**\n\n${estadosText}`,
        type: 'info',
        suggestedQuestions: ['Valor por estado', 'Adjudicados', 'Tendencia']
      };

    case 'desconocido':
      return {
        text: `🤔 No entendí completamente.

**Intenta con:**
• "Valor por sección"
• "Contratos por estado"
• "Proyecciones"
• "Top proveedores"

O usa las sugerencias.`,
        type: 'error',
        suggestedQuestions: ['Valor por sección', 'Total contratos', 'Proyecciones', 'Top proveedores']
      };

    default:
      return {
        text: 'Lo siento, no puedo procesar esa solicitud.',
        type: 'error',
        suggestedQuestions: ['Ayuda', 'Total contratos', 'Valor por sección']
      };
  }
};

export default {
  tokenize,
  detectCategory,
  extractIntent,
  generateResponse
};