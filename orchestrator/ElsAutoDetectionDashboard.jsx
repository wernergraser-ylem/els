// ==================================================
// FILE: ElsAutoDetectionDashboard.jsx
// ==================================================
// ELS Auto-Detection Dashboard
// Integration: Plug into any React app
// ==================================================

import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Icons (using simple emoji for no dependencies)
const Icons = {
  AlertCircle: '⚠️',
  CheckCircle: '✅',
  Clock: '⏱️',
  TrendingUp: '📈',
  Brain: '🧠',
  Zap: '⚡',
  Settings: '⚙️',
  Play: '▶️',
  Loading: '⏳',
  Error: '❌',
  Success: '🎉'
};

const ElsAutoDetectionDashboard = ({
  apiBaseUrl = 'http://localhost:3001',
  projectId = 'ELS',
  refreshInterval = 30000 // 30 seconds
}) => {
  // STATE
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [triggerSuccess, setTriggerSuccess] = useState(false);

  // FETCH DASHBOARD DATA
  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // API Call to get orchestration state + metrics
      const response = await axios.get(
        `${apiBaseUrl}/api/learning/dashboard/metrics`,
        {
          params: { project: projectId },
          headers: { 'x-api-key': process.env.REACT_APP_ELS_API_KEY }
        }
      );

      setDashboardData(response.data);
      setLastUpdate(new Date());
    } catch (err) {
      console.error('Fehler beim Laden Dashboard:', err);
      setError(err.message || 'Fehler beim Laden der Daten');

      // Fallback: Load from .orchestration-state.json
      await loadFallbackData();
    } finally {
      setLoading(false);
    }
  };

  // FALLBACK: Load local data
  const loadFallbackData = async () => {
    try {
      const response = await fetch('/.els/.orchestration-state.json');
      if (response.ok) {
        const data = await response.json();
        setDashboardData(data);
        setLastUpdate(new Date());
      }
    } catch (err) {
      console.warn('Fallback laden fehlgeschlagen');
    }
  };

  // MANUAL TRIGGER
  const handleManualTrigger = async () => {
    try {
      setTriggerLoading(true);
      setTriggerSuccess(false);

      // POST to trigger orchestrator
      const response = await axios.post(
        `${apiBaseUrl}/api/learning/orchestrate`,
        { project: projectId, manual: true },
        {
          headers: { 'x-api-key': process.env.REACT_APP_ELS_API_KEY }
        }
      );

      if (response.status === 200) {
        setTriggerSuccess(true);
        setTimeout(() => setTriggerSuccess(false), 3000);

        // Reload data
        await fetchDashboardData();
      }
    } catch (err) {
      console.error('Manual trigger fehlgeschlagen:', err);
      setError('Manual Trigger fehlgeschlagen');
    } finally {
      setTriggerLoading(false);
    }
  };

  // AUTO REFRESH
  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval]);

  // RENDER: Header
  const renderHeader = () => (
    <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white p-6 rounded-lg mb-6 shadow-lg">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">{Icons.Brain} ELS Auto-Detection Dashboard</h1>
          <p className="text-blue-100 mt-2">Machine Learning Error Prevention System</p>
        </div>
        <div className="text-right">
          <div className="text-4xl font-bold">
            {dashboardData?.prediction?.likelihood
              ? `${Math.round(dashboardData.prediction.likelihood * 100)}%`
              : 'N/A'}
          </div>
          <p className="text-blue-100 text-sm">Aktuelle Wahrscheinlichkeit</p>
        </div>
      </div>
    </div>
  );

  // RENDER: Metrics Panel
  const renderMetricsPanel = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {/* Metric 1: Errors Scanned */}
      <div className="bg-white rounded-lg p-6 shadow-md border-l-4 border-blue-500">
        <div className="text-blue-500 text-2xl mb-2">{Icons.TrendingUp}</div>
        <p className="text-gray-600 text-sm">Errors gescannt heute</p>
        <p className="text-3xl font-bold text-gray-800">
          {dashboardData?.metrics?.errorsScanned || 0}
        </p>
      </div>

      {/* Metric 2: Errors Prevented */}
      <div className="bg-white rounded-lg p-6 shadow-md border-l-4 border-green-500">
        <div className="text-green-500 text-2xl mb-2">{Icons.CheckCircle}</div>
        <p className="text-gray-600 text-sm">Errors verhindert</p>
        <p className="text-3xl font-bold text-gray-800">
          {dashboardData?.metrics?.errorsPrevented || 0}
        </p>
        <p className="text-xs text-green-600 mt-1">
          {dashboardData?.metrics?.preventionRate
            ? `${Math.round(dashboardData.metrics.preventionRate * 100)}% Rate`
            : '0%'}
        </p>
      </div>

      {/* Metric 3: Time Saved */}
      <div className="bg-white rounded-lg p-6 shadow-md border-l-4 border-purple-500">
        <div className="text-purple-500 text-2xl mb-2">{Icons.Clock}</div>
        <p className="text-gray-600 text-sm">Zeit gespart</p>
        <p className="text-3xl font-bold text-gray-800">
          {dashboardData?.metrics?.timeSaved || 0}h
        </p>
      </div>

      {/* Metric 4: Avg Confidence */}
      <div className="bg-white rounded-lg p-6 shadow-md border-l-4 border-orange-500">
        <div className="text-orange-500 text-2xl mb-2">{Icons.Brain}</div>
        <p className="text-gray-600 text-sm">Ø Confidence</p>
        <p className="text-3xl font-bold text-gray-800">
          {dashboardData?.metrics?.avgConfidence
            ? `${Math.round(dashboardData.metrics.avgConfidence * 100)}%`
            : 'N/A'}
        </p>
      </div>
    </div>
  );

  // RENDER: Predictions Panel
  const renderPredictionsPanel = () => {
    const predictions = dashboardData?.prediction?.predictions || [];

    return (
      <div className="bg-white rounded-lg p-6 shadow-md mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">{Icons.Brain} Vorhersagen</h2>

        {predictions.length === 0 ? (
          <p className="text-gray-500">Keine Vorhersagen verfügbar</p>
        ) : (
          <div className="space-y-3">
            {predictions.map((pred, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-lg border-l-4 ${
                  pred.severity === 'KRITISCH' ? 'bg-red-50 border-red-500' :
                  pred.severity === 'HOCH' ? 'bg-yellow-50 border-yellow-500' :
                  'bg-blue-50 border-blue-500'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{pred.emoji}</span>
                      <p className="font-semibold text-gray-800">{pred.title}</p>
                      <span className={`text-xs px-2 py-1 rounded ${
                        pred.severity === 'KRITISCH' ? 'bg-red-200 text-red-800' :
                        pred.severity === 'HOCH' ? 'bg-yellow-200 text-yellow-800' :
                        'bg-blue-200 text-blue-800'
                      }`}>
                        {pred.severity}
                      </span>
                    </div>
                    {pred.details && (
                      <p className="text-sm text-gray-600 ml-6">{pred.details}</p>
                    )}
                    {pred.solution && (
                      <p className="text-sm text-green-700 ml-6 mt-1">
                        💡 Lösung: {pred.solution}
                      </p>
                    )}
                  </div>
                  {pred.probability && (
                    <div className="ml-4 text-right">
                      <p className="text-2xl font-bold text-gray-800">
                        {Math.round(pred.probability * 100)}%
                      </p>
                      <p className="text-xs text-gray-600">Wahrscheinlichkeit</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // RENDER: Recommendations Panel
  const renderRecommendationsPanel = () => {
    const actions = dashboardData?.prediction?.actions || [];

    return (
      <div className="bg-white rounded-lg p-6 shadow-md mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">📋 Empfehlung Action Plan</h2>

        {actions.length === 0 ? (
          <p className="text-gray-500">Keine Aktionen nötig</p>
        ) : (
          <ol className="space-y-2">
            {actions.map((action, idx) => (
              <li
                key={idx}
                className="p-3 bg-gray-50 rounded-lg text-gray-800 flex items-start gap-3"
              >
                <span className="font-bold text-blue-600 flex-shrink-0">{idx + 1}.</span>
                <span>{action}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  };

  // RENDER: Top Errors Panel
  const renderTopErrorsPanel = () => {
    const topErrors = dashboardData?.topErrors || [];

    return (
      <div className="bg-white rounded-lg p-6 shadow-md mb-6">
        <h2 className="text-xl font-bold text-gray-800 mb-4">🏆 Top Errors Diese Woche</h2>

        {topErrors.length === 0 ? (
          <p className="text-gray-500">Keine Fehler erfasst</p>
        ) : (
          <div className="space-y-3">
            {topErrors.slice(0, 5).map((error, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="font-semibold text-gray-800">{error.name}</p>
                  <p className="text-xs text-gray-600">{error.category}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-800">{error.count}</p>
                  <p className="text-xs text-green-600">verhindert</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // RENDER: Control Panel mit Manual Trigger
  const renderControlPanel = () => (
    <div className="bg-white rounded-lg p-6 shadow-md mb-6 border-2 border-blue-300">
      <h2 className="text-xl font-bold text-gray-800 mb-4">{Icons.Settings} Kontrolle</h2>

      <div className="flex items-center gap-4">
        <button
          onClick={handleManualTrigger}
          disabled={triggerLoading}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold text-white transition ${
            triggerLoading
              ? 'bg-gray-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700 active:scale-95'
          }`}
        >
          <span>{triggerLoading ? Icons.Loading : Icons.Play}</span>
          {triggerLoading ? 'Läuft...' : 'Manual Trigger'}
        </button>

        {triggerSuccess && (
          <div className="flex items-center gap-2 text-green-600 font-semibold">
            <span>{Icons.Success}</span>
            <span>Erfolgreich ausgelöst!</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-red-600 font-semibold">
            <span>{Icons.Error}</span>
            <span>{error}</span>
          </div>
        )}
      </div>

      <p className="text-xs text-gray-600 mt-3">
        💡 Manueller Trigger: Startet Orchestrator sofort für Sofort-Analyse!
      </p>
    </div>
  );

  // RENDER: Footer
  const renderFooter = () => (
    <div className="text-center text-gray-600 text-sm py-4 border-t border-gray-200">
      <p>
        {Icons.Zap} Letzte Update: {lastUpdate?.toLocaleTimeString('de-DE') || 'Never'}
      </p>
      <p className="text-xs text-gray-500 mt-1">
        Auto-Refresh: alle {refreshInterval / 1000}s | ELS v1.0
      </p>
    </div>
  );

  // MAIN RENDER
  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {renderHeader()}

        {loading && !dashboardData ? (
          <div className="text-center py-12">
            <p className="text-gray-600">{Icons.Loading} Lade Dashboard...</p>
          </div>
        ) : (
          <>
            {renderMetricsPanel()}
            {renderControlPanel()}
            {renderPredictionsPanel()}
            {renderRecommendationsPanel()}
            {renderTopErrorsPanel()}
          </>
        )}

        {renderFooter()}
      </div>
    </div>
  );
};

export default ElsAutoDetectionDashboard;
