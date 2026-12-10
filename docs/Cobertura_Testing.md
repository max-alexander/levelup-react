# Documento de cobertura de testing

**Proyecto:** LEVEL/UP — Tienda online de videojuegos (frontend React + backend Spring Boot)\
**Asignatura:** DSY1104 Desarrollo Fullstack II — Evaluación Final Transversal\
**Equipo:** Max Quijada · Bastián Muñoz · Andrés Camilo Cruz\
**Herramientas frontend:** Jasmine 5.5 · Karma 6.4 · Chrome Headless · babel-plugin-istanbul + karma-coverage · @testing-library/react\
**Herramientas backend:** JUnit 5 · Spring MockMvc · JaCoCo · Postman / Newman\
**Resultado:** frontend **144 de 144 pruebas exitosas** (91,2 % de líneas) · backend **35 de 35 pruebas exitosas** (96,5 % de líneas) · Postman **34 de 34 aserciones**

---

## 1. Objetivo y alcance

El objetivo es verificar la lógica y el comportamiento de los componentes del frontend React y de las capas que los sostienen: datos, servicios, contexto y utilidades. Se cubren las cinco categorías propuestas por el docente (renderizado, renderizado condicional, props, estado y eventos), más el uso de mocks y el análisis de cobertura.

**Dentro del alcance:** componentes reutilizables, páginas de la tienda y del panel admin, reducer del carrito, capa de datos conectada a la API (CRUD), cliente HTTP con JWT y renovación de token, servicios de autenticación, compra e integración con RAWG, validadores y utilidades. En el backend: endpoints REST, reglas de seguridad por rol, JWT, lógica de checkout y validaciones (sección 9).

**Fuera del alcance:** pruebas end-to-end en navegador real (Cypress o Playwright), pruebas visuales y de rendimiento, y `main.jsx` (solo monta la app).

---

## 2. Configuración del entorno de pruebas

| Archivo | Rol |
|---|---|
| `karma.conf.cjs` | Configura Karma: framework `jasmine`, navegador `ChromeHeadless`, bundle con `karma-webpack`, reporters `spec` (consola), `kjhtml` (HTML de Jasmine) y `coverage`, y umbrales mínimos de cobertura. |
| `src/test/index.spec.js` | Punto de entrada único: limpia `localStorage` y reinicia la BD antes de cada prueba (`beforeEach`), desmonta los componentes después (`afterEach(cleanup)`) y carga todos los `*.spec.js(x)` con `import.meta.webpackContext`. |
| `src/test/helpers.jsx` | `renderApp(ruta, { as })` renderiza la app completa en una ruta, con sesión de admin o de cliente si se pide; `fill()` simula escritura en un campo; `LocationDisplay` permite verificar la navegación. |

**Flujo de ejecución:**

```
npm test
  └─ Karma inicia ChromeHeadless
       └─ webpack + Babel (preset-react, preset-env) transpila JSX
            └─ babel-plugin-istanbul instrumenta el código fuente (no las specs)
                 └─ Jasmine ejecuta describe/it en orden fijo (random: false)
                      └─ karma-coverage genera coverage/html, coverage.txt y coverage-summary.json
```

**Umbrales configurados** (`coverageReporter.check.global`): statements 70%, branches 55%, functions 65%, lines 70%. Si la cobertura baja de estos valores, `npm test` falla.

**Pruebas asíncronas:** el panel admin se carga con `React.lazy`. En Karma, `LimitChunkCountPlugin` lo empaqueta en el mismo bundle, y el helper `renderAdmin()` espera con `await screen.findByRole(...)` a que termine de cargar antes de verificar.

**Aislamiento:** cada prueba parte de los datos semilla, porque `localStorage.clear()` y `resetDatabase()` se ejecutan en el `beforeEach` global. Los spies de Jasmine se restauran automáticamente al terminar cada `it`.

---

## 3. Estrategia: qué se prueba en cada capa

| Capa | Tipo de prueba | Archivo spec |
|---|---|---|
| Utilidades y validadores | Lógica pura (entrada → salida) | `utils/validators.spec.js`, `utils/catalog.spec.js` |
| Base de datos simulada | CRUD, persistencia y suscripción | `data/db.spec.js` |
| Estado del carrito | Reducer puro e inmutabilidad | `context/cartReducer.spec.js` |
| Servicios | Reglas de negocio con mocks | `services/*.spec.js` |
| Componentes comunes | Render, props, condicional y eventos | `components/common/common.spec.jsx` |
| Componentes de tienda | Render de listas, props y eventos | `components/store/store.spec.jsx` |
| Navegación | Rutas protegidas y navbar | `components/layout/navigation.spec.jsx` |
| Páginas de la tienda | Estado de formularios y flujos | `pages/store/auth.spec.jsx`, `shopping.spec.jsx`, `content.spec.jsx` |
| Panel admin | CRUD desde la UI y mocks de API | `pages/admin/admin.spec.jsx` |
| Reseñas | Lógica, componentes e integración | `components/store/reviews.spec.jsx` |
| Buscador, precio y tema | Sugerencias, teclado y Context | `components/layout/search-theme.spec.jsx` |

