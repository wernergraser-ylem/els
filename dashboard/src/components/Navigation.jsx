import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import authService from '../services/auth';

export default function Navigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = authService.getUser();

  const handleLogout = () => {
    authService.logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname.includes(path);

  return (
    <nav className="bg-gray-800 text-white p-4">
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🧠</span>
          <h1 className="text-xl font-bold">ELS Dashboard</h1>
        </div>
        <div className="flex items-center gap-4">
          <p className="text-sm">👤 {user?.username}</p>
          <button onClick={handleLogout} className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg">Logout</button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-t border-gray-700 pt-3">
        <button
          onClick={() => navigate('/dashboard')}
          className={`px-4 py-2 rounded-lg font-semibold transition ${
            isActive('/dashboard') && !isActive('/learning')
              ? 'bg-blue-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          📊 Error Detection
        </button>
        <button
          onClick={() => navigate('/learning')}
          className={`px-4 py-2 rounded-lg font-semibold transition ${
            isActive('/learning')
              ? 'bg-purple-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
        >
          🎓 Claude Learning
        </button>
      </div>
    </nav>
  );
}
