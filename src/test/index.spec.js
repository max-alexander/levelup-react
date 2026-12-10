// Punto de entrada de Karma: carga todas las specs (*.spec.js / *.spec.jsx) en un solo bundle.
// Antes de cada prueba se reinicia el servidor falso de la API y la caché de datos.
import { cleanup } from '@testing-library/react';
import { resetDatabase } from '../data/db';
import * as fakeApi from './fakeApi';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetDatabase();
  fakeApi.reset();
  fakeApi.install();
  fakeApi.hydrate(null);
});

afterEach(() => cleanup());

const context = import.meta.webpackContext('..', { recursive: true, regExp: /\.spec\.jsx?$/ });
context.keys().filter(key => !key.includes('test/index')).forEach(context);
