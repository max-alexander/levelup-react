import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderAdmin, fill, currentPath, until } from '../../test/helpers';
import { db } from '../../data/db';
import { rawgService } from '../../services/rawgService';
import * as fakeApi from '../../test/fakeApi';

describe('Admin · Productos', () => {
  it('lista los productos y filtra por búsqueda', async () => {
    await renderAdmin('/admin/productos');
    expect(document.querySelectorAll('tbody tr').length).toBe(db.games.getAll().length);
    fireEvent.change(screen.getByLabelText('Buscar producto'), { target: { value: 'zelda' } });
    expect(document.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('crea un producto nuevo (CRUD: crear) y redirige a su ficha', async () => {
    const create = spyOn(db.games, 'create').and.callThrough();
    const { container } = await renderAdmin('/admin/productos/nuevo');
    fill(container, 'title', 'Hades');
    fill(container, 'category', 'Indie');
    fill(container, 'platform', 'Nintendo Switch');
    fill(container, 'price', '19990');
    fill(container, 'stock', '12');
    fill(container, 'rating', '4.9');
    fill(container, 'description', 'Escapa del inframundo en este roguelike de acción.');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));

    expect(create).toHaveBeenCalledWith(jasmine.objectContaining({ title: 'Hades', price: 19990, stock: 12 }));
    const created = await create.calls.mostRecent().returnValue;
    await until(() => currentPath(screen) === `/admin/productos/${created.id}`);
    expect(screen.getByRole('heading', { name: 'Hades' })).toBeTruthy();
    expect(currentPath(screen)).toBe(`/admin/productos/${created.id}`);
    expect(fakeApi.getState().games.some(game => game.id === created.id)).toBeTrue(); // quedó guardado en el servidor
  });

  it('no guarda si hay errores de validación', async () => {
    const create = spyOn(db.games, 'create');
    await renderAdmin('/admin/productos/nuevo');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByText('Selecciona una categoría válida.')).toBeTruthy();
  });

  it('impide duplicar un juego en la misma plataforma', async () => {
    const { container } = await renderAdmin('/admin/productos/nuevo');
    fill(container, 'title', 'halo infinite');
    fill(container, 'category', 'Shooter');
    fill(container, 'platform', 'Xbox');
    fill(container, 'price', '19990');
    fill(container, 'stock', '1');
    fill(container, 'description', 'Descripción suficientemente larga para validar.');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(screen.getByRole('alert').textContent).toContain('Ya existe ese juego');
  });

  it('edita un producto existente (CRUD: actualizar) con el formulario precargado', async () => {
    const { container } = await renderAdmin('/admin/productos/9/editar');
    expect(container.querySelector('[name="title"]').value).toBe('Gears 5');
    fill(container, 'stock', '40');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    await until(() => currentPath(screen) === '/admin/productos/9');
    expect(currentPath(screen)).toBe('/admin/productos/9');
    expect(db.games.getById(9).stock).toBe(40);
    expect(fakeApi.requests.at(-1)).toEqual(jasmine.objectContaining({ method: 'PUT', path: '/games/9' }));
  });

  it('elimina un producto tras confirmar (CRUD: eliminar)', async () => {
    await renderAdmin('/admin/productos');
    fireEvent.click(screen.getByLabelText('Eliminar Celeste'));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    await until(() => db.games.getById(16) === null);
    expect(db.games.getById(16)).toBeNull();
    expect(document.querySelector('tbody').textContent).not.toContain('Celeste');
  });

  it('el listado de críticos muestra solo productos con stock ≤ 5', async () => {
    await renderAdmin('/admin/productos/criticos');
    const critical = db.games.find(game => game.stock <= 5);
    expect(document.querySelectorAll('tbody tr').length).toBe(critical.length);
  });
});

