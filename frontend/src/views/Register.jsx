import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

function Register() {
  const navigate = useNavigate();

  // Estados locales para los campos del formulario financiero (RF-01)
  const [formData, setFormData] = useState({
    name: '',
    ci: '',
    email: '',
    phone: '',
    password: '',
  });

  // Estados exclusivos para el CAPTCHA dinámico (RS-08)
  const [captchaData, setCaptchaData] = useState({
    key: '',
    question: '',
  });
  const [captchaAnswer, setCaptchaAnswer] = useState('');

  // Control de errores de validación del servidor (RS-04)
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [loading, setLoading] = useState(false);

  // Función centralizada para descargar un nuevo CAPTCHA desde el backend (RS-08)
  const fetchCaptcha = async () => {
    try {
      const response = await api.get('/auth/captcha');
      if (response.data.success) {
        setCaptchaData({
          key: response.data.captcha_key,
          question: response.data.question,
        });
        setCaptchaAnswer('');
      }
    } catch (err) {
      setGeneralError('No se pudo conectar con el servicio de seguridad CAPTCHA.');
    }
  };

  // Cargar el CAPTCHA de forma automática al inicializar la pantalla
  useEffect(() => {
    fetchCaptcha();
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    // Limpiar el mensaje de error específico al escribir
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: null });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    setGeneralError('');

    // Estructurar el payload JSON para la API REST (RS-04)
    const payload = {
      ...formData,
      captcha_key: captchaData.key,
      captcha_answer: parseInt(captchaAnswer) || 0,
    };

    try {
      const response = await api.post('/auth/register', payload);
      
      if (response.data.success) {
        // Almacenar el token de acceso en sessionStorage (RS-10)
        sessionStorage.setItem('secure_wallet_token', response.data.data.access_token);
        sessionStorage.setItem('secure_wallet_user', JSON.stringify(response.data.data.user));

        alert('Cuenta y billetera electrónica creadas con éxito.');
        navigate('/dashboard'); // Redireccionar directamente a la consola protegida
      }
    } catch (err) {
      if (err.response && err.response.status === 422) {
        // Errores de Form Request de Laravel (RS-04)
        if (err.response.data.errors) {
          setErrors(err.response.data.errors);
        }
        setGeneralError(err.response.data.message || 'Error de validación de datos.');
      } else {
        setGeneralError(err.response?.data?.message || 'Error crítico en el servidor de transacciones.');
      }
      // Forzar recarga del CAPTCHA ante cualquier fallo de validación por seguridad (RS-08)
      fetchCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <h2>Crear Cuenta - SecureWallet</h2>
      <p style={{ marginBottom: '20px', fontSize: '14px' }}>
        Ingrese sus datos personales verificables para aperturar su billetera electrónica.
      </p>

      {generalError && <div className="error-alert">{generalError}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="name">Nombre Completo</label>
          <input
            type="text"
            id="name"
            name="name"
            className="form-control"
            value={formData.name}
            onChange={handleChange}
            placeholder="Ej. Juan Pérez López"
            required
          />
          {errors.name && <span className="error-msg">{errors.name[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="ci">Cédula de Identidad (CI)</label>
          <input
            type="text"
            id="ci"
            name="ci"
            className="form-control"
            value={formData.ci}
            onChange={handleChange}
            placeholder="Ej. 1234567"
            required
          />
          {errors.ci && <span className="error-msg">{errors.ci[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="email">Correo Electrónico</label>
          <input
            type="email"
            id="email"
            name="email"
            className="form-control"
            value={formData.email}
            onChange={handleChange}
            placeholder="correo@ejemplo.com"
            required
          />
          {errors.email && <span className="error-msg">{errors.email[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="phone">Número de Teléfono Celular</label>
          <input
            type="text"
            id="phone"
            name="phone"
            className="form-control"
            value={formData.phone}
            onChange={handleChange}
            placeholder="Ej. 72222222"
            required
          />
          {errors.phone && <span className="error-msg">{errors.phone[0]}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="password">Contraseña de Seguridad</label>
          <input
            type="password"
            id="password"
            name="password"
            className="form-control"
            value={formData.password}
            onChange={handleChange}
            placeholder="Mínimo 10 caracteres (Mayús., número, símbolo)"
            required
          />
          {errors.password && <span className="error-msg">{errors.password[0]}</span>}
        </div>

        {/* BLOQUE DE CONTROL DE CAPTCHA DINÁMICO (RS-08) */}
        <div className="form-group">
          <label>Control de Seguridad Bot (CAPTCHA)</label>
          <div className="captcha-box">
            <span className="captcha-question">{captchaData.question}</span>
            <button type="button" className="btn-refresh" onClick={fetchCaptcha}>
              Recargar
            </button>
          </div>
          <input
            type="number"
            className="form-control"
            value={captchaAnswer}
            onChange={(e) => setCaptchaAnswer(e.target.value)}
            placeholder="Resuelva la suma matemática"
            required
          />
          {errors.captcha_answer && <span className="error-msg">{errors.captcha_answer[0]}</span>}
        </div>

        <button type="submit" className="btn-primary" disabled={loading} style={{ marginBottom: '15px' }}>
          {loading ? 'Procesando Apertura...' : 'Registrar y Abrir Billetera'}
        </button>
      </form>

      {/* LINK DE RETORNO AL LOGIN INTEGRADO DE FORMA ELEGANTE */}
      <div style={{ textAlign: 'center', marginTop: '15px', fontSize: '14px' }}>
        <span style={{ color: 'var(--text)' }}>¿Ya tienes una cuenta? </span>
        <Link to="/login" style={{ color: 'var(--accent)', fontWeight: '600', textDecoration: 'none' }}>
          Inicia sesión aquí
        </Link>
      </div>
    </div>
  );
}

export default Register;