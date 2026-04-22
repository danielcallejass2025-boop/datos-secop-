import React from 'react';

const KPICard = ({ title, value, subtitle, icon: Icon, color = 'blue', trend }) => {
  const colors = {
    blue: 'from-blue-500 to-blue-600',
    green: 'from-green-500 to-green-600',
    purple: 'from-purple-500 to-purple-600',
    orange: 'from-orange-500 to-orange-600',
    red: 'from-red-500 to-red-600',
    teal: 'from-teal-500 to-teal-600',
  };

  const trendColors = {
    positive: 'text-green-600',
    negative: 'text-red-600',
    neutral: 'text-gray-600',
  };

  return (
    <div className={`bg-gradient-to-br ${colors[color]} rounded-2xl shadow-xl p-6 text-white transform hover:scale-105 transition-all duration-300`}>
      <div className="flex items-center justify-between mb-4">
        {Icon && (
          <div className="p-3 bg-white bg-opacity-20 rounded-lg">
            <Icon className="w-8 h-8" />
          </div>
        )}
        {trend !== undefined && (
          <div className={`flex items-center ${trend >= 0 ? trendColors.positive : trendColors.negative}`}>
            {trend >= 0 ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
            <span className="text-sm font-bold ml-1">{Math.abs(trend)}%</span>
          </div>
        )}
      </div>
      <p className="text-white text-opacity-90 text-sm font-medium mb-1">{title}</p>
      <p className="text-3xl font-bold mb-2">{value}</p>
      {subtitle && <p className="text-white text-opacity-80 text-xs">{subtitle}</p>}
    </div>
  );
};

export default KPICard;