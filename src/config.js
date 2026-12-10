// Configuración del frontend. La URL de la API se define en .env (VITE_API_URL) al compilar con Vite.
// En las pruebas (Karma + webpack) no existe import.meta.env, por eso el valor por defecto.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const API_URL = (env.VITE_API_URL || 'http://localhost:8080/api').replace(/\/$/, '');
