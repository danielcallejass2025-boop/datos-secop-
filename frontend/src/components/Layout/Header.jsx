import React from 'react';
import { BarChart3, Download, Bell, Settings, Moon, Sun } from 'lucide-react';
import { exportURLs } from '../../services/api';

const Header = ({ darkMode, onToggleDarkMode }) => {
  return (
    <header className="bg-white shadow-lg border-b-4 border-primary-600 sticky top-0 z-50">
      <div className="px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="p-2 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg shadow-md">
              <BarChart3 className="h-8 w-8 text-white" />
            </div>
            <div className="ml-4">
              <h1 className="text-2xl font-bold text-gray-900">Dashboard SECOP</h1>
              <p className="text-sm text-gray-600">Gobernación de Risaralda</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <button 
              onClick={onToggleDarkMode}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition"
            >
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            
            <button className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
            </button>
            
            <button className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition">
              <Settings className="w-5 h-5" />
            </button>
            
            <div className="h-6 w-px bg-gray-300 mx-2"></div>
            
            <a href={exportURLs.excel} className="flex items-center px-4 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 transition shadow-md">
              <Download className="w-4 h-4 mr-2" /> 
              <span className="hidden sm:inline">Excel</span>
            </a>
            <a href={exportURLs.csv} className="flex items-center px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition shadow-md">
              <Download className="w-4 h-4 mr-2" /> 
              <span className="hidden sm:inline">CSV</span>
            </a>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;