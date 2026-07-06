import axios from 'axios';

// Crear instancia centralizada de Axios con la URL base de la API
const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    }
});

// Interceptor para inyectar automáticamente el Token Bearer si existe en el almacenamiento
api.interceptors.request.use(
    (config) => {
        const token = sessionStorage.getItem('secure_wallet_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Interceptor para capturar respuestas y manejar la expiración del token de forma global
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            // Si la API responde 401 Unauthorized, purgamos el cliente por seguridad
            sessionStorage.removeItem('secure_wallet_token');
            sessionStorage.removeItem('secure_wallet_user');
            if (!window.location.pathname.includes('/login')) {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default api;