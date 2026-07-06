import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

function Dashboard() {
  const navigate = useNavigate();
  
  // Estados para datos financieros y del perfil (RF-04)
  const [profile, setProfile] = useState(null);
  const [wallet, setWallet] = useState({ id: '', balance: '0.00' });
  
  // Estado para el modal / input de recarga (RF-05)
  const [topUpAmount, setTopUpAmount] = useState('');
  
  // Mensajes y estados de control de UI
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Cargar datos asíncronamente desde el backend API REST usando los tokens inyectados
  const fetchDashboardData = async () => {
    try {
      setError('');
      const profileRes = await api.get('/me');
      const walletRes = await api.get('/wallet');

      if (profileRes.data.success && walletRes.data.success) {
        setProfile(profileRes.data.data);
        setWallet({
          id: walletRes.data.data.wallet_id,
          balance: walletRes.data.data.balance,
        });
      }
    } catch (err) {
      setError('Error al recuperar los estados financieros del servidor.');
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  /**
   * Procesar Recarga de Saldo Simulada (RF-05)
   */
  const handleTopUpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccessMessage('');

    try {
      const response = await api.post('/wallet/topup', { amount: parseFloat(topUpAmount) });
      
      if (response.data.success) {
        setSuccessMessage(`Recarga exitosa de ${topUpAmount} Bs. Abonada a tu cuenta.`);
        setTopUpAmount('');
        // Refrescar saldos de forma inmediata en la vista
        setWallet((prev) => ({ ...prev, balance: response.data.data.new_balance }));
      }
    } catch (err) {
      setError(err.response?.data?.message || 'La recarga no pudo ser procesada por el validador.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Cierre de Sesión Seguro con destrucción física del token en el servidor (RF-10)
   */
  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      console.error('Invalidador de sesión offline del servidor omitido.');
    } finally {
      // Purgar la memoria del cliente en cualquier escenario por seguridad (RS-10)
      sessionStorage.clear();
      alert('Sesión cerrada de forma segura.');
      navigate('/login');
    }
  };

  if (!profile) {
    return <div style={{ textAlign: 'center', marginTop: '100px' }}>Cargando Entorno Seguro de Transacciones...</div>;
  }

  return (
    <div style={{ maxWidth: '900px', margin: '30px auto', padding: '20px', textAlign: 'left' }}>
      {/* BARRA DE NAVEGACIÓN Y PERFIL */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid var(--border)', paddingBottom: '15px', marginBottom: '30px' }}>
        <div>
          <h2 style={{ margin: 0, color: 'var(--wallet-primary)' }}>SecureWallet Consol</h2>
          <span style={{ fontSize: '14px', color: 'var(--text)' }}>Hola, <strong>{profile.name}</strong> ({profile.email})</span>
        </div>
        <div style={{ display: 'flex', gap: '15px' }}>
          {profile.role === 'ADMIN' && (
            <Link to="/admin/audit" style={{ color: 'var(--accent)', fontWeight: '600', textDecoration: 'none', alignSelf: 'center' }}>
              🛡️ Panel Admin
            </Link>
          )}
          <button className="btn-primary" style={{ backgroundColor: '#dc2626', width: 'auto', padding: '8px 16px' }} onClick={handleLogout}>
            Cerrar Sesión
          </button>
        </div>
      </header>

      {error && <div className="error-alert">{error}</div>}
      {successMessage && <div className="error-alert" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', borderLeftColor: '#10b981', color: '#10b981' }}>{successMessage}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px' }}>
        {/* PANEL DE CONSOLA DE SALDOS (RF-04 / RS-01) */}
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '25px', borderRadius: '8px', boxShadow: 'var(--shadow)' }}>
          <h3 style={{ marginTop: 0, color: 'var(--text-h)' }}>Mi Billetera</h3>
          <p style={{ fontSize: '12px', color: 'var(--text)', marginBottom: '15px' }}>ID Criptográfico Público (Mitigación IDOR):</p>
          <code style={{ fontSize: '12px', wordBreak: 'break-all' }}>{wallet.id}</code>
          
          <div style={{ marginTop: '30px', borderTop: '1px solid var(--border)', paddingTop: '20px' }}>
            <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text)' }}>SALDO DISPONIBLE:</span>
            <h1 style={{ margin: '10px 0 0 0', color: 'var(--text-h)', fontSize: '48px', fontWeight: 'bold' }}>
              {wallet.balance} <span style={{ fontSize: '20px' }}>Bs.</span>
            </h1>
          </div>

          <div style={{ marginTop: '40px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button className="btn-primary" onClick={() => navigate('/transfers')}>
              💸 Realizar Transferencia
            </button>
            
            {/* LINK COMPLEMENTARIO PARA CONFIGURAR MFA SI ESTÁ APAGADO */}
            {!profile.two_factor_enabled && (
              <p style={{ fontSize: '13px', textAlign: 'center', marginTop: '10px' }}>
                ⚠️ Tu cuenta no posee protección de dos factores. <Link to="/security/mfa" style={{ color: 'var(--accent)' }}>Activar 2FA ahora.</Link>
              </p>
            )}
          </div>
        </div>

        {/* MÓDULO DE RECARGAS SIMULADAS (RF-05) */}
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '25px', borderRadius: '8px', boxShadow: 'var(--shadow)' }}>
          <h3 style={{ marginTop: 0, color: 'var(--text-h)' }}>Cargar Fondos (Simulado)</h3>
          <p style={{ fontSize: '14px', marginBottom: '20px' }}>
            Incremente el balance de su cuenta para realizar simulaciones de envío de dinero instantáneo.
          </p>

          {/* CORREGIDO: Eliminada la función inexistente handleMfaSubmit */}
          <form onSubmit={handleTopUpSubmit}>
            <div className="form-group">
              <label htmlFor="topUpAmount">Monto a Depositar (Bs.)</label>
              <input
                type="number"
                id="topUpAmount"
                className="form-control"
                step="0.01"
                min="10"
                max="20000"
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                placeholder="Mínimo 10.00 Bs. / Máximo 20,000.00 Bs."
                required
              />
            </div>
            <button type="submit" className="btn-primary" style={{ backgroundColor: 'var(--accent)' }} disabled={loading}>
              {loading ? 'Procesando Depósito Criptográfico...' : 'Confirmar Carga de Saldo'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;