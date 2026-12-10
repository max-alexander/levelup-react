// Capa de datos del frontend conectada a la API REST (Spring Boot).
// Cada colección guarda en memoria lo último que respondió la API (caché) para que los componentes
// la lean de forma síncrona, y notifica a los suscriptores cuando cambia (ver hooks/useCollection).
// Las operaciones de escritura (create/update/remove) llaman a la API y, si responde bien, actualizan la caché.
import { apiClient } from '../services/apiClient';

export { storage, DB_VERSION } from './storage';

const listeners = new Set();
const clone = value => JSON.parse(JSON.stringify(value));
const sameId = (a, b) => String(a) === String(b);

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(name) {
  listeners.forEach(listener => listener(name));
}

export function createCollection(name, endpoint) {
  let items = [];

  const collection = {
    name,
    endpoint,
    /** Leer: todos los registros (copia, para no mutar la caché). */
    getAll() {
      return clone(items);
    },
    /** Leer: un registro por id. */
    getById(id) {
      return clone(items.find(item => sameId(item.id, id)) ?? null);
    },
    /** Leer: registros que cumplen un predicado. */
    find(predicate) {
      return this.getAll().filter(predicate);
    },
    /** Reemplaza la caché (datos recién leídos de la API). */
    set(list) {
      items = clone(list ?? []);
      notify(name);
    },
    /** GET a la API y actualiza la caché. */
    async load(path = endpoint) {
      const list = await apiClient.get(path);
      collection.set(list);
      return list;
    },
    /** POST: crea en la API y agrega el registro devuelto (con su id real) a la caché. */
    async create(data) {
      const record = await apiClient.post(endpoint, data);
      collection.upsertLocal(record);
      return record;
    },
    /** PUT: envía el registro completo con los cambios aplicados. */
    async update(id, changes) {
      const current = items.find(item => sameId(item.id, id)) ?? {};
      const record = await apiClient.put(`${endpoint}/${id}`, { ...current, ...changes, id: current.id ?? id });
      collection.upsertLocal(record);
      return record;
    },
    /** DELETE: elimina en la API y luego en la caché. */
    async remove(id) {
      await apiClient.delete(`${endpoint}/${id}`);
      collection.removeLocal(id);
      return true;
    },
    upsertLocal(record) {
      const exists = items.some(item => sameId(item.id, record.id));
      items = exists ? items.map(item => (sameId(item.id, record.id) ? clone(record) : item)) : [...items, clone(record)];
      notify(name);
    },
    removeLocal(id) {
      items = items.filter(item => !sameId(item.id, id));
      notify(name);
    },
    reset() {
      items = [];
      notify(name);
    }
  };
  return collection;
}

export const db = {
  games: createCollection('games', '/games'),
  categories: createCollection('categories', '/categories'),
  users: createCollection('users', '/users'),
  orders: createCollection('orders', '/orders'),
  reviews: createCollection('reviews', '/reviews')
};

/**
 * Carga los datos que necesita la interfaz según el rol:
 * - todos: productos, categorías y reseñas (endpoints públicos);
 * - cliente: solo sus órdenes (/orders/mine);
 * - admin: además usuarios y todas las órdenes.
 */
export async function loadData(user = null) {
  const tasks = [db.games.load(), db.categories.load(), db.reviews.load()];
  if (user?.role === 'admin') {
    tasks.push(db.users.load(), db.orders.load());
  } else {
    db.users.set(user ? [user] : []);
    tasks.push(user ? db.orders.load('/orders/mine') : Promise.resolve(db.orders.set([])));
  }
  await Promise.all(tasks);
}

export function resetDatabase() {
  Object.values(db).forEach(collection => collection.reset());
}
