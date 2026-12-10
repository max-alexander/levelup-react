// Acceso seguro a localStorage para preferencias locales (carrito, favoritos, tema).
// Los datos de negocio (productos, usuarios, órdenes) ya no viven aquí: vienen de la API.
export const DB_VERSION = 'v4';

export const storage = {
  read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
  remove(key) {
    localStorage.removeItem(key);
  }
};
