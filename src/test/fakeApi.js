// Servidor falso en memoria que imita la API REST del backend (mismas rutas, códigos y mensajes).
// Se instala como "transport" del apiClient: así las pruebas de componentes no necesitan
// el backend levantado y siguen siendo pruebas unitarias rápidas y deterministas.
import { apiClient } from '../services/apiClient';
import { db } from '../data/db';
import { SEED_CATEGORIES, SEED_GAMES, SEED_ORDERS, SEED_REVIEWS, SEED_USERS } from '../data/seed';
import { finalPrice } from '../utils/format';

const clone = value => JSON.parse(JSON.stringify(value));
const publicUser = ({ password, ...rest }) => rest;
const ok = (data, status = 200) => ({ status, data });
const fail = (status, message) => ({ status, data: { status, message } });

let state;
/** Registro de las peticiones recibidas, para verificar en las pruebas qué llamó el frontend. */
export const requests = [];

export function reset() {
  state = {
    games: clone(SEED_GAMES), categories: clone(SEED_CATEGORIES), users: clone(SEED_USERS),
    orders: clone(SEED_ORDERS), reviews: clone(SEED_REVIEWS), refresh: {}, seq: 1000
  };
  requests.length = 0;
}

export const tokenFor = user => `token-${user.id}`;
const nextId = () => ++state.seq;

function viewer(headers) {
  const match = /^Bearer token-(\d+)$/.exec(headers?.Authorization ?? '');
  return match ? state.users.find(u => u.id === Number(match[1])) ?? null : null;
}

function issue(user) {
  const refreshToken = `refresh-${user.id}-${nextId()}`;
  state.refresh[refreshToken] = user.id;
  return { accessToken: tokenFor(user), refreshToken, tokenType: 'Bearer', expiresIn: 900, user: publicUser(user) };
}

function crud(name, body, id, method, validate = () => null) {
  const list = state[name];
  const index = list.findIndex(item => item.id === id);
  if (method === 'POST') {
    const error = validate(body, null);
    if (error) return error;
    const record = { ...clone(body), id: nextId() };
    list.push(record);
    return ok(record, 201);
  }
  if (index < 0) return fail(404, 'El registro no existe.');
  if (method === 'PUT') {
    const error = validate(body, list[index]);
    if (error) return error;
    list[index] = { ...list[index], ...clone(body), id };
    return ok(list[index]);
  }
  list.splice(index, 1);
  return ok(null, 204);
}

