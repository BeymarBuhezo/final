import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Register from './views/Register';
import Login from './views/Login';
import Dashboard from './views/Dashboard';
import MfaSetup from './views/MfaSetup';
import Transfers from './views/Transfers';
import AdminAudit from './views/AdminAudit';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Rutas Públicas de Identificación */}
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Rutas Privadas Blindadas por Tokens de Acceso (Sanctum) */}
        <Route 
          path="/dashboard" 
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/security/mfa" 
          element={
            <ProtectedRoute>
              <MfaSetup />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/transfers" 
          element={
            <ProtectedRoute>
              <Transfers />
            </ProtectedRoute>
          } 
        />

        {/* Ruta de Alta Seguridad Exclusiva para el Rol ADMIN (RF-09, RS-02) */}
        <Route 
          path="/admin/audit" 
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <AdminAudit />
            </ProtectedRoute>
          } 
        />

        {/* Redirección predeterminada segura */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;