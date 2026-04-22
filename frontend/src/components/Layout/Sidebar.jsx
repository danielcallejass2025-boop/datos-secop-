import React from 'react';
import { 
  LayoutDashboard, FileText, BarChart3, Settings, 
  ChevronRight, Moon, Sun, X, Menu 
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const menuItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/contracts', label: 'Explorador de Datos', icon: FileText },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/settings', label: 'Configuración', icon: Settings },
];

const Sidebar = ({ isOpen, onClose, darkMode, onToggleDarkMode }) => {
  const location = useLocation();

  return (
    <>
      {/* Overlay móvil */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar - COLORES AJUSTADOS PARA MANTENER LA UNIDAD VISUAL */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-gray-800 border-r border-gray-700 shadow-xl
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Header Sidebar */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-700 bg-gray-900">
          <span className="text-lg font-bold text-white tracking-wider">SECOP</span>
          <button onClick={onClose} className="lg:hidden text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Menú */}
        <nav className="mt-6 px-4 space-y-2">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={`
                  flex items-center justify-between px-4 py-3 rounded-lg transition-all duration-200 group
                  ${isActive 
                    ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-500/20' 
                    : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                  }
                `}
              >
                <div className="flex items-center">
                  <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-gray-400 group-hover:text-white'}`} />
                  <span className="ml-3 font-medium">{item.label}</span>
                </div>
                {isActive && <ChevronRight className="h-4 w-4 text-cyan-300" />}
              </Link>
            );
          })}
        </nav>

        {/* Footer Sidebar - Modo Oscuro */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-700 bg-gray-800">
          <button
            onClick={onToggleDarkMode}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition"
          >
            {darkMode ? (
              <>
                <Sun className="w-5 h-5 text-yellow-400" />
                <span className="font-medium text-sm">Modo Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-5 h-5 text-blue-300" />
                <span className="font-medium text-sm">Modo Oscuro</span>
              </>
            )}
          </button>
          
          <p className="text-xs text-gray-500 text-center mt-4 font-mono">
            v3.0 - Gobernación de Risaralda
          </p>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;