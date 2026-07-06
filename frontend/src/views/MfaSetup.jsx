import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

function MfaSetup() {
  const navigate = useNavigate();

  // Estados para almacenar el desafío criptográfico del backend
  const [mfaData, setMfaData] = useState({
    secret: '',
    qrCodeUrl: '',
  });

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  /**
   * Inicializar el desafío MFA llamando al endpoint seguro del servidor
   */
  const initMfaChallenge = async () => {
    try {
      setError('');
      const response = await api.post('/auth/mfa/enable');
      if (response.data.success) {
        setMfaData({
          secret: response.data.secret,
          qrCodeUrl: response.data.qr_code_url,
        });
      }
    } catch (err) {
      setError('No se pudo inicializar el generador de llaves de dos pasos.');
    }
  };

  useEffect(() => {
    initMfaChallenge();
  }, []);

  /**
   * Procesar confirmación del código de 6 dígitos para activar el flag (RF-03)
   */
  const handleConfirmMfa = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await api.post('/auth/mfa/confirm', { code });

      if (response.data.success) {
        setSuccess(true);
        
        // Actualizar el estado del usuario en el almacenamiento local de la sesión (RS-10)
        const userString = sessionStorage.getItem('secure_wallet_user');
        if (userString) {
          const user = JSON.parse(userString);
          user.two_factor_enabled = true;
          sessionStorage.setItem('secure_wallet_user', JSON.stringify(user));
        }

        alert('Protección de Dos Factores (2FA) activada con éxito.');
        setTimeout(() => navigate('/dashboard'), 2000);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'El código ingresado es incorrecto. Sincronización fallida.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container" style={{ maxWidth: '500px' }}>
      <h2 style={{ color: 'var(--wallet-primary)' }}>Configurar Autenticación de Dos Factores (2FA)</h2>
      
      {error && <div className="error-alert">{error}</div>}
      {success && (
        <div className="error-alert" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', borderLeftColor: '#10b981', color: '#10b981' }}>
          ¡Felicidades! Segundo factor vinculado de forma exitosa. Redirigiendo a consola...
        </div>
      )}

      {!success && mfaData.secret && (
        <div style={{ marginTop: '20px' }}>
          <p style={{ fontSize: '14px', marginBottom: '20px' }}>
            Escanea el siguiente código QR con la aplicación <strong>Google Authenticator</strong> o ingresa la clave secreta manualmente para sincronizar tu cuenta[cite: 5, 9].
          </p>

          {/* RENDERIZADO DEL QR USANDO LA URI ESTÁNDAR DE LA API (RF-03) */}
          <div style={{ display: 'flex', justifyContent: 'center', margin: '25px 0', background: '#fff', padding: '15px', borderRadius: '8px', border: '1px solid var(--border)' }}>
            <img 
              src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(mfaData.qrCodeUrl)}`} 
              alt="MFA QR Code" 
              style={{ width: '200px', height: '200px' }}
            />
          </div>

          <div style={{ marginBottom: '25px' }}>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 'bold', marginBottom: '4px' }}>Llave de Vinculación Manual (RS-03):</label>
            <code style={{ display: 'block', fontSize: '14px', letterSpacing: '2px', textAlign: 'center', padding: '10px' }}>
              {mfaData.secret}
            </code>
          </div>

          <hr style={{ border: '0', borderTop: '1px solid var(--border)', margin: '20px 0' }} />

          {/* CONSOLA DE CONFIRMACIÓN */}
          <form onSubmit={handleConfirmMfa}>
            <div className="form-group">
              <label htmlFor="code">Digite el Código de 6 dígitos de la App</label>
              <input
                type="text"
                id="code"
                className="form-control"
                maxLength="6"
                style={{ textAlign: 'center', fontSize: '18px', fontWeight: 'bold', letterSpacing: '4px' }}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="000000"
                required
              />
            </div>
            
            <div style={{ display: 'flex', gap: '15px' }}>
              <button type="button" className="btn-primary" style={{ backgroundColor: '#6b7280' }} onClick={() => navigate('/dashboard')}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Confirmando Llave...' : 'Activar Protección'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default MfaSetup;