/** Atiende una petición { method, url, headers, body } y devuelve { status, data }. */
export function handle({ method, url, headers, body }) {
  const { pathname, searchParams } = new URL(url, 'http://fake');
  const path = pathname.replace(/^\/api/, '');
  const user = viewer(headers);
  const isAdmin = user?.role === 'admin';
  const [, resource, rawId, sub] = path.split('/');
  const id = rawId && /^\d+$/.test(rawId) ? Number(rawId) : null;
  requests.push({ method, path, body });

  // --- Autenticación ---
  if (resource === 'auth') {
    if (rawId === 'login') {
      const found = state.users.find(u => u.email === String(body.email).toLowerCase() && u.password === body.password);
      return found ? ok(issue(found)) : fail(401, 'Correo o contraseña incorrectos.');
    }
    if (rawId === 'register') {
      if (state.users.some(u => u.email === body.email)) return fail(409, 'El correo ya está registrado.');
      const created = { id: nextId(), name: body.name, lastName: body.lastName, email: body.email, password: body.password, role: 'usuario',
        address: { street: body.street ?? '', apartment: '', region: body.region, comuna: body.comuna, notes: '' } };
      state.users.push(created);
      return ok(issue(created), 201);
    }
    if (rawId === 'refresh') {
      const owner = state.refresh[body.refreshToken];
      if (!owner) return fail(401, 'La sesión expiró. Inicia sesión nuevamente.');
      delete state.refresh[body.refreshToken];
      return ok(issue(state.users.find(u => u.id === owner)));
    }
    if (rawId === 'logout') {
      delete state.refresh[body?.refreshToken];
      return ok(null, 204);
    }
    if (rawId === 'me') {
      if (!user) return fail(401, 'Debes iniciar sesión.');
      if (method === 'GET') return ok(publicUser(user));
      if (state.users.some(u => u.email === body.email && u.id !== user.id)) return fail(409, 'El correo ya está registrado.');
      Object.assign(user, { name: body.name, lastName: body.lastName, email: body.email, address: body.address ?? user.address });
      return ok(publicUser(user));
    }
  }

  const needAdmin = () => (!user ? fail(401, 'Debes iniciar sesión.') : !isAdmin ? fail(403, 'No tienes permisos para esta acción.') : null);

  // --- Productos y categorías ---
  if (resource === 'games' || resource === 'categories') {
    if (method === 'GET') {
      if (id === null) return ok(state[resource]);
      const found = state[resource].find(item => item.id === id);
      return found ? ok(found) : fail(404, 'El registro no existe.');
    }
    const denied = needAdmin();
    if (denied) return denied;
    if (resource === 'categories' && method === 'DELETE') {
      const category = state.categories.find(c => c.id === id);
      const count = state.games.filter(g => g.category === category?.name).length;
      if (count) return fail(409, `No se puede eliminar: la categoría tiene ${count} producto(s).`);
    }
    if (resource === 'categories' && method === 'PUT') {
      const previous = state.categories.find(c => c.id === id);
      if (previous) state.games.filter(g => g.category === previous.name).forEach(g => { g.category = body.name; });
    }
    return crud(resource, body, id, method);
  }

  // --- Usuarios (admin) ---
  if (resource === 'users') {
    const denied = needAdmin();
    if (denied) return denied;
    if (method === 'GET' && sub === 'orders') return ok(state.orders.filter(o => o.userId === id));
    if (method === 'GET') return ok(id === null ? state.users.map(publicUser) : publicUser(state.users.find(u => u.id === id)));
    if (method === 'DELETE' && id === user.id) return fail(400, 'No puedes eliminar tu propia cuenta.');
    const res = crud('users', body, id, method, (data, current) =>
      (state.users.some(u => u.email === data.email && u.id !== current?.id) ? fail(409, 'El correo ya está registrado.') : null));
    return res.data ? ok(publicUser(res.data), res.status) : res;
  }

  // --- Reseñas ---
  if (resource === 'reviews') {
    if (method === 'GET') {
      const gameId = searchParams.get('gameId');
      return ok(gameId ? state.reviews.filter(r => r.gameId === Number(gameId)) : state.reviews);
    }
    if (method === 'POST') {
      if (!user) return fail(401, 'Debes iniciar sesión.');
      if (state.reviews.some(r => r.gameId === body.gameId && r.userId === user.id)) return fail(409, 'Ya publicaste una reseña para este juego.');
      const review = { id: nextId(), gameId: body.gameId, userId: user.id, userName: `${user.name} ${user.lastName.charAt(0)}.`,
        rating: body.rating, comment: body.comment, date: new Date().toISOString() };
      state.reviews.push(review);
      return ok(review, 201);
    }
    const denied = needAdmin();
    return denied ?? crud('reviews', body, id, method);
  }

  // --- Órdenes ---
  if (resource === 'orders') {
    if (rawId === 'checkout') {
      const items = [];
      for (const line of body.cart) {
        const game = state.games.find(g => g.id === line.id);
        if (!game) return fail(400, 'Uno de los productos ya no está disponible.');
        if (game.stock < line.quantity) return fail(409, `${game.title} no tiene stock suficiente (quedan ${game.stock}).`);
        items.push({ id: game.id, title: game.title, image: game.image, platform: game.platform, price: finalPrice(game), quantity: line.quantity });
      }
      const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const couponDiscount = body.coupon === 'LEVEL10' ? Math.round(subtotal * 0.1) : 0;
      const approved = String(body.payment.cardNumber).replace(/\D/g, '') !== '4000000000000002';
      const order = {
        id: body.retryOrderId ?? nextId(), code: `LV-${nextId()}`, userId: user?.id ?? null, status: approved ? 'pagada' : 'rechazada',
        date: new Date().toISOString(), customer: body.customer, address: body.address, items, subtotal, couponDiscount,
        total: subtotal - couponDiscount, authorization: approved ? 'AUT-123456' : null,
        paymentMessage: approved ? 'Pago aprobado' : 'La tarjeta fue rechazada por el emisor.'
      };
      state.orders = [...state.orders.filter(o => o.id !== order.id), order];
      if (approved) items.forEach(i => { state.games.find(g => g.id === i.id).stock -= i.quantity; });
      return ok(order, 201);
    }
    if (rawId === 'mine') return user ? ok(state.orders.filter(o => o.userId === user.id)) : fail(401, 'Debes iniciar sesión.');
    if (method === 'GET' && id !== null) {
      const order = state.orders.find(o => o.id === id);
      const visible = order && (isAdmin || (order.userId && order.userId === user?.id) || (!order.userId && searchParams.get('code') === order.code));
      return visible ? ok(order) : fail(404, 'La orden no existe.');
    }
    const denied = needAdmin();
    if (denied) return denied;
    if (method === 'GET') return ok(state.orders);
    if (method === 'PATCH') {
      const order = state.orders.find(o => o.id === id);
      order.status = body.status;
      return ok(order);
    }
    return crud('orders', body, id, method);
  }
  return fail(404, `Ruta no encontrada: ${method} ${path}`);
}

/** Conecta el apiClient con este servidor falso (respuestas asíncronas, como la API real). */
export function install() {
  apiClient.transport = async request => clone(handle(request));
}

/** Carga la caché de la capa de datos de forma síncrona, igual que loadData() pero sin esperar a la red. */
export function hydrate(user = null) {
  db.games.set(state.games);
  db.categories.set(state.categories);
  db.reviews.set(state.reviews);
  if (user?.role === 'admin') {
    db.users.set(state.users.map(publicUser));
    db.orders.set(state.orders);
  } else {
    db.users.set(user ? [publicUser(user)] : []);
    db.orders.set(user ? state.orders.filter(o => o.userId === user.id) : []);
  }
}

export const findUser = email => state.users.find(u => u.email === email);
export const getState = () => state;
