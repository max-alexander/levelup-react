import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/app.css';
import './styles/components.css';
import './styles/features.css';
import App, { ROUTER_FUTURE } from './App';
import { authService } from './services/authService';
import { loadData } from './data/db';
import { API_URL } from './config';

const root = createRoot(document.getElementById('root'));

function Splash({ error }) {
  return (
    <div className="page-loader" role="status" style={{ minHeight: '100vh' }}>
      {error ? (
        <div className="text-center px-3">
          <h2 className="h4">No se pudo conectar con la tienda</h2>
          <p className="text-secondary">{error}</p>
          <p className="small text-secondary">API: {API_URL}</p>
          <button type="button" className="btn btn-primary" onClick={start}>Reintentar</button>
        </div>
      ) : (
        <>
          <span className="spinner-border" aria-hidden="true" />
          <span>Cargando tienda…</span>
        </>
      )}
    </div>
  );
}

/** Antes de mostrar la tienda: valida la sesión guardada (JWT) y trae los datos desde la API. */
async function start() {
  root.render(<Splash />);
  try {
    const user = await authService.restore();
    await loadData(user);
    root.render(
      <StrictMode>
        <BrowserRouter future={ROUTER_FUTURE}>
          <App />
        </BrowserRouter>
      </StrictMode>
    );
  } catch (err) {
    root.render(<Splash error={err.message} />);
  }
}

start();
