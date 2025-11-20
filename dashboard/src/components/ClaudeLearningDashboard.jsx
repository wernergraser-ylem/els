import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Paper,
  CircularProgress,
  Alert
} from '@mui/material';
import {
  IconBrain,
  IconBolt,
  IconSchool,
  IconRobot
} from '@tabler/icons-react';
import { elsDashboardAPI } from '../services/api';
import DashboardAnalytics from './DashboardAnalytics';

export default function ClaudeLearningDashboard() {
  const [learnings, setLearnings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quickLearnOpen, setQuickLearnOpen] = useState(false);
  const [quickLearnInput, setQuickLearnInput] = useState('');
  const [deepLearnOpen, setDeepLearnOpen] = useState(false);
  const [deepLearnStep, setDeepLearnStep] = useState(1);
  const [deepLearnContext, setDeepLearnContext] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://getvia.at/api';
      const [learningsRes, statsRes] = await Promise.all([
        fetch(`${apiBase}/learning/learn/all`).then(r => r.json()),
        fetch(`${apiBase}/learning/learn/stats`).then(r => r.json())
      ]);

      setLearnings(learningsRes.learnings || []);
      setStats(statsRes.stats || {});
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setError('Failed to load learning data');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLearn = async () => {
    if (!quickLearnInput.trim()) return;

    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://getvia.at/api';
      const response = await fetch(`${apiBase}/learning/learn/quick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          statement: quickLearnInput,
          context: { project: 'VIA' }
        })
      });

      const result = await response.json();

      if (result.success) {
        setSuccess(`✅ ${result.message} - Learning ID: ${result.learning_id}`);
        setQuickLearnOpen(false);
        setQuickLearnInput('');
        fetchData();
        setTimeout(() => setSuccess(null), 3000);
      }
    } catch (error) {
      setError('❌ Quick Learn failed: ' + error.message);
    }
  };

  const startDeepLearn = async () => {
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://getvia.at/api';
      const response = await fetch(`${apiBase}/learning/learn/deep/start`, {
        method: 'POST'
      });
      const result = await response.json();

      if (result.success) {
        setCurrentQuestion(result);
        setDeepLearnStep(1);
        setDeepLearnContext({});
        setDeepLearnOpen(true);
      }
    } catch (error) {
      setError('Failed to start Deep Learn: ' + error.message);
    }
  };

  const answerDeepLearn = async (answer) => {
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://getvia.at/api';
      const response = await fetch(`${apiBase}/learning/learn/deep/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: currentQuestion.session_id,
          step: currentQuestion.step,
          answer
        })
      });

      const result = await response.json();

      if (result.complete) {
        setSuccess(`✅ Deep Learning Complete! Learning ID: ${result.learning_id}`);
        setDeepLearnOpen(false);
        fetchData();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setCurrentQuestion(result);
      }
    } catch (error) {
      setError('Failed to answer: ' + error.message);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity?.toUpperCase()) {
      case 'CRITICAL': return 'error';
      case 'HIGH': return 'error';
      case 'MEDIUM': return 'warning';
      case 'LOW': return 'info';
      default: return 'default';
    }
  };

  const getMethodColor = (method) => {
    switch (method) {
      case 'quick_learn': return 'success';
      case 'deep_learn': return 'primary';
      case 'auto_learn': return 'secondary';
      default: return 'default';
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header Card */}
      <Card
        sx={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          mb: 3
        }}
      >
        <CardContent sx={{ py: 4 }}>
          <Box display="flex" alignItems="center" gap={2} mb={3}>
            <IconBrain size={48} stroke={1.5} />
            <Box>
              <Typography variant="h3" fontWeight={700}>
                Claude Learning System
              </Typography>
              <Typography variant="subtitle1" sx={{ opacity: 0.9, mt: 1 }}>
                Track, analyze, and improve Claude's behavior through intelligent learning patterns
              </Typography>
            </Box>
          </Box>

          <Box display="flex" flexWrap="wrap" gap={2}>
            <Button
              variant="contained"
              size="large"
              sx={{ bgcolor: 'success.main', '&:hover': { bgcolor: 'success.dark' } }}
              startIcon={<IconBolt />}
              onClick={() => setQuickLearnOpen(true)}
            >
              Quick Learn (30s)
            </Button>
            <Button
              variant="contained"
              size="large"
              sx={{ bgcolor: 'info.main', '&:hover': { bgcolor: 'info.dark' } }}
              startIcon={<IconSchool />}
              onClick={startDeepLearn}
            >
              Deep Learn (3 Questions)
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* Alerts */}
      {error && (
        <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ borderLeft: '4px solid', borderColor: 'primary.main' }}>
            <CardContent>
              <Typography color="text.secondary" variant="subtitle2" mb={1}>
                Total Learnings
              </Typography>
              <Typography variant="h3" fontWeight={700} color="primary.main">
                {stats?.total || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ borderLeft: '4px solid', borderColor: 'success.main' }}>
            <CardContent>
              <Typography color="text.secondary" variant="subtitle2" mb={1}>
                Quick Learns
              </Typography>
              <Typography variant="h3" fontWeight={700} color="success.main">
                {stats?.today?.quick_learns || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ borderLeft: '4px solid', borderColor: 'secondary.main' }}>
            <CardContent>
              <Typography color="text.secondary" variant="subtitle2" mb={1}>
                Deep Learns
              </Typography>
              <Typography variant="h3" fontWeight={700} color="secondary.main">
                {stats?.today?.deep_learns || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <Card sx={{ borderLeft: '4px solid', borderColor: 'warning.main' }}>
            <CardContent>
              <Typography color="text.secondary" variant="subtitle2" mb={1}>
                Auto Learns
              </Typography>
              <Typography variant="h3" fontWeight={700} color="warning.main">
                {stats?.today?.auto_learns || 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Distribution Cards */}
      {stats?.by_method && stats.by_method.length > 0 && (
        <Grid container spacing={3} mb={3}>
          {stats.by_method.map((method, idx) => (
            <Grid item xs={12} md={4} key={idx}>
              <Card>
                <CardContent>
                  <Typography color="text.secondary" variant="subtitle2" mb={2}>
                    {method.learning_method?.replace('_', ' ')}
                  </Typography>
                  <Typography variant="h3" fontWeight={700} mb={2}>
                    {method.count}
                  </Typography>
                  <Box sx={{ width: '100%', bgcolor: 'grey.200', borderRadius: 1, height: 8 }}>
                    <Box
                      sx={{
                        width: `${(method.count / stats.total) * 100}%`,
                        bgcolor: getMethodColor(method.learning_method) + '.main',
                        height: '100%',
                        borderRadius: 1,
                      }}
                    />
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Analytics Charts */}
      <Box mb={3}>
        <Typography variant="h5" fontWeight={600} mb={3}>
          📊 Learning Analytics
        </Typography>
        <DashboardAnalytics dashboardData={{ learningStats: stats }} showLearningChart={true} />
      </Box>

      {/* Learnings Table */}
      <Card>
        <CardContent>
          <Typography variant="h5" fontWeight={600} mb={3}>
            📚 All Learnings
          </Typography>

          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: 'grey.100' }}>
                  <TableCell><strong>ID</strong></TableCell>
                  <TableCell><strong>Type</strong></TableCell>
                  <TableCell><strong>Severity</strong></TableCell>
                  <TableCell><strong>Pain Description</strong></TableCell>
                  <TableCell><strong>Method</strong></TableCell>
                  <TableCell><strong>Confidence</strong></TableCell>
                  <TableCell align="center"><strong>Count</strong></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {learnings.map((learning) => (
                  <TableRow key={learning.id} hover>
                    <TableCell>
                      <Typography variant="caption" fontFamily="monospace">
                        {learning.id?.substring(0, 8)}...
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={learning.learning_type || 'behavior'}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={learning.severity}
                        size="small"
                        color={getSeverityColor(learning.severity)}
                      />
                    </TableCell>
                    <TableCell sx={{ maxWidth: 400 }}>
                      <Typography variant="body2" noWrap>
                        {learning.pain_description}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={learning.learning_method?.replace('_', ' ')}
                        size="small"
                        color={getMethodColor(learning.learning_method)}
                      />
                    </TableCell>
                    <TableCell>
                      {Math.round((learning.confidence_score || 0) * 100)}%
                    </TableCell>
                    <TableCell align="center">
                      <Typography variant="body2" fontWeight={600}>
                        {learning.learned_count || 1}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {learnings.length === 0 && (
            <Box py={8} textAlign="center">
              <Typography color="text.secondary">
                No learnings yet. Create your first learning above!
              </Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Quick Learn Dialog */}
      <Dialog open={quickLearnOpen} onClose={() => setQuickLearnOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={2}>
            <IconBolt size={32} />
            <Typography variant="h5" fontWeight={600}>
              Quick Learn (30 seconds)
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Format: <code style={{ backgroundColor: '#f5f5f5', padding: '2px 8px', borderRadius: 4 }}>
              LEARN: [your statement]
            </code>
          </Typography>

          <TextField
            fullWidth
            multiline
            rows={4}
            placeholder="Example: LEARN: Never ask users for passwords directly"
            value={quickLearnInput}
            onChange={(e) => setQuickLearnInput(e.target.value)}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuickLearnOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleQuickLearn} variant="contained" color="success">
            Learn Now
          </Button>
        </DialogActions>
      </Dialog>

      {/* Deep Learn Dialog */}
      <Dialog open={deepLearnOpen} onClose={() => setDeepLearnOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box display="flex" alignItems="center" gap={2}>
            <IconSchool size={32} />
            <Typography variant="h5" fontWeight={600}>
              Deep Learn - Step {currentQuestion?.step || 1}/3
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent>
          {currentQuestion && (
            <>
              <Typography variant="h6" mb={2}>
                {currentQuestion.question}
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={1}>
                <strong>Example:</strong> {currentQuestion.example}
              </Typography>
              <Typography variant="caption" color="text.secondary" mb={2} display="block">
                {currentQuestion.help}
              </Typography>

              <TextField
                fullWidth
                multiline
                rows={4}
                placeholder={currentQuestion.placeholder}
                id="deep-learn-answer"
                sx={{ mt: 2 }}
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setDeepLearnOpen(false);
            setDeepLearnStep(1);
          }}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const answer = document.getElementById('deep-learn-answer').value;
              if (answer.trim()) {
                answerDeepLearn(answer);
                document.getElementById('deep-learn-answer').value = '';
              }
            }}
            variant="contained"
            color="primary"
          >
            {currentQuestion?.step < 3 ? 'Next →' : 'Complete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
