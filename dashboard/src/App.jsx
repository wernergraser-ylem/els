import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { baselightTheme } from './theme/DefaultColors';
import LoginPage from './components/LoginPage';
import ProtectedRoute from './components/ProtectedRoute';
import FullLayout from './layouts/full/FullLayout.jsx';
import ElsAutoDetectionDashboard from './components/ElsAutoDetectionDashboard';
import ClaudeLearningDashboard from './components/ClaudeLearningDashboard';
import UserManagement from './components/UserManagement';

export default function App() {
  return (
    <ThemeProvider theme={baselightTheme}>
      <CssBaseline />
      <Router basename="/els/dashboard">
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route path="/" element={
            <ProtectedRoute>
              <FullLayout />
            </ProtectedRoute>
          }>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<ElsAutoDetectionDashboard apiBaseUrl="" projectId="ELS" refreshInterval={30000} />} />
            <Route path="learning" element={<ClaudeLearningDashboard />} />
            <Route path="users" element={<UserManagement />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}