---

## 4. Matriz: categorías del docente → pruebas que las cubren

### 4.1 Pruebas de renderizado
| Requisito | Prueba (describe › it) |
|--------------|------------------------------|
| Renderizado correcto con los datos dados | GameCard › *renderiza los datos del juego recibido por props* |
| **Tarea:** la lista renderiza todos los elementos | GameList › *renderiza una tarjeta por cada elemento del conjunto de datos* (48 de 48) |
| | Catálogo › *pagina los productos y permite cambiar de página* |
| | Vistas de contenido › *el blog lista todos los artículos y abre su detalle* |

### 4.2 Renderizado condicional
| Requisito | Prueba |
|--------------|------------------------------|
| **Tarea:** el mensaje de error solo aparece si hay error | AlertMessage › *no renderiza nada cuando no hay error* / *muestra el mensaje solo cuando hay un error* |
| | Login › *muestra el mensaje de error que devuelve el servicio* (antes del submit no hay alerta) |
| Otros | GameList › *muestra un estado vacío*; Pagination › *no se muestra con una sola página*; ConfirmModal › *se oculta con show=false*; GameImage › *usa placeholder si la imagen falla*; Navegación › *el admin ve el acceso al panel* |

### 4.3 Pruebas de props
| Requisito | Prueba |
|--------------|------------------------------|
| **Tarea:** el botón recibe la etiqueta y onClick | Button › *recibe la etiqueta y ejecuta la función onClick* / *aplica variante y no dispara onClick cuando está deshabilitado* |
| El componente usa sus props | GameCard › *muestra precio tachado y badge en oferta*, *deshabilita la compra sin stock*, *el botón de favorito refleja el estado*; GameList › *cambia a vista de lista según la prop layout*; FormField › *asocia label e input y muestra el error* |

### 4.4 Pruebas de estado (state)
| Requisito | Prueba |
|--------------|------------------------------|
| **Tarea:** el estado del formulario cambia al escribir | Login › *el estado del formulario cambia cuando el usuario escribe*; Login › *el error desaparece cuando se corrige el campo* |
| Estado derivado | Registro › *la lista de comunas depende de la región*; Checkout › *aplica máscaras a la tarjeta* |
| Estado global (reducer) | cartReducer: 6 pruebas (agregar, límite de stock, setQuantity, cupón, inmutabilidad, clear) |
| Estado persistido | Checkout › *autocompleta los datos si hay sesión*; Favoritos › *marcar un favorito lo muestra en la vista* |

### 4.5 Pruebas de eventos
| Requisito | Prueba |
|--------------|------------------------------|
| **Tarea:** un clic cambia el estado o ejecuta una función | GameCard › *al hacer clic en "Agregar al carrito" ejecuta onAddToCart*; Navegación › *el contador del carrito se actualiza al agregar un producto*; Carrito › *suma, resta, aplica cupón y recalcula el total* |
| Eventos de formularios | CatalogFilters › *emite los filtros actualizados al escribir y seleccionar*; Contacto › *valida y confirma el envío*; Admin › *crea / edita / elimina un producto* |
| Eventos de navegación | Navegación › *el buscador navega al catálogo*, *cerrar sesión*; Pago con error › *volver a realizar el pago* |

### 4.6 Pruebas de las mejoras sobre la propuesta base
| Mejora | Pruebas |
|--------------|------------------------------|
| Checkout por pasos | *no avanza si los campos del paso son inválidos* (y no muestra errores de pasos siguientes); *vuelve atrás sin perder lo escrito y salta a un paso completado*; *reintentar abre directo el paso de pago* |
| Reseñas | reviewService: *promedio y distribución*, *valida estrellas y largo*, *impide reseñar dos veces*; StarRatingInput: *clic*, *flechas del teclado*, *hover*; ReviewForm: *valida antes de enviar y llama a onSubmit*; integración: *el promedio se actualiza en vivo*; admin: *modera una reseña* |
| Buscador con sugerencias | suggestGames: *prioriza títulos que empiezan con el texto*; SearchBox: *muestra sugerencias y Esc las cierra*, *flechas + Enter abren el detalle*, *ver todos los resultados* |
| Filtro de precio | *filtra por rango usando el precio con descuento*; *el catálogo filtra desde el selector* |
| Tema y carga diferida | ThemeContext: *aplica el tema guardado y alterna*, *oscuro por defecto*; *el panel se carga con React.lazy* (todas las pruebas de admin esperan su carga) |

