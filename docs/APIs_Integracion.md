# Documento de APIs e Integración

**Proyecto:** LEVEL/UP — Tienda online de videojuegos\
**Asignatura:** DSY1104 Desarrollo Fullstack II — Evaluación Final Transversal\
**Equipo:** Max Quijada · Bastián Muñoz · Andrés Camilo Cruz\
**Repositorios:** frontend `levelup-react` · backend `levelup-backend`

---

## 1. Visión general

LEVEL/UP es una aplicación de dos componentes que se comunican por **REST con JSON**:

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React 18 + Vite + Bootstrap | Interfaz de la tienda y del panel admin. Llama a la API con `fetch`. |
| Backend | Spring Boot 3 + JPA + Spring Security | Reglas de negocio, persistencia, autenticación JWT y permisos por rol. |
| Base de datos | H2 (desarrollo) / MySQL 8 (producción) | Productos, categorías, usuarios, órdenes, reseñas y refresh tokens. |

```
React (navegador)                          Spring Boot (puerto 8080)
┌──────────────────────────┐   HTTP/JSON   ┌───────────────────────────────────────┐
│ Páginas y componentes     │ ───────────▶ │ JwtAuthFilter ─▶ SecurityConfig (roles) │
│   ▲ useCollection          │              │ Controllers (/api/...)                  │
│ db.js (caché de la API)    │ ◀─────────── │ Services (reglas de negocio)            │
│ authService / orderService │              │ Repositories (Spring Data JPA)          │
│ apiClient (fetch + JWT)    │              │ Entidades ─▶ MySQL / H2                 │
└──────────────────────────┘              └───────────────────────────────────────┘
```

## 2. Documentación de la API (Swagger)

La API se documenta automáticamente con **springdoc-openapi**:

- Swagger UI: `http://localhost:8080/swagger-ui.html` (en AWS: `http://IP_PUBLICA/swagger-ui.html`)
- Especificación OpenAPI en JSON: `/v3/api-docs`

Los endpoints están agrupados por etiqueta (Autenticación, Productos, Categorías, Usuarios, Órdenes, Reseñas) y cada uno tiene resumen y descripción. Para probar los protegidos: ejecutar `POST /api/auth/login`, copiar el `accessToken` y pegarlo en **Authorize**.

## 3. Endpoints

URL base: `/api`. Todas las respuestas son JSON.

### 3.1 Autenticación

| Método | Ruta | Acceso | Cuerpo | Respuesta |
|---|---|---|---|---|
| POST | `/auth/login` | Público | `{ email, password }` | 200 `AuthResponse` · 401 credenciales inválidas |
| POST | `/auth/register` | Público | `{ name, lastName, email, password, region, comuna, street }` | 201 `AuthResponse` · 409 correo repetido |
| POST | `/auth/refresh` | Público | `{ refreshToken }` | 200 `AuthResponse` nuevo · 401 vencido o revocado |
| POST | `/auth/logout` | Público | `{ refreshToken }` | 204 |
| GET | `/auth/me` | Sesión | — | 200 `User` |
| PUT | `/auth/me` | Sesión | `{ name, lastName, email, address, password? }` | 200 `User` (no permite cambiar el rol) |

`AuthResponse`:

```json
{
  "accessToken": "eyJhbGciOiJIUzM4NCJ9...",
  "refreshToken": "1b0c...-...",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": { "id": 2, "name": "Usuario", "lastName": "Cliente", "email": "user@game.com", "role": "usuario", "address": { "...": "..." } }
}
```

### 3.2 Productos, categorías y reseñas

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/games` · `/games/{id}` · `/games/critical` | Público | Listar, ver y stock crítico (≤ 5) |
| POST · PUT · DELETE | `/games` · `/games/{id}` | Admin | Crear (201), actualizar (200), eliminar (204) |
| GET | `/categories` · `/categories/{id}` | Público | Listar y ver |
| POST · PUT · DELETE | `/categories` · `/categories/{id}` | Admin | CRUD. 409 si el nombre existe o si se intenta borrar una categoría con productos |
| GET | `/reviews?gameId=` | Público | Reseñas (opcionalmente de un juego) |
| POST | `/reviews` | Sesión | Publicar `{ gameId, rating (1-5), comment (10-300) }`. 409 si ya reseñó ese juego |
| DELETE | `/reviews/{id}` | Admin | Moderar |

Ejemplo de producto:

```json
{ "id": 1, "title": "God of War Ragnarök", "category": "Acción", "platform": "PlayStation",
  "price": 59990, "stock": 14, "rating": 4.8, "description": "...", "image": "/assets/games/1.jpg",
  "featured": true, "discount": 0, "source": "local" }
