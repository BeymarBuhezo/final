import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

function AdminAudit() {
  const navigate = useNavigate();

  // Estados para almacenar las colecciones administrativas (RF-09)
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('users'); // 'users' o 'logs'

  // Mensajes y paginación
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  /**
   * Cargar listado general de usuarios
   */
  const fetchUsers = async () => {
    try {
      setError('');
      const response = await api.get('/admin/users');
      if (response.data.success) {
        setUsers(response.data.data);
      }
    } catch (err) {
      setError('Error al recuperar el padrón de usuarios del sistema.');
    }
  };

  /**
   * Cargar la bitácora inmutable de auditoría (RF-09 / RS-09)
   */
  const fetchLogs = async () => {
    try {
      setError('');
      const response = await api.get('/admin/audit-logs');
      if (response.data.success) {
        setLogs(response.data.data);
      }
    } catch (err) {
      setError('Error al recuperar los registros de la bitácora criptográfica.');
    }
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'logs') fetchLogs();
  }, [activeTab]);

  /**
   * Alternar estado de bloqueo de una cuenta en caliente (RF-09 / RS-08)
   */
  const handleToggleBlock = async (userId) => {
    setError('');
    setSuccess('');
    try {
      const response = await api.patch(`/admin/users/${userId}/block`);
      if (response.data.success) {
        setSuccess(response.data.message);
        fetchUsers(); // Refrescar grilla inmediatamente
      }
    } catch (err) {
      setError(err.response?.data?.message || 'La operación de bloqueo fue rechazada.');
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '30px auto', padding: '20px', textAlign: 'left' }}>
      <button className="btn-primary" style={{ width: 'auto', marginBottom: '25px', backgroundColor: '#6b7280' }} onClick={() => navigate('/dashboard')}>
        ⬅️ Volver a Consola
      </button>

      <h2 style={{ color: '#dc2626', margin: '0 0 10px 0' }}>🛡️ Consola de Control de Seguridad y Auditoría</h2>
      <p style={{ fontSize: '14px', marginBottom: '25px', color: 'var(--text)' }}>
        Panel exclusivo para el monitoreo inmutable, gestión de identidades y mitigación de amenazas (RBAC).
      </p>

      {error && <div className="error-alert">{error}</div>}
      {success && <div className="error-alert" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', borderLeftColor: '#10b981', color: '#10b981' }}>{success}</div>}

      {/* BOTONERA DE PESTAÑAS ADMINISTRATIVAS */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>
        <button 
          className="btn-primary" 
          style={{ width: 'auto', padding: '8px 16px', backgroundColor: activeTab === 'users' ? 'var(--wallet-primary)' : '#6b7280' }}
          onClick={() => setActiveTab('users')}
        >
          👤 Gestión de Usuarios
        </button>
        <button 
          className="btn-primary" 
          style={{ width: 'auto', padding: '8px 16px', backgroundColor: activeTab === 'logs' ? 'var(--wallet-primary)' : '#6b7280' }}
          onClick={() => setActiveTab('logs')}
        >
          📜 Bitácora de Eventos (Auditoría)
        </button>
      </div>

      {/* CONTENIDO DE PESTAÑA: GESTIÓN DE USUARIOS */}
      {activeTab === 'users' && (
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '20px', boxShadow: 'var(--shadow)', overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0, color: 'var(--text-h)' }}>Padrón General de Cuentas</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px', marginTop: '15px' }}>
            <thead>
              <tr style={{ background: 'var(--code-bg)', textTransform: 'uppercase', fontSize: '12px', borderBottom: '2px solid var(--border)' }}>
                <th style={{ padding: '12px', textAlign: 'left' }}>Nombre / Email</th>
                <th style={{ padding: '12px', textAlign: 'left' }}>CI</th>
                <th style={{ padding: '12px', textAlign: 'left' }}>Teléfono</th>
                <th style={{ padding: '12px', textAlign: 'left' }}>Rol</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Saldo Wallet</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Estado</th>
                <th style={{ padding: '12px', textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '12px' }}>
                    <strong>{u.name}</strong><br />
                    <span style={{ fontSize: '12px', color: 'var(--text)' }}>{u.email}</span>
                  </td>
                  <td style={{ padding: '12px' }}>{u.ci}</td>
                  <td style={{ padding: '12px' }}>{u.phone}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ padding: '2px 6px', borderRadius: '4px', background: u.role === 'ADMIN' ? '#fee2e2' : '#e0e7ff', color: u.role === 'ADMIN' ? '#991b1b' : '#3730a3', fontWeight: 'bold', fontSize: '11px' }}>
                      {u.role}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center', fontWeight: 'bold' }}>
                    {u.wallet ? `${u.wallet.balance} Bs.` : 'Sin wallet'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span style={{ fontWeight: 'bold', color: u.is_blocked ? '#dc2626' : '#10b981' }}>
                      {u.is_blocked ? '🛑 BLOQUEADO' : '✅ ACTIVO'}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <button 
                      className="btn-primary" 
                      style={{ width: 'auto', padding: '6px 12px', fontSize: '12px', backgroundColor: u.is_blocked ? '#10b981' : '#dc2626' }}
                      onClick={() => handleToggleBlock(u.id)}
                    >
                      {u.is_blocked ? 'Desbloquear' : 'Bloquear Cuenta'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CONTENIDO DE PESTAÑA: BITÁCORA DE AUDITORÍA (RS-09) */}
      {activeTab === 'logs' && (
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '20px', boxShadow: 'var(--shadow)', overflowX: 'auto' }}>
          <h3 style={{ marginTop: 0, color: 'var(--text-h)' }}>Historial Inmutable de Seguridad</h3>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginTop: '15px' }}>
            <thead>
              <tr style={{ background: 'var(--code-bg)', textTransform: 'uppercase', fontSize: '11px', borderBottom: '2px solid var(--border)' }}>
                <th style={{ padding: '10px', textAlign: 'left' }}>Fecha / Hora</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Operador</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Acción</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Descripción de la Bitácora</th>
                <th style={{ padding: '10px', textAlign: 'left' }}>Dirección IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid var(--border)', verticalAlign: 'top' }}>
                  <td style={{ padding: '10px', color: 'var(--text)', whiteSpace: 'nowrap' }}>
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td style={{ padding: '10px' }}>
                    {log.user ? (
                      <>
                        <strong>{log.user.name}</strong><br />
                        <span style={{ fontSize: '11px', color: '#6b7280' }}>{log.user.email}</span>
                      </>
                    ) : (
                      <span style={{ color: '#9ca3af' }}>Sistema Anónimo</span>
                    )}
                  </td>
                  <td style={{ padding: '10px' }}>
                    <span style={{ padding: '3px 6px', borderRadius: '4px', background: '#f3f4f6', fontWeight: 'bold', fontSize: '11px', color: 'var(--text-h)' }}>
                      {log.action.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '10px', color: 'var(--text-h)' }}>
                    {log.description}<br />
                    <small style={{ color: '#9ca3af', display: 'block', marginTop: '4px', fontSize: '11px' }}>UA: {log.user_agent}</small>
                  </td>
                  <td style={{ padding: '10px', fontFamily: 'var(--mono)', fontSize: '12px' }}>{log.ip_address}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default AdminAudit;