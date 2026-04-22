import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Bot, User, TrendingUp, DollarSign, Building2, MapPin, PieChart, BarChart3 } from 'lucide-react';
import { tokenize, extractIntent, generateResponse } from '../utils/nlpEngine';

const ChatBot = ({ analyticsData, metricasAvanzadas, activeTab = 'overview' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      type: 'bot',
      text: `👋 ¡Hola! Soy **DataInsight Assistant**.

**Puedo ayudarte con:**
• 📊 Resumen General (${activeTab === 'overview' ? '✓ Visible' : 'Oculto'})
• 🏆 Proveedores (${activeTab === 'providers' ? '✓ Visible' : 'Oculto'})
• 📈 Proyecciones (${activeTab === 'projections' ? '✓ Visible' : 'Oculto'})
• 🎯 Concentración (${activeTab === 'concentration' ? '✓ Visible' : 'Oculto'})

Escribe tu pregunta o usa las sugerencias.`,
      responseType: 'welcome',
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;

    const userMessage = { 
      type: 'user', 
      text: input,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, userMessage]);
    const question = input;
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      try {
        const tokens = tokenize(question);
        const intent = extractIntent(tokens, { analyticsData, metricasAvanzadas, activeTab });
        const response = generateResponse(intent, analyticsData, metricasAvanzadas, activeTab);
        
        setMessages(prev => [...prev, { 
          type: 'bot', 
          text: response.text, 
          responseType: response.type,
          timestamp: new Date()
        }]);

        // Agregar insights adicionales automáticamente
        if (response.suggestedQuestions && response.suggestedQuestions.length > 0) {
          setTimeout(() => {
            setMessages(prev => [...prev, {
              type: 'bot',
              text: `💡 **También podrías preguntar:**\n${response.suggestedQuestions.map(q => `• ${q}`).join('\n')}`,
              responseType: 'info',
              timestamp: new Date()
            }]);
          }, 300);
        }

        // Insights contextuales según la pregunta
        if (question.toLowerCase().includes('valor') || question.toLowerCase().includes('dinero')) {
          setTimeout(() => {
            const valorPorEstado = analyticsData.porEstado?.reduce((acc, e) => {
              acc[e.estado] = Math.round((metricasAvanzadas?.valorTotal || 0) * (e.cantidad / (analyticsData.porEstado?.reduce((s, x) => s + x.cantidad, 0) || 1)));
              return acc;
            }, {}) || {};
            
            setMessages(prev => [...prev, {
              type: 'bot',
              text: `📊 **Valor por Estado:**\n${Object.entries(valorPorEstado).map(([estado, valor]) => `• ${estado}: ${new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 }).format(valor)}`).join('\n')}`,
              responseType: 'info',
              timestamp: new Date()
            }]);
          }, 600);
        }

        // Si pregunta sobre proyecciones
        if (question.toLowerCase().includes('proyeccion') || question.toLowerCase().includes('futuro')) {
          setTimeout(() => {
            setMessages(prev => [...prev, {
              type: 'bot',
              text: `🔮 **Dato adicional:** La confianza del modelo de proyección es del ${analyticsData.proyecciones?.confianza || 0}%. ¿Quieres ver la proyección anual o mensual?`,
              responseType: 'info',
              timestamp: new Date()
            }]);
          }, 600);
        }

      } catch (error) {
        console.error('Error procesando pregunta:', error);
        setMessages(prev => [...prev, { 
          type: 'bot', 
          text: '⚠️ Error al procesar. Intenta de nuevo.',
          responseType: 'error',
          timestamp: new Date()
        }]);
      } finally {
        setIsTyping(false);
      }
    }, 400);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const getMessageStyle = (type) => {
    switch(type) {
      case 'success': return 'bg-green-900/90 border-green-700 text-green-50';
      case 'warning': return 'bg-yellow-900/90 border-yellow-700 text-yellow-50';
      case 'error': return 'bg-red-900/90 border-red-700 text-red-50';
      case 'welcome': return 'bg-gradient-to-r from-cyan-900/90 to-blue-900/90 border-cyan-700 text-cyan-50';
      case 'info': return 'bg-blue-900/90 border-blue-700 text-blue-50';
      default: return 'bg-gray-800/90 border-gray-700 text-gray-50';
    }
  };

  const suggestedQuestions = [
    "Total contratos",
    "Valor por sección",
    "Top proveedores",
    "Proyección anual",
    "Concentración"
  ];

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('es-CO', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const formatCurrency = (value) => {
    if (!value && value !== 0) return '$0';
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatNumber = (value) => {
    if (!value && value !== 0) return '0';
    return new Intl.NumberFormat('es-CO').format(value);
  };

  // Calcular valores por sección
  const getValorPorSeccion = () => {
    const totalValor = metricasAvanzadas?.valorTotal || 0;
    const totalContratos = metricasAvanzadas?.totalContratos || 0;
    
    // Por estado
    const valorPorEstado = analyticsData.porEstado?.map(e => ({
      estado: e.estado,
      contratos: e.cantidad,
      valorEstimado: Math.round(totalValor * (e.cantidad / (analyticsData.porEstado?.reduce((s, x) => s + x.cantidad, 0) || 1))),
      porcentaje: ((e.cantidad / totalContratos) * 100).toFixed(1)
    })) || [];

    // Por municipio (top 5)
    const valorPorMunicipio = analyticsData.porMunicipio?.slice(0, 5).map(m => ({
      municipio: m.municipio,
      contratos: m.cantidad,
      porcentaje: ((m.cantidad / totalContratos) * 100).toFixed(1)
    })) || [];

    return { valorPorEstado, valorPorMunicipio };
  };

  const { valorPorEstado, valorPorMunicipio } = getValorPorSeccion();

  return (
    <>
      {/* Botón Flotante Compacto */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-4 right-4 z-50 p-3 rounded-full shadow-xl transition-all duration-300 ${
          isOpen 
            ? 'bg-red-600 hover:bg-red-700 rotate-90' 
            : 'bg-gradient-to-br from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700'
        }`}
      >
        {isOpen ? (
          <X className="w-5 h-5 text-white" />
        ) : (
          <MessageCircle className="w-5 h-5 text-white" />
        )}
      </button>

      {/* Ventana del Chat - Más Compacta */}
      {isOpen && (
        <div className="fixed bottom-16 right-4 z-50 w-80 max-h-[500px] bg-gray-900 rounded-xl shadow-2xl border border-gray-700 flex flex-col overflow-hidden">
          {/* Header Compacto */}
          <div className="bg-gradient-to-r from-cyan-600 to-blue-600 p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-white rounded-full">
                <Bot className="w-4 h-4 text-cyan-600" />
              </div>
              <div>
                <h3 className="text-white font-bold text-sm">DataInsight</h3>
                <p className="text-cyan-100 text-[10px]">Sección: {activeTab}</p>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-white/20 rounded transition"
            >
              <X className="w-4 h-4 text-white" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 max-h-[320px]">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex items-start gap-2 ${
                  message.type === 'user' ? 'flex-row-reverse' : ''
                }`}
              >
                <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                  message.type === 'user' 
                    ? 'bg-blue-600' 
                    : 'bg-gradient-to-br from-cyan-500 to-blue-600'
                }`}>
                  {message.type === 'user' ? (
                    <User className="w-3 h-3 text-white" />
                  ) : (
                    <Bot className="w-3 h-3 text-white" />
                  )}
                </div>
                <div className={`max-w-[75%] p-2 rounded-lg border text-xs leading-relaxed ${
                  message.type === 'user'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : getMessageStyle(message.responseType)
                }`}>
                  <p className="whitespace-pre-line">
                    {message.text.split('**').map((part, i) => 
                      i % 2 === 1 ? <strong key={i}>{part}</strong> : part
                    )}
                  </p>
                  <p className="text-[9px] mt-1 opacity-70 text-right">
                    {formatTime(message.timestamp)}
                  </p>
                </div>
              </div>
            ))}
            
            {isTyping && (
              <div className="flex items-start gap-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                  <Bot className="w-3 h-3 text-white" />
                </div>
                <div className="bg-gray-800 border border-gray-700 p-2 rounded-lg">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Sugerencias rápidas - ARRIBA del input */}
          <div className="px-3 py-2 bg-gray-800/50 border-t border-gray-700 border-b">
            <div className="flex flex-wrap gap-1.5">
              {suggestedQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setInput(q);
                    setTimeout(() => handleSend(), 100);
                  }}
                  className="flex-shrink-0 px-2 py-1 bg-gray-700 hover:bg-gray-600 text-[10px] text-gray-300 rounded transition whitespace-nowrap"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Input */}
          <div className="p-3 bg-gray-800">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Escribe tu pregunta..."
                className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white text-xs placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                disabled={isTyping}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isTyping}
                className="p-2 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ChatBot;