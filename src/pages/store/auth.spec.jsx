import { screen, fireEvent } from '@testing-library/react';
import { renderApp, fill, currentPath, until } from '../../test/helpers';
import * as fakeApi from '../../test/fakeApi';
import { authService } from '../../services/authService';
import { db } from '../../data/db';

describe('Login (estado del formulario y mocks)', () => {
  it('el estado del formulario cambia cuando el usuario escribe', () => {
    const { container } = renderApp('/login');
    const email = fill(container, 'email', 'user@game.com');
    const password = fill(container, 'password', '123456');
    expect(email.value).toBe('user@game.com');
    expect(password.value).toBe('123456');
  });

  it('muestra errores de validación y no llama al servicio si el formulario es inválido', () => {
    const login = spyOn(authService, 'login');
    const { container } = renderApp('/login');
    fill(container, 'email', 'correo-malo');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(screen.getByText('Ingresa un correo válido.')).toBeTruthy();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });

  it('el error de validación desaparece cuando se corrige el campo', () => {
    const { container } = renderApp('/login');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(screen.getByText('El correo es obligatorio.')).toBeTruthy();
    fill(container, 'email', 'a');
    expect(screen.queryByText('El correo es obligatorio.')).toBeNull();
  });

  it('muestra el mensaje de error que devuelve el servicio (mock que rechaza la promesa)', async () => {
    spyOn(authService, 'login').and.returnValue(Promise.reject(new Error('Correo o contraseña incorrectos.')));
    const { container } = renderApp('/login');
    expect(screen.queryByRole('alert')).toBeNull();
    fill(container, 'email', 'user@game.com');
    fill(container, 'password', 'incorrecta');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Correo o contraseña incorrectos.');
  });

  it('con credenciales válidas redirige al admin según el rol (mock que resuelve)', async () => {
    const login = spyOn(authService, 'login').and.returnValue(Promise.resolve({ id: 1, name: 'Admin', lastName: 'X', email: 'admin@game.com', role: 'admin' }));
    const { container } = renderApp('/login');
    fill(container, 'email', 'admin@game.com');
    fill(container, 'password', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(login).toHaveBeenCalledOnceWith('admin@game.com', '123456');
    await until(() => currentPath(screen) === '/admin');
    expect(currentPath(screen)).toBe('/admin');
  });

  it('login real contra la API: guarda el JWT y carga los datos del administrador', async () => {
    const { container } = renderApp('/login');
    fill(container, 'email', 'admin@game.com');
    fill(container, 'password', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('navigation', { name: 'Administración' });
    expect(JSON.parse(localStorage.getItem('lv_session')).accessToken).toBe('token-1');
    expect(db.users.getAll().length).toBe(2);
    expect(fakeApi.requests.map(r => `${r.method} ${r.path}`)).toContain('POST /auth/login');
  });
});

describe('Registro de usuario', () => {
  const fillValid = container => {
    fill(container, 'name', 'Ana');
    fill(container, 'lastName', 'Pérez');
    fill(container, 'email', 'ana@mail.cl');
    fill(container, 'password', 'secreto1');
    fill(container, 'confirmPassword', 'secreto1');
    fill(container, 'region', 'Biobío');
    fill(container, 'comuna', 'Concepción');
    fireEvent.click(container.querySelector('[name="terms"]'));
  };

  it('valida contraseñas distintas y términos no aceptados', () => {
    const { container } = renderApp('/registro');
    fill(container, 'password', 'secreto1');
    fill(container, 'confirmPassword', 'otro');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeTruthy();
    expect(screen.getByText('Debes aceptar los términos.')).toBeTruthy();
  });

  it('la lista de comunas depende de la región seleccionada', () => {
    const { container } = renderApp('/registro');
    const comuna = container.querySelector('[name="comuna"]');
    expect(comuna.disabled).toBeTrue();
    fill(container, 'region', 'Valparaíso');
    expect(comuna.disabled).toBeFalse();
    expect([...comuna.options].map(o => o.value)).toContain('Viña del Mar');
  });

  it('crea la cuenta en la API, inicia sesión y vuelve al inicio', async () => {
    const { container } = renderApp('/registro');
    fillValid(container);
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await until(() => currentPath(screen) === '/');
    expect(screen.getByRole('button', { name: /Ana/ })).toBeTruthy();
    expect(fakeApi.findUser('ana@mail.cl').role).toBe('usuario');
  });

  it('muestra error si el correo ya existe', async () => {
    const { container } = renderApp('/registro');
    fillValid(container);
    fill(container, 'email', 'user@game.com');
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect((await screen.findByRole('alert')).textContent).toContain('ya está registrado');
  });
});
