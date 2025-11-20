import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  Alert,
  CircularProgress,
  Chip,
  LinearProgress,
  Divider
} from '@mui/material';
import {
  IconBrain,
  IconPlayerPlay,
  IconAlertTriangle,
  IconShieldCheck,
  IconClock,
  IconPercentage
} from '@tabler/icons-react';
import { elsDashboardAPI } from '../services/api';
import DashboardAnalytics from './DashboardAnalytics';

export default function ElsAutoDetectionDashboard({ apiBaseUrl = '', projectId = 'ELS', refreshInterval = 30000 }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [triggerSuccess, setTriggerSuccess] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await elsDashboardAPI.getMetrics(projectId);
      setDashboardData(data);
      setLastUpdate(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleManualTrigger = async () => {
    try {
      setTriggerLoading(true);
      setTriggerSuccess(false);
      await elsDashboardAPI.triggerOrchestrator(projectId);
      setTriggerSuccess(true);
      setTimeout(() => setTriggerSuccess(false), 3000);
      await fetchDashboardData();
    } catch (err) {
      setError('Manual Trigger fehlgeschlagen');
    } finally {
      setTriggerLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval]);

  const likelihood = dashboardData?.prediction?.likelihood ? Math.round(dashboardData.prediction.likelihood * 100) : 0;

  return (
    <Box>
      {/* Header Card */}
      <Card
        sx={{
          background: 'linear-gradient(135deg, #5D87FF 0%, #4570EA 100%)',
          color: 'white',
          mb: 3
        }}
      >
        <CardContent sx={{ py: 4 }}>
          <Grid container spacing={3} alignItems="center">
            <Grid item xs={12} md={8}>
              <Box display="flex" alignItems="center" gap={2}>
                <IconBrain size={48} stroke={1.5} />
                <Box>
                  <Typography variant="h3" fontWeight={700}>
                    ELS Auto-Detection Dashboard
                  </Typography>
                  <Typography variant="subtitle1" sx={{ opacity: 0.9, mt: 1 }}>
                    Machine Learning Error Prevention System
                  </Typography>
                </Box>
              </Box>
            </Grid>
            <Grid item xs={12} md={4}>
              <Box textAlign={{ xs: 'left', md: 'right' }}>
                <Typography variant="h2" fontWeight={700}>
                  {likelihood}%
                </Typography>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>
                  Aktuelle Wahrscheinlichkeit
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {loading && !dashboardData ? (
        <Box display="flex" justifyContent="center" alignItems="center" py={12}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          {/* Metrics Cards */}
          <Grid container spacing={3} mb={3}>
            <Grid item xs={12} sm={6} lg={3}>
              <Card sx={{ borderLeft: '4px solid', borderColor: 'primary.main' }}>
                <CardContent>
                  <Typography color="text.secondary" variant="subtitle2" mb={1}>
                    Errors gescannt
                  </Typography>
                  <Typography variant="h3" fontWeight={700} color="primary.main">
                    {dashboardData?.metrics?.errorsScanned || 0}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <Card sx={{ borderLeft: '4px solid', borderColor: 'success.main' }}>
                <CardContent>
                  <Typography color="text.secondary" variant="subtitle2" mb={1}>
                    Errors verhindert
                  </Typography>
                  <Typography variant="h3" fontWeight={700} color="success.main">
                    {dashboardData?.metrics?.errorsPrevented || 0}
                  </Typography>
                  <Typography variant="caption" color="success.main">
                    {dashboardData?.metrics?.preventionRate ? `${Math.round(dashboardData.metrics.preventionRate * 100)}%` : '0%'}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <Card sx={{ borderLeft: '4px solid', borderColor: 'secondary.main' }}>
                <CardContent>
                  <Typography color="text.secondary" variant="subtitle2" mb={1}>
                    Zeit gespart
                  </Typography>
                  <Typography variant="h3" fontWeight={700} color="secondary.main">
                    {dashboardData?.metrics?.timeSaved || 0}h
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} sm={6} lg={3}>
              <Card sx={{ borderLeft: '4px solid', borderColor: 'warning.main' }}>
                <CardContent>
                  <Typography color="text.secondary" variant="subtitle2" mb={1}>
                    Ø Confidence
                  </Typography>
                  <Typography variant="h3" fontWeight={700} color="warning.main">
                    {dashboardData?.metrics?.avgConfidence ? `${Math.round(dashboardData.metrics.avgConfidence * 100)}%` : 'N/A'}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* Control Panel */}
          <Card sx={{ mb: 3, borderTop: '3px solid', borderColor: 'primary.main' }}>
            <CardContent>
              <Typography variant="h5" fontWeight={600} mb={3}>
                ⚙️ Kontrolle
              </Typography>
              <Box display="flex" flexWrap="wrap" gap={2} alignItems="center">
                <Button
                  variant="contained"
                  color="primary"
                  size="large"
                  startIcon={triggerLoading ? <CircularProgress size={20} color="inherit" /> : <IconPlayerPlay size={20} />}
                  onClick={handleManualTrigger}
                  disabled={triggerLoading}
                >
                  {triggerLoading ? 'Läuft...' : 'Manual Trigger'}
                </Button>
                {triggerSuccess && (
                  <Alert severity="success" sx={{ flex: 1 }}>
                    🎉 Erfolgreich ausgelöst!
                  </Alert>
                )}
                {error && (
                  <Alert severity="error" sx={{ flex: 1 }}>
                    ❌ {error}
                  </Alert>
                )}
              </Box>
              <Typography variant="caption" color="text.secondary" display="block" mt={2}>
                💡 Manueller Trigger: Startet Orchestrator sofort!
              </Typography>
            </CardContent>
          </Card>

          {/* Predictions */}
          {dashboardData?.prediction?.predictions && (
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h5" fontWeight={600} mb={3}>
                  🧠 Vorhersagen
                </Typography>
                <Box display="flex" flexDirection="column" gap={2}>
                  {dashboardData.prediction.predictions.map((pred, idx) => (
                    <Card
                      key={idx}
                      variant="outlined"
                      sx={{
                        borderLeft: '4px solid',
                        borderColor: pred.severity === 'KRITISCH' ? 'error.main' : pred.severity === 'HOCH' ? 'warning.main' : 'info.main',
                        bgcolor: pred.severity === 'KRITISCH' ? 'error.light' : pred.severity === 'HOCH' ? 'warning.light' : 'info.light',
                      }}
                    >
                      <CardContent>
                        <Grid container spacing={2} alignItems="center">
                          <Grid item xs={12} md={9}>
                            <Typography variant="h6" fontWeight={600} mb={1}>
                              {pred.emoji} {pred.title}
                            </Typography>
                            {pred.details && (
                              <Typography variant="body2" color="text.secondary" mb={1}>
                                {pred.details}
                              </Typography>
                            )}
                            {pred.solution && (
                              <Typography variant="body2" color="success.dark">
                                💡 {pred.solution}
                              </Typography>
                            )}
                          </Grid>
                          <Grid item xs={12} md={3}>
                            <Box textAlign={{ xs: 'left', md: 'right' }}>
                              <Typography variant="h3" fontWeight={700}>
                                {pred.probability ? Math.round(pred.probability * 100) : 0}%
                              </Typography>
                            </Box>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Analytics Charts */}
          <Box mb={3}>
            <Typography variant="h5" fontWeight={600} mb={3}>
              📊 Analytics
            </Typography>
            <DashboardAnalytics dashboardData={dashboardData} showLearningChart={false} />
          </Box>

          {/* Learned Errors */}
          {dashboardData?.learnedErrors && dashboardData.learnedErrors.length > 0 && (
            <Card sx={{ mb: 3, borderTop: '3px solid', borderColor: 'success.main' }}>
              <CardContent>
                <Typography variant="h5" fontWeight={600} mb={1}>
                  ✅ Gelernte Fehler (ELS Memory)
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={3}>
                  Diese Fehler wurden vom System erkannt und können nun vorhergesagt werden
                </Typography>
                <Box display="flex" flexDirection="column" gap={2}>
                  {dashboardData.learnedErrors.map((error, idx) => (
                    <Card
                      key={idx}
                      variant="outlined"
                      sx={{
                        borderLeft: '4px solid',
                        borderColor: 'success.main',
                        bgcolor: 'success.light',
                      }}
                    >
                      <CardContent>
                        <Grid container spacing={2}>
                          <Grid item xs={12} md={9}>
                            <Typography variant="h6" fontWeight={600} mb={1}>
                              {error.error_message || error.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                              📁 {error.file_path || error.file}
                              {error.line_number ? ` :${error.line_number}` : ''}
                            </Typography>
                            {error.category && (
                              <Chip
                                label={error.category}
                                size="small"
                                color="info"
                                sx={{ mb: 1 }}
                              />
                            )}
                            {error.solution && (
                              <Typography variant="body2" color="success.dark" mb={1}>
                                💡 Lösung: {error.solution}
                              </Typography>
                            )}
                            {error.prevention_rule && (
                              <Typography variant="body2" color="secondary.dark">
                                🛡️ Prävention: {error.prevention_rule}
                              </Typography>
                            )}
                          </Grid>
                          <Grid item xs={12} md={3}>
                            <Box textAlign={{ xs: 'left', md: 'right' }}>
                              <Typography variant="h6" fontWeight={600}>
                                {error.occurrence_count || error.count || 1}x
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                gesehen
                              </Typography>
                              {error.severity && (
                                <Chip
                                  label={error.severity}
                                  size="small"
                                  color={
                                    error.severity === 'HIGH' || error.severity === 'CRITICAL'
                                      ? 'error'
                                      : error.severity === 'MEDIUM'
                                      ? 'warning'
                                      : 'info'
                                  }
                                  sx={{ mt: 1 }}
                                />
                              )}
                            </Box>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Top Errors */}
          {dashboardData?.topErrors && (
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h5" fontWeight={600} mb={3}>
                  🏆 Top Errors Diese Woche
                </Typography>
                <Box display="flex" flexDirection="column" gap={2}>
                  {dashboardData.topErrors.slice(0, 5).map((error, idx) => (
                    <Card key={idx} variant="outlined">
                      <CardContent>
                        <Grid container spacing={2} alignItems="center">
                          <Grid item xs={12} md={8}>
                            <Typography variant="subtitle1" fontWeight={600}>
                              {error.name}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {error.category}
                            </Typography>
                          </Grid>
                          <Grid item xs={12} md={4}>
                            <Box textAlign={{ xs: 'left', md: 'right' }}>
                              <Typography variant="h4" fontWeight={700}>
                                {error.count}
                              </Typography>
                              <Typography variant="caption" color="success.main">
                                verhindert
                              </Typography>
                            </Box>
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                </Box>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Footer */}
      <Box textAlign="center" py={3} borderTop={1} borderColor="divider">
        <Typography variant="caption" color="text.secondary">
          ⚡ Letzte Update: {lastUpdate?.toLocaleTimeString('de-DE') || 'Never'}
        </Typography>
      </Box>
    </Box>
  );
}
