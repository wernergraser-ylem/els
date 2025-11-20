import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  Container,
  Divider
} from '@mui/material';
import { IconBrain, IconLogin } from '@tabler/icons-react';
import authService from '../services/auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authService.login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        p: 2
      }}
    >
      <Container maxWidth="sm">
        <Card sx={{ boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
          <CardContent sx={{ p: 4 }}>
            {/* Header */}
            <Box textAlign="center" mb={4}>
              <Box display="flex" justifyContent="center" mb={2}>
                <IconBrain size={64} stroke={1.5} color="#667eea" />
              </Box>
              <Typography variant="h3" fontWeight={700} color="primary.main" mb={1}>
                ELS Dashboard
              </Typography>
              <Typography variant="body1" color="text.secondary">
                Error Learning System
              </Typography>
            </Box>

            {/* Login Form */}
            <Box component="form" onSubmit={handleLogin}>
              {error && (
                <Alert severity="error" sx={{ mb: 3 }}>
                  {error}
                </Alert>
              )}

              <TextField
                fullWidth
                type="email"
                label="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@getvia.at"
                disabled={loading}
                required
                sx={{ mb: 3 }}
              />

              <TextField
                fullWidth
                type="password"
                label="Passwort"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                disabled={loading}
                required
                sx={{ mb: 3 }}
              />

              <Button
                type="submit"
                fullWidth
                variant="contained"
                size="large"
                disabled={loading}
                startIcon={<IconLogin size={20} />}
                sx={{ mb: 3, py: 1.5 }}
              >
                {loading ? '🔄 Wird eingeloggt...' : 'Login'}
              </Button>
            </Box>

            <Divider sx={{ my: 3 }} />

            {/* Demo Credentials */}
            <Card variant="outlined" sx={{ bgcolor: 'info.light', borderColor: 'info.main' }}>
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600} mb={1}>
                  Demo Login:
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={0.5}>
                  Email: <code style={{ backgroundColor: '#f5f5f5', padding: '2px 8px', borderRadius: 4 }}>
                    admin@getvia.at
                  </code>
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Password: <code style={{ backgroundColor: '#f5f5f5', padding: '2px 8px', borderRadius: 4 }}>
                    adminpass
                  </code>
                </Typography>
              </CardContent>
            </Card>
          </CardContent>
        </Card>

        {/* Footer */}
        <Box textAlign="center" mt={3}>
          <Typography variant="caption" sx={{ color: 'white', opacity: 0.8 }}>
            © 2025 Error Learning System - Powered by Claude AI
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