```

### 3.3 Usuarios (admin)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/users` · `/users/{id}` | Listar y ver (nunca se devuelve la contraseña) |
| GET | `/users/{id}/orders` | Historial de compras |
| POST | `/users` | Crear (contraseña obligatoria, se guarda con BCrypt) |
| PUT | `/users/{id}` | Actualizar (si la contraseña viene vacía, no se cambia) |
| DELETE | `/users/{id}` | Eliminar (400 si el admin intenta eliminarse a sí mismo) |

### 3.4 Órdenes

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/orders/checkout` | Público | Comprar como invitado o con sesión |
| GET | `/orders/mine` | Sesión | Mis compras |
| GET | `/orders/{id}` | Admin · dueño · invitado con `?code=` | Ver una orden |
| GET | `/orders` | Admin | Todas las órdenes |
| PATCH | `/orders/{id}/status` | Admin | `{ status }`: pendiente, pagada, rechazada, enviada, entregada, cancelada |
| DELETE | `/orders/{id}` | Admin | Eliminar |

Cuerpo del checkout. El precio **no** se envía: el backend lo toma de la BD y aplica la oferta y el cupón.

```json
{
  "cart": [{ "id": 13, "quantity": 2 }],
  "coupon": "LEVEL10",
  "customer": { "name": "Ana", "lastName": "Rojas", "email": "ana@duoc.cl" },
  "address": { "street": "Av. Siempre Viva 742", "apartment": "", "region": "Región Metropolitana", "comuna": "Ñuñoa", "notes": "" },
  "payment": { "cardNumber": "4111 1111 1111 1111" },
  "retryOrderId": null
}
```

Respuesta 201 con la orden (`status` = `pagada` o `rechazada`). 409 si no hay stock, 400 si faltan datos.

### 3.5 Formato de errores

Todos los errores tienen la misma forma (`GlobalExceptionHandler`), con un mensaje en español que el frontend muestra tal cual:

```json
{ "timestamp": "2026-12-10T01:47:57Z", "status": 400, "error": "Bad Request",
  "message": "El precio debe ser mayor a 0.", "path": "/api/games",
  "fields": { "price": "El precio debe ser mayor a 0.", "platform": "Plataforma no válida." } }
```

| Código | Cuándo |
|---|---|
| 400 | Validación (Bean Validation) o JSON mal formado |
| 401 | Sin token, token inválido o expirado, credenciales incorrectas |
| 403 | Con sesión pero sin el rol necesario |
| 404 | Recurso inexistente (o una orden ajena) |
| 409 | Conflicto: correo repetido, sin stock, categoría en uso, reseña duplicada |

## 4. Autenticación y autorización (JWT)

```
Login ──▶ POST /auth/login ──▶ { accessToken (15 min), refreshToken (7 días) } ──▶ localStorage "lv_session"
Cada petición ──▶ Authorization: Bearer accessToken ──▶ JwtAuthFilter verifica firma, emisor y expiración
                                                     └▶ deja ROLE_admin / ROLE_usuario en el SecurityContext