---

## 5. Uso de mocks

| Dependencia reemplazada | Técnica de Jasmine | Para qué |
|----------|--------------|--------------------|
| **API REST completa** (`apiClient.transport`) | Servidor falso en memoria (`src/test/fakeApi.js`) que implementa las mismas rutas, códigos HTTP y mensajes que el backend | Probar login, CRUD, checkout (tarjeta aprobada o `4000 0000 0000 0002` rechazada), permisos 401/403 y reintento de pago sin levantar el backend. Registra cada petición para verificar qué llamó el frontend. |
| `apiClient.post` / `put` / `delete` | `spyOn(...).and.callThrough()`, `.and.returnValue(Promise)` | Verificar que el frontend envía al backend solo `id` y `cantidad` en el checkout, y el registro completo en un PUT. |
| `apiClient.transport` con 401 | `apiClient.transport = async req => ...` | Simular un JWT expirado y comprobar que se renueva con el refresh token y se reintenta la petición. |
| `window.fetch` (API RAWG) | `spyOn(window, 'fetch').and.returnValue(Promise)` y `jasmine.createSpy().and.callFake(...)` | Simular respuestas OK, errores HTTP 500, red caída y resultados vacíos. |
| `rawgService.syncCovers` | `spyOn(...).and.returnValue(Promise.resolve/reject)` | Probar la notificación del Dashboard en los casos de éxito y de error. |
| `authService.login` | `.and.returnValue(Promise.resolve/reject)` | Probar el mensaje de error y la redirección por rol sin credenciales reales. |
| `db.games.create` | `spyOn(...).and.callThrough()` | Verificar los argumentos con que el formulario llama al CRUD. |
| Callbacks (onClick, onChange…) | `jasmine.createSpy()` | Verificar que el componente emite el evento con los argumentos correctos. |

Los servicios se exportan como **objetos** (`authService`, `apiClient`, `rawgService`) y no como funciones sueltas. Así `spyOn` puede reemplazar sus métodos: los exports de un módulo ES no se pueden redefinir, pero las propiedades de un objeto sí.

---

## 6. Resultados

### 6.1 Ejecución
```
Chrome Headless 158.0.0.0 (Linux 0.0.0): Executed 144 of 144 SUCCESS (2.1 secs)
TOTAL: 144 SUCCESS
```
El log completo está en `docs/evidencias/karma-run.txt`.

### 6.2 Cobertura global

| Métrica | Cubierto | Total | % | Umbral |
|---|---|---|---|---|
| Statements | 1252 | 1396 | **89,68%** | 70% ✔ |
| Branches | 822 | 994 | **82,70%** | 55% ✔ |
| Functions | 463 | 539 | **85,90%** | 65% ✔ |
| Lines | 1052 | 1153 | **91,24%** | 70% ✔ |

### 6.3 Cobertura por módulo (statements / branches / lines)

| Módulo | Stmts | Branch | Lines | Comentario |
|---|---|---|---|---|
| `src/hooks` | 97,1% | 100% | 100% | `useCollection` y `useForm`, cubiertos de forma indirecta por las páginas. |
| `src/services` | 93,2% | 84,7% | 94,2% | Cliente HTTP (JWT y renovación), compra, auth y RAWG. |
| `src/data` | 98,6% | 82,6% | 98,3% | Caché de la API: carga por rol, CRUD (POST/PUT/DELETE) y suscripción. |
| `src/components/common` | 97,1% | 94,6% | 96,6% | Componentes reutilizables. |
| `src/utils` | 98,5% | 85,3% | 98,3% | Validadores y catálogo. |
| `src/context` | 94,2% | 79,3% | 97,8% | Reducer y providers. |
| `src/components/layout` | 84,6% | 75,0% | 87,1% | Navbar y layout. |
| `src/pages/store` | 90,3% | 80,7% | 90,6% | Flujos de compra, auth y contenido. |
| `src/components/store` | 90,8% | 84,9% | 90,6% | — |
| `src/pages/admin` | 82,1% | 72,1% | 86,3% | CRUD admin. |
| `src/components/admin` | 57,1% | 75,0% | 70,0% | Menú móvil del sidebar y botón de logout sin pruebas. |

El detalle por archivo está en `docs/evidencias/coverage.txt`; el reporte HTML navegable se genera en `coverage/html/index.html`.

---

## 7. Análisis de resultados

**Fortalezas**

