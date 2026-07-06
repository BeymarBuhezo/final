import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

function Login() {
  const navigate = useNavigate();

  // Credenciales ordinarias (RF-02)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Estados para el flujo condicional de Doble Factor (RF-03)
  const [requiresMfa, setRequiresMfa] = useState(false);
  const [mfaTicket, setMfaTicket] = useState('');
  const [totpCode, setMfaCode] = useState('');

  // Gestión de alertas de seguridad del servidor
  const [generalError, setGeneralError] = useState('');
  const [loading, setLoading] = useState(false);

  /**
   * Paso 1: Enviar credenciales principales al endpoint de la API
   */
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setGeneralError('');

    try {
      const response = await api.post('/auth/login', { email, password });

      // Verificar si el requerimiento RF-03 intercepta la sesión exigiendo TOTP
      if (response.data.requires_mfa) {
        setRequiresMfa(true);
        setMfaTicket(response.data.mfa_ticket);
      } else if (response.data.success) {
        // Autenticación directa sin doble factor
        sessionStorage.setItem('secure_wallet_token', response.data.data.access_token);
        sessionStorage.setItem('secure_wallet_user', JSON.stringify(response.data.data.user));
        
        alert('Sesión iniciada correctamente.');
        navigate('/dashboard'); // Redirección a la interfaz protegida
      }
    } catch (err) {
      if (err.response) {
        // Capturar estados de Fuerza Bruta 429 (Rate Limit) de Laravel (RS-08)
        if (err.response.status === 429) {
          setGeneralError('🛑 Demasiados intentos fallidos. Su acceso ha sido bloqueado temporalmente por seguridad. Intente más tarde.');
        } else {
          // Capturar otros estados o errores personalizados de autenticación
          setGeneralError(err.response.data.message || 'Error de autenticación.');
        }
      } else {
        setGeneralError('No se pudo establecer conexión con el servidor financiero.');
      }
    } finally {
      setLoading(false);
    }
  };

  /**
   * Paso 2: Desafío Atómico de Verificación TOTP si el flag está activo (RF-03)
   */
  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setGeneralError('');

    try {
      const response = await api.post('/auth/mfa/verify', {
        mfa_ticket: mfaTicket,
        code: totpCode
      });

      if (response.data.success) {
        // Almacenamiento definitivo de credenciales en el cliente (RS-10)
        sessionStorage.setItem('secure_wallet_token', response.data.data.access_token);
        sessionStorage.setItem('secure_wallet_user', JSON.stringify(response.data.data.user));

        alert('Verificación de segundo factor aprobada.');
        navigate('/dashboard');
      }
    } catch (err) {
      setGeneralError(err.response?.data?.message || 'Código TOTP incorrecto o expirado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {!requiresMfa ? (
        /* FORMULARIO ORDINARIO DE INICIO DE SESIÓN (RF-02) */
        <>
          <h2>Iniciar Sesión</h2>
          <p style={{ marginBottom: '20px', fontSize: '14px' }}>
            Ingrese su cuenta para ingresar a la billetera electrónica.
          </p>

          {generalError && <div className="error-alert">{generalError}</div>}

          <form onSubmit={handleLoginSubmit}>
            <div className="form-group">
              <label htmlFor="email">Correo Electrónico</label>
              <input
                type="email"
                id="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ejemplo@securewallet.com"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Contraseña</label>
              <input
                type="password"
                id="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingrese su contraseña"
                required
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading} style={{ marginBottom: '15px' }}>
              {loading ? 'Validando Credenciales...' : 'Ingresar'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '15px', fontSize: '14px' }}>
            <span style={{ color: 'var(--text)' }}>¿No tienes una cuenta? </span>
            <Link to="/register" style={{ color: 'var(--accent)', fontWeight: '600', textDecoration: 'none' }}>
              Regístrate aquí
            </Link>
          </div>
        </>
      ) : (
        /* CHALLENGE INTERMEDIO DE DOBLE FACTOR MULTIFACTOR (RF-03) */
        <>
          <h2 style={{ color: '#025043' }}>Seguridad de Dos Pasos</h2>
          <p style={{ marginBottom: '20px', fontSize: '14px' }}>
            Su cuenta posee la protección MFA activada. Abra la aplicación Google Authenticator en su dispositivo y digite el código de 6 dígitos actual.
          </p>

          {generalError && <div className="error-alert">{generalError}</div>}

          <form onSubmit={handleMfaSubmit}>
            <div className="form-group">
              <label htmlFor="totpCode">Código OTP de Seguridad</label>
              <input
                type="text"
                id="totpCode"
                className="form-control"
                maxLength="6"
                style={{ textAlign: 'center', letterSpacing: '4px', fontSize: '18px', fontWeight: 'bold' }}
                value={totpCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="000000"
                required
                autoFocus
              />
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Verificando Código...' : 'Verificar Identidad'}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

export default Login;