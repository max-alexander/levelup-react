// Cliente HTTP de la API REST (fetch). Centraliza:
// - la URL base y los headers JSON,
// - el envío del JWT en "Authorization: Bearer ...",
// - la renovación automática del token cuando la API responde 401,
// - la conversión de errores de la API en Error con el mensaje en español.
import { API_URL } from '../config';

const SESSION_KEY = 'lv_session';
const expiredListeners = new Set();

/** Sesión persistida en localStorage: sobrevive a recargas de página. */
export const session = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY)) ?? null;
    } catch {
      return null;
    }
  },
  set(value) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(value));
  },
  update(changes) {
    const current = session.get();
    if (current) session.set({ ...current, ...changes });
  },
  clear() {
    localStorage.removeItem(SESSION_KEY);
  }
};

/** Permite a la interfaz enterarse cuando la sesión expira y no se pudo renovar. */
export function onSessionExpired(listener) {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}

/** Transporte real: fetch. En las pruebas se reemplaza por un servidor falso en memoria. */
async function fetchTransport({ method, url, headers, body }) {
  const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  return { status: response.status, data };
}

export class ApiError extends Error {
  constructor(status, message, fields = null) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

let refreshing = null;

export const apiClient = {
  baseUrl: API_URL,
  transport: fetchTransport,

  async request(method, path, body, { retry = true } = {}) {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    const token = session.get()?.accessToken;
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
      res = await this.transport({ method, url: `${this.baseUrl}${path}`, headers, body });
    } catch {
      throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa que la API esté en ejecución.');
    }

    if (res.status === 401 && retry && !path.startsWith('/auth/') && session.get()?.refreshToken) {
      const renewed = await this.refreshSession();
      if (renewed) return this.request(method, path, body, { retry: false });
    }
    if (res.status >= 400) {
      if (res.status === 401 && token && !path.startsWith('/auth/login')) this.expire();
      throw new ApiError(res.status, res.data?.message ?? `Error ${res.status}`, res.data?.fields ?? null);
    }
    return res.data;
  },

  /** Cambia el refresh token por un par nuevo. Si varias peticiones fallan a la vez, se renueva una sola vez. */
  async refreshSession() {
    const refreshToken = session.get()?.refreshToken;
    if (!refreshToken) return false;
    refreshing ??= this.transport({
      method: 'POST', url: `${this.baseUrl}/auth/refresh`,
      headers: { 'Content-Type': 'application/json' }, body: { refreshToken }
    }).then(res => {
      if (res.status !== 200) return false;
      session.set({ accessToken: res.data.accessToken, refreshToken: res.data.refreshToken, user: res.data.user });
      return true;
    }).catch(() => false).finally(() => { refreshing = null; });
    const ok = await refreshing;
    if (!ok) this.expire();
    return ok;
  },

  expire() {
    if (!session.get()) return;
    session.clear();
    expiredListeners.forEach(listener => listener());
  },

  get(path) { return this.request('GET', path); },
  post(path, body) { return this.request('POST', path, body); },
  put(path, body) { return this.request('PUT', path, body); },
  patch(path, body) { return this.request('PATCH', path, body); },
  delete(path) { return this.request('DELETE', path); }
};