- La lógica de negocio crítica (precios con oferta, cupón, stock, pago aprobado/rechazado/reintento y CRUD) supera el 95% de cobertura.
- Los flujos completos de usuario (registro → login → carrito → checkout → pago) se prueban integrados con el router y los Context reales. Solo se reemplazan las dependencias externas.
- Cada prueba es independiente: el servidor falso se reinicia con los datos semilla antes de cada prueba.
- La integración con la API se prueba en dos niveles: el frontend contra un servidor falso con el mismo contrato, y el backend real con MockMvc y Postman.

**Brechas identificadas y justificación**

| Archivo | Líneas sin cubrir | Motivo / acción propuesta |
|----------|------------|------------------------------|
| `AdminLayout.jsx` (57%) | Toggle del menú móvil y logout del sidebar | Comportamiento visual en móvil. Propuesta: agregar una prueba de clic en el toggle y en "Cerrar sesión". |
| `SearchBox.jsx` (83%) | Navegación con flecha hacia arriba y Esc con el campo vacío | Propuesta: pruebas de teclado adicionales. |
| `GameGrid.jsx` (59%) | Aviso de "Stock máximo" desde la tarjeta | El límite de stock está probado en el reducer y en el detalle, pero no el toast desde el grid. |
| `Products.jsx` (61%) | `ProductReports` y la ficha de un producto inexistente | Vistas de solo lectura. Propuesta: prueba de render del reporte. |
| `Users.jsx` / `Categories.jsx` admin (74–77%) | Ramas de error (correo o nombre duplicado) | Propuesta: pruebas de validación de duplicados. |
| `PaymentResult.jsx` (70%) | Botones imprimir y enviar boleta | Usan `window.print` y un toast; se pueden cubrir con `spyOn(window, 'print')`. |

**Hallazgo 1, un bug que las pruebas sí detectaron:** al ampliar el catálogo a 48 juegos con portadas incluidas en el proyecto (`/assets/games/{id}.jpg`), la prueba *"edita un producto existente"* falló. El validador de imagen del formulario solo aceptaba URLs `http(s)`, así que **ningún producto existente se podía editar**. Se agregó `isLocalAsset()` al validador y una prueba de regresión. Este caso muestra el valor de tener pruebas de los flujos completos.

**Hallazgo 2, un bug que las pruebas no detectaron:** al activar los *future flags* de React Router se olvidó importar `ROUTER_FUTURE` en `main.jsx`. Las 111 pruebas seguían pasando porque `main.jsx` no se prueba (solo monta la app), pero el build quedaba en blanco. Se detectó al revisar la app en Chrome y se corrigió. Conclusión: las pruebas unitarias no reemplazan una verificación manual o *smoke test* del build. Como mejora se propone una prueba de humo que monte `main.jsx`.

**Conclusión:** la cobertura supera holgadamente los umbrales definidos (90% de statements frente al 70% exigido). Las brechas restantes están en elementos visuales secundarios del panel admin, no en la lógica de negocio.

---

## 8. Cómo reproducir (frontend)

```bash
npm install
npm test             # ejecuta una vez, muestra el resumen y genera coverage/
npm run test:watch   # modo observación; abrir http://localhost:9876 para ver el reporte de Jasmine
```

---

## 9. Pruebas del backend (Spring Boot)

### 9.1 Estrategia

| Tipo | Herramienta | Qué verifica |
|---|---|---|
| Unitarias | JUnit 5 + AssertJ (`UnitTests`) | Pasarela de pago, generación de JWT con rol, rechazo de JWT alterado, firmado con otra clave o expirado, precio final con descuento. |
| Integración | `@SpringBootTest` + MockMvc + H2 en memoria | Cada endpoint con la seguridad real: login, registro, refresh con rotación, logout, 401/403 por rol, CRUD de productos, categorías y usuarios, checkout aprobado/rechazado/sin stock, órdenes de invitado, reseñas y Swagger. Cada prueba corre en una transacción que se revierte. |
| API manual/automática | Postman + Newman | 29 peticiones con 34 aserciones en orden de uso real (`docs/LEVELUP_API.postman_collection.json` del backend). |

### 9.2 Resultados

```
Tests run: 35, Failures: 0, Errors: 0, Skipped: 0
```

| Métrica JaCoCo | Cubierto | Total | % |
|---|---|---|---|
| Instrucciones | 2894 | 3090 | **93,7%** |
| Líneas | 388 | 402 | **96,5%** |
| Ramas | 88 | 128 | **68,8%** |
| Métodos | 148 | 171 | **86,5%** |

La cobertura de ramas es menor porque los métodos generados por Lombok (`equals`, `hashCode`, builders) cuentan ramas que no tienen lógica propia del proyecto.

### 9.3 Cómo reproducir

```bash
cd levelup-backend
mvn test                       # reporte en target/site/jacoco/index.html
mvn spring-boot:run            # en otra terminal:
npx newman run docs/LEVELUP_API.postman_collection.json
```
