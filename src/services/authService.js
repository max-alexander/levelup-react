// Autenticación contra la API (JWT).
// - login/register guardan { accessToken, refreshToken, user } en localStorage: la sesión sobrevive a recargas.
// - restore() valida la sesión guardada al abrir la app (renueva el token si expiró).
// Se expone como objeto para poder reemplazar sus métodos con spies (mocks) en las pruebas.
import { apiClient, session } from './apiClient';
import { sanitizeText } from '../utils/format';

const saveSession = data => {
  session.set({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
  return data.user;
};

export const authService = {
  async login(email, password) {
    const data = await apiClient.post('/auth/login', { email: String(email ?? '').trim().toLowerCase(), password });
    return saveSession(data);
  },

  async register({ name, lastName, email, password, region, comuna, street = '' }) {
    const data = await apiClient.post('/auth/register', {
      name: sanitizeText(name), lastName: sanitizeText(lastName), email: String(email).trim().toLowerCase(),
      password, region, comuna, street: sanitizeText(street)
    });
    return saveSession(data);
  },

  async logout() {
    const refreshToken = session.get()?.refreshToken;
    session.clear();
    if (refreshToken) await apiClient.post('/auth/logout', { refreshToken }).catch(() => {});
  },

  /** Usuario guardado en la sesión local (lectura síncrona para el primer render). */
  currentUser() {
    return session.get()?.user ?? null;
  },

  /** Confirma con la API que la sesión guardada sigue siendo válida y trae los datos actualizados. */
  async restore() {
    if (!session.get()) return null;
    try {
      const user = await apiClient.get('/auth/me');
      session.update({ user });
      return user;
    } catch {
      session.clear();
      return null;
    }
  },

  async updateProfile(id, changes) {
    const current = this.currentUser() ?? {};
    const body = {
      name: changes.name ?? current.name, lastName: changes.lastName ?? current.lastName,
      email: String(changes.email ?? current.email).trim().toLowerCase(),
      address: changes.address ?? current.address, ...(changes.password ? { password: changes.password } : {})
    };
    const user = await apiClient.put('/auth/me', body);
    session.update({ user });
    return user;
  }
};