401 por token vencido ──▶ apiClient llama POST /auth/refresh ──▶ par nuevo (el refresh anterior se revoca) ──▶ reintenta
Refresh inválido ──▶ se borra la sesión y la interfaz vuelve a modo invitado
Logout ──▶ POST /auth/logout revoca el refresh token
```

- **Generación:** `JwtService` firma con HMAC-SHA (clave `JWT_SECRET` de al menos 256 bits, definida por variable de entorno en producción). El token incluye `sub` (id), `email`, `role`, `iss`, `iat` y `exp`.
- **Verificación:** se rechaza un token alterado, firmado con otra clave o expirado (probado en `UnitTests`).
- **Renovación:** los refresh tokens se guardan en la tabla `refresh_tokens` para poder revocarlos; cada uso entrega uno nuevo (rotación), así un token robado sirve una sola vez.
- **Contraseñas:** BCrypt; nunca se devuelven en la API.
- **Sesión persistente:** al recargar, `main.jsx` llama a `authService.restore()` (`GET /auth/me`); si el token venció se renueva automáticamente.
- **Restricción por rol:** en el backend (`SecurityConfig`: 401/403) y en el frontend (`ProtectedRoute` para `/admin` y `/mi-cuenta`). La regla que vale es la del backend: aunque alguien manipule el frontend, la API rechaza la operación.

## 5. Integración en el frontend

| Archivo | Rol en la integración |
|---|---|
| `src/config.js` | URL base de la API desde `VITE_API_URL` (`.env`). |
| `src/services/apiClient.js` | Envuelve `fetch`: headers JSON, `Authorization: Bearer`, conversión de errores en `ApiError` con el mensaje del backend, renovación automática del token (una sola vez aunque fallen varias peticiones a la vez) y aviso de sesión expirada. |
| `src/data/db.js` | Colecciones `games`, `categories`, `users`, `orders`, `reviews`. Cada una guarda la última respuesta de la API para leer de forma síncrona y ofrece `load` (GET), `create` (POST), `update` (PUT) y `remove` (DELETE). Al cambiar notifica a los componentes (`useCollection`). `loadData(user)` trae lo que corresponde al rol. |
| `src/services/authService.js` | Login, registro, logout, restaurar sesión y editar perfil. |
| `src/services/orderService.js` | Checkout (`POST /orders/checkout`), consulta de una orden y cambio de estado (`PATCH`). |
| `src/services/reviewService.js` | Valida en el cliente y publica con `POST /reviews`. |
| `src/context/AuthContext.jsx` | Estado de sesión de la UI; recarga los datos al iniciar o cerrar sesión. |
| `src/main.jsx` | Antes de mostrar la tienda: valida la sesión y carga los datos; si la API no responde muestra un mensaje con botón *Reintentar*. |

### Ejemplo: editar el stock de un producto (admin)

1. `ProductForm` valida el formulario y llama `await db.games.update(9, { stock: 40, ... })`.
2. `db.games.update` arma el registro completo y llama `apiClient.put('/games/9', body)`.
3. `apiClient` agrega `Authorization: Bearer <JWT>` y hace `fetch`.
4. En el backend, `JwtAuthFilter` reconoce al admin, `SecurityConfig` permite el PUT, `GameController` valida el DTO y `GameService` guarda con JPA.
5. La respuesta (200 con el producto) actualiza la caché, `useCollection` vuelve a renderizar la tienda y el admin, y la ficha se abre con el stock nuevo.

Si el backend responde con error (por ejemplo 403 o 400), el formulario muestra el mensaje en un `AlertMessage` y no navega.

### Configuración de CORS

En desarrollo el frontend corre en `http://localhost:5173` y la API en `http://localhost:8080`, por lo que el backend permite esos orígenes (`CORS_ORIGINS`). En AWS, Nginx sirve ambos en el mismo dominio (`/` y `/api`), así que no se necesita CORS.

## 6. Pruebas de la integración

| Nivel | Cómo | Resultado |
|---|---|---|
| Frontend | Jasmine + Karma con un servidor falso que implementa el mismo contrato de la API (`src/test/fakeApi.js`) | 144/144 |
| Backend | JUnit 5 + MockMvc contra la API real con H2 | 35/35 |
| API de punta a punta | Colección Postman ejecutada con Newman contra el backend levantado | 34/34 aserciones |
| Navegador real | Login admin, recarga con sesión activa, edición de stock y compra de un cliente (Playwright) | OK |

## 7. Cómo ejecutar todo en local

```bash
# Terminal 1 — backend
cd levelup-backend
mvn spring-boot:run                      # http://localhost:8080/swagger-ui.html

# Terminal 2 — frontend
cd levelup-react
cp .env.example .env                     # VITE_API_URL=http://localhost:8080/api
npm install
npm run dev                              # http://localhost:5173
```
