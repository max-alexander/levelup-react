import { createCollection, db, loadData, subscribe, storage } from './db';
import { apiClient } from '../services/apiClient';
import * as fakeApi from '../test/fakeApi';
import { SEED_GAMES } from './seed';

describe('Capa de datos (caché de la API REST)', () => {
  it('loadData trae productos, categorías y reseñas desde la API', async () => {
    db.games.reset();
    await loadData(null);
    expect(db.games.getAll().length).toBe(SEED_GAMES.length);
    expect(db.orders.getAll()).toEqual([]);
    expect(fakeApi.requests.map(r => r.path)).toEqual(jasmine.arrayContaining(['/games', '/categories', '/reviews']));
  });

  it('loadData carga usuarios y órdenes solo para el administrador', async () => {
    const admin = await apiClient.post('/auth/login', { email: 'admin@game.com', password: '123456' });
    localStorage.setItem('lv_session', JSON.stringify(admin));
    await loadData(admin.user);
    expect(db.users.getAll().length).toBe(2);
    expect(fakeApi.requests.map(r => r.path)).toContain('/orders');
  });

  it('create hace POST y agrega a la caché el registro con el id que asignó el servidor', async () => {
    const post = spyOn(apiClient, 'post').and.returnValue(Promise.resolve({ id: 77, name: 'Nuevo' }));
    const items = createCollection('test_items', '/items');
    const created = await items.create({ name: 'Nuevo' });
    expect(post).toHaveBeenCalledWith('/items', { name: 'Nuevo' });
    expect(created.id).toBe(77);
    expect(items.getById(77).name).toBe('Nuevo');
  });

  it('update envía el registro completo con los cambios (PUT) y actualiza la caché', async () => {
    const items = createCollection('test_items', '/items');
    items.set([{ id: 1, name: 'Uno', price: 10 }]);
    const put = spyOn(apiClient, 'put').and.callFake((path, body) => Promise.resolve(body));
    await items.update(1, { price: 20 });
    expect(put).toHaveBeenCalledWith('/items/1', { id: 1, name: 'Uno', price: 20 });
    expect(items.getById(1).price).toBe(20);
  });

  it('remove hace DELETE y quita el registro; si la API falla, la caché no cambia', async () => {
    const items = createCollection('test_items', '/items');
    items.set([{ id: 1 }, { id: 2 }]);
    spyOn(apiClient, 'delete').and.returnValues(Promise.resolve(null), Promise.reject(new Error('Sin permisos')));
    await items.remove(1);
    expect(items.getAll()).toEqual([{ id: 2 }]);
    await expectAsync(items.remove(2)).toBeRejectedWithError('Sin permisos');
    expect(items.getAll()).toEqual([{ id: 2 }]);
  });

  it('devuelve copias: mutar el resultado no altera la caché', () => {
    const all = db.games.getAll();
    all[0].title = 'Mutado';
    expect(db.games.getById(1).title).not.toBe('Mutado');
    expect(db.games.getById(999)).toBeNull();
  });

  it('notifica a los suscriptores en cada cambio (actualización en tiempo real)', () => {
    const listener = jasmine.createSpy('listener');
    const items = createCollection('test_items', '/items');
    const unsubscribe = subscribe(listener);
    items.upsertLocal({ id: 1 });
    expect(listener).toHaveBeenCalledWith('test_items');
    unsubscribe();
    items.removeLocal(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('usa el valor por defecto si localStorage tiene JSON corrupto', () => {
    localStorage.setItem('corrupto', '{no-json');
    expect(storage.read('corrupto', 'fallback')).toBe('fallback');
  });
});