describe('Admin · Categorías, usuarios y órdenes', () => {
  it('no permite eliminar una categoría en uso', async () => {
    await renderAdmin('/admin/categorias');
    expect(screen.getByLabelText('Eliminar Acción').disabled).toBeTrue();
  });

  it('renombrar una categoría actualiza sus productos', async () => {
    const rpgCount = db.games.find(game => game.category === 'RPG').length;
    const { container } = await renderAdmin('/admin/categorias/3/editar');
    fill(container, 'name', 'Rol');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar categoría' }));
    await until(() => currentPath(screen) === '/admin/categorias');
    expect(currentPath(screen)).toBe('/admin/categorias');
    expect(rpgCount).toBeGreaterThan(0);
    expect(db.games.find(game => game.category === 'Rol').length).toBe(rpgCount);
    expect(db.games.find(game => game.category === 'RPG').length).toBe(0);
  });

  it('crea un usuario y muestra su ficha con historial', async () => {
    const { container } = await renderAdmin('/admin/usuarios/nuevo');
    fill(container, 'name', 'Pedro');
    fill(container, 'lastName', 'Soto');
    fill(container, 'email', 'pedro@mail.cl');
    fill(container, 'password', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar usuario' }));
    expect(await screen.findByRole('heading', { name: 'Pedro Soto' })).toBeTruthy();
    expect(screen.getByText('Aún no hay compras registradas.')).toBeTruthy();
  });

  it('el administrador no puede eliminarse a sí mismo', async () => {
    await renderAdmin('/admin/usuarios');
    expect(screen.getByLabelText('Eliminar admin@game.com').disabled).toBeTrue();
    expect(screen.getByLabelText('Eliminar user@game.com').disabled).toBeFalse();
  });

  it('filtra órdenes por estado y abre la boleta', async () => {
    await renderAdmin('/admin/ordenes');
    fireEvent.change(screen.getByLabelText('Filtrar por estado'), { target: { value: 'rechazada' } });
    expect(screen.getByText('No hay órdenes registradas.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Filtrar por estado'), { target: { value: 'all' } });
    fireEvent.click(screen.getAllByRole('link', { name: 'Mostrar boleta' })[0]);
    expect(screen.getByRole('heading', { name: /Boleta LV-/ })).toBeTruthy();
  });

  it('cambia el estado de una orden desde la boleta (PATCH a la API)', async () => {
    await renderAdmin('/admin/ordenes/1');
    fireEvent.change(screen.getByLabelText('Cambiar estado'), { target: { value: 'enviada' } });
    await until(() => db.orders.getById(1).status === 'enviada');
    expect(fakeApi.getState().orders.find(order => order.id === 1).status).toBe('enviada');
    expect(await screen.findByText('Estado actualizado')).toBeTruthy();
  });

  it('reportes calculan las ventas pagadas', async () => {
    await renderAdmin('/admin/reportes');
    expect(screen.getByText('Ventas por plataforma')).toBeTruthy();
    expect(screen.getAllByText(/141\.962/).length).toBeGreaterThan(0);
  });
});

describe('Admin · Dashboard (sincronización RAWG mockeada)', () => {
  // Productos creados sin portada (los datos semilla ya traen imagen local).
  const setImage = (id, image) => { fakeApi.getState().games.find(game => game.id === id).image = image; };
  beforeEach(() => [1, 2].forEach(id => setImage(id, '')));

  it('con todas las portadas presentes el botón queda deshabilitado', async () => {
    setImage(1, '/assets/games/1.jpg');
    setImage(2, '/assets/games/2.jpg');
    await renderAdmin('/admin');
    expect(screen.getByRole('button', { name: /Portadas al día/ }).disabled).toBeTrue();
  });

  it('llama al servicio y notifica el resultado', async () => {
    const sync = spyOn(rawgService, 'syncCovers').and.returnValue(Promise.resolve({ updated: 2, failed: 0, total: 2 }));
    await renderAdmin('/admin');
    fireEvent.click(screen.getByRole('button', { name: /Sincronizar 2 portadas/ }));
    expect(sync).toHaveBeenCalled();
    expect(await screen.findByText('Catálogo sincronizado')).toBeTruthy();
    expect(screen.getByText('2 portadas actualizadas.')).toBeTruthy();
  });

  it('muestra un aviso si la API falla', async () => {
    spyOn(rawgService, 'syncCovers').and.returnValue(Promise.reject(new Error('offline')));
    await renderAdmin('/admin');
    fireEvent.click(screen.getByRole('button', { name: /Sincronizar/ }));
    expect(await screen.findByText('No se pudo sincronizar')).toBeTruthy();
  });
});
