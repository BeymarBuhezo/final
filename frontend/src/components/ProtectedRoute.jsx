import React from 'react';
import { Navigate } from 'react-router-dom';

function ProtectedRoute({ children, allowedRole = null }) {
  const token = sessionStorage.getItem('secure_wallet_token');
  const userString = sessionStorage.getItem('secure_wallet_user');

  // Guard 1: Si no hay token de sesión en la memoria, rebota al login (RS-10)
  if (!token || !userString) {
    return <Navigate to="/login" replace />;
  }

  const user = JSON.parse(userString);

  // Guard 2: Si la ruta requiere un rol administrativo (ADMIN) y el usuario es USER, rebota con 403 visual (RS-02)
  if (allowedRole && user.role !== allowedRole) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <h2 style={{ color: '#dc2626' }}>403 - Acceso No Autorizado</h2>
        <p>Tu cuenta de usuario no dispone de los privilegios administrativos requeridos para ver este panel.</p>
        <button className="btn-primary" style={{ maxWidth: '200px' }} onClick={() => window.location.href = '/dashboard'}>
          Volver al Dashboard
        </button>
      </div>
    );
  }

  // Si pasa las barreras de validación, renderiza el componente hijo de forma segura
  return children;
}

export default ProtectedRoute;