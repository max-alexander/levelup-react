import { authService } from './authService';
import { apiClient, session, onSessionExpired } from './apiClient';
import * as fakeApi from '../test/fakeApi';

describe('authService (JWT contra la API)', () => {
  it('inicia sesión: guarda access y refresh token, sin exponer la contraseña', async () => {
    const user = await authService.login('ADMIN@game.com', '123456');
    expect(user.role).toBe('admin');
    expect(user.password).toBeUndefined();
    expect(session.get().accessToken).toBe('token-1');
    expect(session.get().refreshToken).toMatch(/^refresh-1-/);
    expect(authService.currentUser().email).toBe('admin@game.com');
    expect(fakeApi.requests[0]).toEqual(jasmine.objectContaining({ method: 'POST', path: '/auth/login' }));
  });

  it('rechaza credenciales incorrectas con el mensaje de la API', async () => {
    await expectAsync(authService.login('admin@game.com', 'malo')).toBeRejectedWithError('Correo o contraseña incorrectos.');
    expect(authService.currentUser()).toBeNull();
  });

  it('registra usuarios nuevos como clientes y bloquea correos duplicados', async () => {
    const user = await authService.register({ name: 'Ana', lastName: 'Pérez', email: 'Ana@Mail.cl', password: '123456', region: 'Biobío', comuna: 'Concepción' });
    expect(user.role).toBe('usuario');
    expect(user.email).toBe('ana@mail.cl');
    await expectAsync(authService.register({ name: 'Otra', lastName: 'X', email: 'ana@mail.cl', password: '123456' })).toBeRejectedWithError(/ya está registrado/);
  });

  it('logout revoca el refresh token en la API y limpia la sesión', async () => {
    await authService.login('user@game.com', '123456');
    const refresh = session.get().refreshToken;
    await authService.logout();
    expect(authService.currentUser()).toBeNull();
    expect(fakeApi.getState().refresh[refresh]).toBeUndefined();
  });

  it('restore valida la sesión guardada con /auth/me y la borra si ya no es válida', async () => {
    await authService.login('user@game.com', '123456');
    expect((await authService.restore()).email).toBe('user@game.com');
    session.update({ accessToken: 'token-invalido', refreshToken: 'refresh-revocado' });
    expect(await authService.restore()).toBeNull();
    expect(session.get()).toBeNull();
  });

  it('updateProfile actualiza la sesión y respeta la validación del servidor', async () => {
    await authService.login('user@game.com', '123456');
    await expectAsync(authService.updateProfile(2, { email: 'admin@game.com' })).toBeRejectedWithError(/ya está registrado/);
    expect((await authService.updateProfile(2, { name: 'Nuevo' })).name).toBe('Nuevo');
    expect(authService.currentUser().name).toBe('Nuevo');
  });
});

describe('apiClient (renovación automática del token)', () => {
  it('ante un 401 renueva el access token con el refresh token y reintenta la petición', async () => {
    await authService.login('admin@game.com', '123456');
    const original = apiClient.transport;
    let calls = 0;
    // La primera petición a /users responde 401 (token expirado); después funciona normal.
    apiClient.transport = async req => (req.url.endsWith('/users') && calls++ === 0 ? { status: 401, data: { message: 'expirado' } } : original(req));
    const oldRefresh = session.get().refreshToken;
    const users = await apiClient.get('/users');
    expect(users.length).toBe(2);
    expect(session.get().refreshToken).not.toBe(oldRefresh); // rotación del refresh token
  });

  it('si la renovación falla, cierra la sesión y avisa a la interfaz', async () => {
    await authService.login('user@game.com', '123456');
    const expired = jasmine.createSpy('expired');
    const stop = onSessionExpired(expired);
    session.update({ accessToken: 'token-vencido', refreshToken: 'refresh-que-no-existe' });
    await expectAsync(apiClient.get('/orders/mine')).toBeRejected();
    expect(expired).toHaveBeenCalled();
    expect(session.get()).toBeNull();
    stop();
  });

  it('informa un error claro si no hay conexión con el servidor', async () => {
    apiClient.transport = () => Promise.reject(new TypeError('Failed to fetch'));
    await expectAsync(apiClient.get('/games')).toBeRejectedWithError(/No se pudo conectar/);
  });
});
