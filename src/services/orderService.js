// Proceso de compra en el frontend: calcula el resumen del carrito y envía la orden a la API.
// El backend vuelve a validar stock, recalcula los precios desde la BD y procesa el pago (pasarela simulada).
import { db } from '../data/db';
import { finalPrice } from '../utils/format';
import { apiClient } from './apiClient';

/** Tarjeta de prueba que la pasarela simulada del backend siempre rechaza (similar a las test cards de Stripe). */
export const DECLINED_CARD = '4000000000000002';

export const COUPONS = { LEVEL10: 0.1 };

const GUEST_CODES_KEY = 'lv_guest_orders';

export function calculateTotals(items, coupon = null) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const rate = COUPONS[coupon] ?? 0;
  const couponDiscount = Math.round(subtotal * rate);
  return { subtotal, couponDiscount, total: subtotal - couponDiscount };
}

/** Convierte el carrito ({id, quantity}) en líneas de orden con el precio vigente (vista previa del resumen). */
export function buildOrderItems(cart, games = db.games.getAll()) {
  return cart.map(line => {
    const game = games.find(g => g.id === line.id);
    if (!game) throw new Error('Uno de los productos ya no está disponible.');
    if (game.stock < line.quantity) throw new Error(`${game.title} no tiene stock suficiente (quedan ${game.stock}).`);
    return { id: game.id, title: game.title, image: game.image, platform: game.platform, price: finalPrice(game), quantity: line.quantity };
  });
}

const guestCodes = () => {
  try {
    return JSON.parse(sessionStorage.getItem(GUEST_CODES_KEY)) ?? {};
  } catch {
    return {};
  }
};

export const orderService = {
  /** POST /orders/checkout. Devuelve la orden con estado "pagada" o "rechazada". */
  async checkout({ cart, coupon, customer, address, payment, retryOrderId = null }) {
    if (!cart?.length) throw new Error('El carrito está vacío.');
    buildOrderItems(cart); // validación rápida en el cliente antes de llamar a la API
    const order = await apiClient.post('/orders/checkout', {
      cart: cart.map(line => ({ id: line.id, quantity: line.quantity })),
      coupon: coupon ?? null, customer, address, payment, retryOrderId
    });
    db.orders.upsertLocal(order);
    if (!order.userId) sessionStorage.setItem(GUEST_CODES_KEY, JSON.stringify({ ...guestCodes(), [order.id]: order.code }));
    if (order.status === 'pagada') await db.games.load(); // el stock cambió en el servidor
    return order;
  },

  /** Busca una orden que no está en caché (por ejemplo, al recargar la página de resultado del pago). */
  async fetch(id) {
    const code = guestCodes()[id];
    const order = await apiClient.get(`/orders/${id}${code ? `?code=${encodeURIComponent(code)}` : ''}`);
    db.orders.upsertLocal(order);
    return order;
  },

  async updateStatus(id, status) {
    const order = await apiClient.patch(`/orders/${id}/status`, { status });
    db.orders.upsertLocal(order);
    return order;
  },

  byUser(userId) {
    return db.orders.find(order => order.userId === userId).sort((a, b) => new Date(b.date) - new Date(a.date));
  }
};
