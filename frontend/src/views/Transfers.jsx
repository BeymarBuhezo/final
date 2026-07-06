import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

function Transfers() {
  const navigate = useNavigate();

  // Paso 1: Datos de entrada del formulario (RF-06)
  const [destinatario, setDestinatario] = useState('');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');

  // Paso 2: Datos de confirmación retornados por el Servidor (RF-07)
  const [pendingTransfer, setPendingTransfer] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');

  // Historial de movimientos (RF-08)
  const [transactions, setTransactions] = useState([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1 });
  const [filterType, setFilterType] = useState('');

  // Estados de control de UI
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  // Cargar el historial histórico paginado (RF-08)
  const fetchHistory = async () => {
    try {
      let url = `/transactions?page=${page}`;
      if (filterType) url += `&type=${filterType}`;
      
      const response = await api.get(url);
      if (response.data.success) {
        setTransactions(response.data.data);
        setMeta(response.data.meta);
      }
    } catch (err) {
      console.error('Error al recuperar historial.');
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [page, filterType]);

  /**
   * ETAPA 1: Inicializar transferencia con pre-validación y generación de llave de Idempotencia (RS-05)
   */
  const handleInitTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    // Generar llave de idempotencia UUID limpia en el cliente (RS-05)
    const cryptoUuid = self.crypto.randomUUID();
    setIdempotencyKey(cryptoUuid);

    try {
      const response = await api.post('/transfers', 
        { destinatario, monto: parseFloat(monto), descripcion },
        { headers: { 'Idempotency-Key': cryptoUuid } } // Inyección obligatoria (RS-05)
      );

      if (response.data.success) {
        // Almacenar el token temporal de confirmación (RF-07)
        setPendingTransfer(response.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error al validar la orden de transferencia.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * ETAPA 2: Ejecución atómica definitiva de la transferencia (RF-06, RF-07, RS-05)
   */
  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = {};
      if (pendingTransfer.requiere_totp) {
        payload.code = totpCode; // Exigir el TOTP si el monto supera 500 Bs (RF-07)
      }

      const response = await api.post(`/transfers/${pendingTransfer.uuid}/confirm`, payload);

      if (response.data.success) {
        setSuccess(`¡Transferencia enviada con éxito por un monto de ${monto} Bs.!`);
        setPendingTransfer(null);
        setDestinatario('');
        setMonto('');
        setDescripcion('');
        setTotpCode('');
        setPage(1);
        fetchHistory(); // Recargar el historial inmediatamente
      }
    } catch (err) {
      setError(err.response?.data?.message || 'La confirmación transaccional falló.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '950px', margin: '30px auto', padding: '20px', textAlign: 'left' }}>
      <button className="btn-primary" style={{ width: 'auto', marginBottom: '25px', backgroundColor: '#6b7280' }} onClick={() => navigate('/dashboard')}>
        ⬅️ Volver a Consola
      </button>

      {error && <div className="error-alert">{error}</div>}
      {success && <div className="error-alert" style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', borderLeftColor: '#10b981', color: '#10b981' }}>{success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '35px', alignItems: 'start' }}>
        
        {/* BLOQUE IZQUIERDO: FORMULARIO FINANCIERO EN DOS PASOS */}
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '25px', borderRadius: '8px', boxShadow: 'var(--shadow)' }}>
          {!pendingTransfer ? (
            /* PASO 1: SOLICITUD DE TRANSFERENCIA (RF-06) */
            <form onSubmit={handleInitTransfer}>
              <h3 style={{ marginTop: 0, color: 'var(--text-h)' }}>Enviar Dinero</h3>
              
              <div className="form-group">
                <label htmlFor="destinatario">Destinatario (Correo o Teléfono Celular)</label>
                <input
                  type="text"
                  id="destinatario"
                  className="form-control"
                  value={destinatario}
                  onChange={(e) => setDestinatario(e.target.value)}
                  placeholder="ejemplo@securewallet.com o 7XXXXXXXX"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="monto">Monto del Envío (Bs.)</label>
                <input
                  type="number"
                  id="monto"
                  className="form-control"
                  step="0.01"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  placeholder="Min: 1.00 Bs. / Max: 5,000.00 Bs."
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="descripcion">Descripción / Motivo</label>
                <input
                  type="text"
                  id="descripcion"
                  className="form-control"
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej. Pago de almuerzo"
                />
              </div>

              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Verificando Destinatario...' : 'Continuar'}
              </button>
            </form>
          ) : (
            /* PASO 2: CONFIRMACIÓN EXPLÍCITA Y DESAFÍO TOTP CONDICIONAL (RF-07) */
            <form onSubmit={handleConfirmTransfer}>
              <h3 style={{ marginTop: 0, color: '#025043' }}>Confirmar Transferencia</h3>
              <div style={{ background: 'var(--code-bg)', padding: '15px', borderRadius: '6px', marginBottom: '20px', fontSize: '15px' }}>
                <p style={{ margin: '0 0 8px 0' }}>Destinatario Identificado: <strong>{pendingTransfer.destinatario_nombre}</strong></p>
                <p style={{ margin: '0 0 8px 0' }}>Monto a Transferir: <strong style={{ fontSize: '18px', color: 'red' }}>{monto} Bs.</strong></p>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--text)' }}>La orden expira de forma segura en 2 minutos.</p>
              </div>

              {pendingTransfer.requiere_totp && (
                <div className="form-group">
                  <label htmlFor="totpCode" style={{ color: '#dc2626' }}>⚠️ Requiere Código TOTP (Montos &gt; 500 Bs.)</label>
                  <input
                    type="text"
                    id="totpCode"
                    className="form-control"
                    maxLength="6"
                    style={{ textAlign: 'center', fontSize: '18px', fontWeight: 'bold', letterSpacing: '4px' }}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="000000"
                    required
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '15px' }}>
                <button type="button" className="btn-primary" style={{ backgroundColor: '#6b7280' }} onClick={() => setPendingTransfer(null)}>
                  Modificar
                </button>
                <button type="submit" className="btn-primary" style={{ backgroundColor: '#10b981' }} disabled={loading}>
                  {loading ? 'Procesando Fondos...' : 'Confirmar Envío'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* BLOQUE DERECHO: HISTORIAL DE MOVIMIENTOS PAGINADO (RF-08) */}
        <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '25px', borderRadius: '8px', boxShadow: 'var(--shadow)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, color: 'var(--text-h)' }}>Historial de Movimientos</h3>
            
            {/* FILTRADO DINÁMICO */}
            <select className="form-control" style={{ width: 'auto', padding: '5px' }} value={filterType} onChange={(e) => { setFilterType(e.target.value); setPage(1); }}>
              <option value="">Todos</option>
              <option value="RECARGA">Recargas</option>
              <option value="TRANSFERENCIA">Transferencias</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {transactions.length === 0 ? (
              <p style={{ fontSize: '14px', color: 'var(--text)', textAlign: 'center' }}>No existen movimientos financieros registrados en este ciclo.</p>
            ) : (
              transactions.map((tx) => (
                <div key={tx.id} style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                  <div>
                    <span style={{ fontWeight: 'bold', color: tx.type === 'RECARGA' ? '#10b981' : '#dc2626' }}>
                      [{tx.type}]
                    </span>
                    <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text)' }}>{tx.description}</p>
                    <small style={{ color: '#9ca3af' }}>{new Date(tx.created_at).toLocaleString()}</small>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontWeight: 'bold', fontSize: '16px', color: tx.type === 'RECARGA' ? '#10b981' : '#dc2626' }}>
                      {tx.type === 'RECARGA' ? '+' : '-'}{tx.amount} Bs.
                    </span>
                    <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#6b7280' }}>Resultante: {tx.resulting_balance} Bs.</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* CONTROLADORES DE PAGINACIÓN */}
          {meta.last_page > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', marginTop: '20px' }}>
              <button className="btn-primary" style={{ width: 'auto', padding: '6px 12px', backgroundColor: page === 1 ? '#d1d5db' : 'var(--wallet-primary)' }} disabled={page === 1} onClick={() => setPage(page - 1)}>
                Anterior
              </button>
              <span style={{ alignSelf: 'center', fontSize: '14px' }}>Página {meta.current_page} de {meta.last_page}</span>
              <button className="btn-primary" style={{ width: 'auto', padding: '6px 12px', backgroundColor: page === meta.last_page ? '#d1d5db' : 'var(--wallet-primary)' }} disabled={page === meta.last_page} onClick={() => setPage(page + 1)}>
                Siguiente
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Transfers;