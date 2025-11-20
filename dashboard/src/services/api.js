import axios from 'axios';
import authService from './auth';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api',
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = authService.getToken();
  if (token) config.headers['x-api-key'] = token;
  return config;
});

export const elsDashboardAPI = {
  getMetrics: async (project = 'ELS') => {
    try {
      const response = await api.get('/learning/dashboard/metrics', { params: { project } });
      return response.data;
    } catch (error) {
      return getMockDashboardData();
    }
  },
  triggerOrchestrator: async (project = 'ELS') => {
    try {
      const response = await api.post('/learning/orchestrate', { project, manual: true });
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};

function getMockDashboardData() {
  return {
    metrics: { errorsScanned: 414, errorsPrevented: 3, timeSaved: 2.3, preventionRate: 0.60, avgConfidence: 0.87 },
    prediction: {
      likelihood: 0.65,
      predictions: [
        { type: 'POSSIBLE_ERROR', severity: 'HOCH', emoji: '📌', title: 'ACHTUNG: Möglicher Fehler erkannt', details: 'Pattern ähnelt bekanntem Fehler', probability: 0.65 },
        { type: 'PREVENTION', severity: 'INFO', emoji: '💡', title: 'Präventions-Tipp', suggestion: 'Laufe npm test vor Commit' }
      ],
      actions: ['1. 🔍 Review letzte Änderungen', '2. 🧪 Teste deine Änderungen', '3. 💾 Commit wenn ready']
    },
    topErrors: [
      { name: "Column 'X' not found", category: 'DATABASE', count: 5 },
      { name: 'Cannot find module', category: 'IMPORT', count: 3 }
    ],
    lastUpdate: new Date().toISOString()
  };
}

export default api;
