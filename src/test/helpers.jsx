// Utilidades compartidas por las pruebas.
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AppProviders, AppRoutes, ROUTER_FUTURE } from '../App';
import { session } from '../services/apiClient';
import * as fakeApi from './fakeApi';

/** Muestra la ruta actual para verificar navegaciones. */
export function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}{location.search}</div>;
}

/** Deja una sesión iniciada (tokens del servidor falso) y carga los datos de ese rol, como tras un login real. */
export function loginAs(as) {
  const { password, ...user } = fakeApi.findUser(as === 'admin' ? 'admin@game.com' : 'user@game.com');
  session.set({ accessToken: fakeApi.tokenFor(user), refreshToken: `refresh-${user.id}`, user });
  fakeApi.getState().refresh[`refresh-${user.id}`] = user.id;
  fakeApi.hydrate(user);
  return user;
}

/** Renderiza la aplicación completa en una ruta, opcionalmente con sesión iniciada. */
export function renderApp(route = '/', { as } = {}) {
  if (as) loginAs(as);
  return render(
    <MemoryRouter initialEntries={[route]} future={ROUTER_FUTURE}>
      <AppProviders>
        <AppRoutes />
        <LocationDisplay />
      </AppProviders>
    </MemoryRouter>
  );
}

/** Renderiza un componente suelto dentro de los providers y del router. */
export function renderWithProviders(ui, { route = '/', path = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]} future={ROUTER_FUTURE}>
      <AppProviders>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="*" element={<div />} />
        </Routes>
        <LocationDisplay />
      </AppProviders>
    </MemoryRouter>
  );
}

/** Escribe en un campo por su atributo name (simula al usuario tipeando). */
export function fill(container, name, value) {
  const field = container.querySelector(`[name="${name}"]`);
  if (!field) throw new Error(`No existe el campo ${name}`);
  fireEvent.change(field, { target: { value } });
  return field;
}

export const currentPath = screen => screen.getByTestId('location').textContent;

/** Renderiza una ruta del panel admin (cargado con React.lazy) y espera a que termine de cargar. */
export async function renderAdmin(route = '/admin') {
  const result = renderApp(route, { as: 'admin' });
  await screen.findByRole('navigation', { name: 'Administración' });
  return result;
}

/**
 * Espera a que se cumpla una condición (por ejemplo, que termine una llamada a la API).
 * Necesario con Jasmine: su expect no lanza excepción, así que waitFor(() => expect(...)) no esperaría.
 */
export function until(condition, timeout = 2000) {
  return waitFor(() => {
    if (!condition()) throw new Error('La condición no se cumplió a tiempo');
  }, { timeout });
}
