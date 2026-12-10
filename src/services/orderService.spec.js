import { orderService, calculateTotals, buildOrderItems, DECLINED_CARD } from './orderService';
import { apiClient } from './apiClient';
import { db } from '../data/db';
import * as fakeApi from '../test/fakeApi';
import { loginAs } from '../test/helpers';

const customer = { name: 'Ana', lastName: 'Pérez', email: 'ana@mail.cl' };
const address = { street: 'Los Crisantemos 742', apartment: '', region: 'Región Metropolitana', comuna: 'Ñuñoa', notes: '' };
const card = { cardNumber: '4111111111111111' };

describe('orderService (proceso de compra contra la API)', () => {
  it('calcula subtotal, cupón y total para el resumen', () => {
    expect(calculateTotals([{ price: 10000, quantity: 2 }, { price: 5000, quantity: 1 }])).toEqual({ subtotal: 25000, couponDiscount: 0, total: 25000 });
    expect(calculateTotals([{ price: 10000, quantity: 1 }], 'LEVEL10')).toEqual({ subtotal: 10000, couponDiscount: 1000, total: 9000 });
  });

  it('construye las líneas con el precio en oferta y valida stock antes de llamar a la API', () => {
    const [line] = buildOrderItems([{ id: 3, quantity: 2 }]); // Horizon: 44990 con 25% dcto
    expect(line.price).toBe(33743);
    expect(() => buildOrderItems([{ id: 3, quantity: 50 }])).toThrowError(/stock suficiente/);
    expect(() => buildOrderItems([{ id: 999, quantity: 1 }])).toThrowError(/no está disponible/);
  });

  it('envía al backend solo id y cantidad (el precio lo calcula el servidor)', async () => {
    const post = spyOn(apiClient, 'post').and.callThrough();
    await orderService.checkout({ cart: [{ id: 1, quantity: 2, price: 1 }], coupon: 'LEVEL10', customer, address, payment: card });
    expect(post).toHaveBeenCalledWith('/orders/checkout', jasmine.objectContaining({ cart: [{ id: 1, quantity: 2 }], coupon: 'LEVEL10' }));
  });

  it('pago aprobado: guarda la orden en caché y recarga el stock desde la API', async () => {
    loginAs('user');
    const order = await orderService.checkout({ cart: [{ id: 1, quantity: 2 }], customer, address, payment: card });
    expect(order.status).toBe('pagada');
    expect(order.total).toBe(119980);
    expect(db.games.getById(1).stock).toBe(12);
    expect(orderService.byUser(2)[0].id).toBe(order.id);
  });

  it('pago rechazado: la orden queda rechazada y el stock no cambia', async () => {
    const order = await orderService.checkout({ cart: [{ id: 1, quantity: 1 }], customer, address, payment: { cardNumber: DECLINED_CARD } });
    expect(order.status).toBe('rechazada');
    expect(db.games.getById(1).stock).toBe(14);
  });

  it('reintento de pago reutiliza la misma orden', async () => {
    const failed = await orderService.checkout({ cart: [{ id: 1, quantity: 1 }], customer, address, payment: { cardNumber: DECLINED_CARD } });
    const retried = await orderService.checkout({ cart: [{ id: 1, quantity: 1 }], customer, address, payment: card, retryOrderId: failed.id });
    expect(retried.id).toBe(failed.id);
    expect(retried.status).toBe('pagada');
  });

  it('una orden de invitado se puede volver a consultar con su código guardado', async () => {
    const order = await orderService.checkout({ cart: [{ id: 1, quantity: 1 }], customer, address, payment: card });
    db.orders.reset();
    expect((await orderService.fetch(order.id)).code).toBe(order.code);
  });

  it('el administrador cambia el estado de una orden', async () => {
    loginAs('admin');
    expect((await orderService.updateStatus(1, 'enviada')).status).toBe('enviada');
    expect(db.orders.getById(1).status).toBe('enviada');
    expect(fakeApi.requests.at(-1)).toEqual(jasmine.objectContaining({ method: 'PATCH', path: '/orders/1/status' }));
  });

  it('no permite pagar un carrito vacío', async () => {
    await expectAsync(orderService.checkout({ cart: [], customer, address, payment: card })).toBeRejectedWithError('El carrito está vacío.');
  });
});
