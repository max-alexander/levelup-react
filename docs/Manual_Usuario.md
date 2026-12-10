# Manual de usuario — LEVEL/UP

**Proyecto:** LEVEL/UP — Tienda online de videojuegos\
**Asignatura:** DSY1104 Desarrollo Fullstack II — Evaluación Final Transversal\
**Equipo:** Max Quijada · Bastián Muñoz · Andrés Camilo Cruz

---

## 1. ¿Qué es LEVEL/UP?

Una tienda online de videojuegos para PlayStation, Xbox y Nintendo Switch. Los visitantes pueden ver el catálogo y comprar; los clientes registrados además guardan su perfil y su historial; los administradores gestionan productos, categorías, usuarios, órdenes y reseñas.

## 2. Acceso

| Perfil | Correo | Contraseña |
|---|---|---|
| Administrador | admin@game.com | 123456 |
| Cliente | user@game.com | 123456 |

- **Iniciar sesión:** botón *Iniciar sesión* del menú superior. Un administrador entra directo al panel `/admin`.
- **Crear cuenta:** en *Iniciar sesión* → *Regístrate*. Completa nombre, apellidos, correo, contraseña (dos veces), región, comuna y acepta los términos.
- **Mantener la sesión:** al recargar la página la sesión sigue abierta. Si pasan más de 7 días sin usar la tienda, se pedirá iniciar sesión de nuevo.
- **Cerrar sesión:** menú con tu nombre → *Cerrar sesión* (en el panel admin, botón rojo del menú lateral).

## 3. Comprar en la tienda

1. **Buscar un juego:** usa el buscador del menú (muestra sugerencias desde 2 letras) o entra a *Productos* y filtra por plataforma, categoría, precio u orden. En *Ofertas* están los juegos con descuento.
2. **Ver el detalle:** haz clic en un juego para ver precio, stock, descripción, reseñas y juegos relacionados. Elige la cantidad y presiona *Agregar al carrito*. El corazón lo guarda en *Favoritos*.
3. **Carrito:** cambia cantidades, elimina productos o aplica el cupón **LEVEL10** (10 % de descuento). Presiona *Comprar ahora*.
4. **Checkout en 3 pasos:**
   - *Datos:* nombre, apellidos y correo (se autocompletan si iniciaste sesión).
   - *Envío:* dirección, región y comuna.
   - *Pago:* titular, número de tarjeta (16 dígitos), vencimiento y CVV. Presiona *Pagar ahora*.
5. **Resultado:**
   - Pago aprobado: se muestra "Se ha realizado la compra" con el detalle y el número de orden. El carrito se vacía.
   - Pago rechazado: se muestra "No se pudo realizar el pago". Con *Volver a realizar el pago* vuelves al paso de pago con los datos guardados.

> Tarjetas de prueba: cualquier número válido de 16 dígitos (por ejemplo `4111 1111 1111 1111`) se aprueba; `4000 0000 0000 0002` siempre se rechaza.

## 4. Mi cuenta (cliente)

Menú con tu nombre → *Mi cuenta*:

- Editar nombre, apellidos, correo y dirección → *Guardar cambios*.
- Ver el historial de compras con su estado (Pagada, Enviada, Entregada…).

**Reseñas:** en el detalle de un juego, elige de 1 a 5 estrellas, escribe un comentario (10 a 300 caracteres) y presiona *Publicar reseña*. Solo se permite una reseña por juego.

## 5. Panel de administración

Entra con la cuenta de administrador. El menú lateral tiene:

| Sección | Qué puedes hacer |
|---|---|
| Dashboard | Ver ventas, inventario, usuarios y accesos rápidos. *Sincronizar portadas* busca imágenes en RAWG para productos creados sin imagen. |
| Órdenes | Filtrar por estado, abrir la boleta, imprimirla y **cambiar el estado** (enviada, entregada, cancelada…). |
| Productos | Buscar, crear (*Nuevo producto*), ver, editar y eliminar. *Críticos* lista los productos con 5 o menos unidades; *Reportes* muestra unidades vendidas y valor del stock. |
| Categorías | Crear, editar y eliminar. Una categoría con productos no se puede eliminar. Al renombrarla, sus productos se actualizan solos. |
| Usuarios | Crear, editar (incluido el rol), eliminar y ver el historial de compras de cada usuario. No puedes eliminar tu propia cuenta. |
| Reseñas | Filtrar por calificación y eliminar reseñas inapropiadas. |
| Reportes | Ventas totales, ticket promedio y ventas por plataforma, categoría y mes. |
| Perfil | Editar tus datos. |

Todos los cambios se guardan en la base de datos del servidor y se ven de inmediato en la tienda.

## 6. Mensajes frecuentes

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| "Correo o contraseña incorrectos." | Las credenciales no coinciden. | Revisa el correo y la contraseña. |
| "El correo ya está registrado." | Ya existe una cuenta con ese correo. | Inicia sesión o usa otro correo. |
| "X no tiene stock suficiente" | Alguien compró antes que tú. | Reduce la cantidad en el carrito. |
| "No se pudo conectar con la tienda" | El servidor no responde. | Espera un momento y presiona *Reintentar*. |
| "No tienes permisos para esta acción." | Tu cuenta no es de administrador. | Inicia sesión con una cuenta admin. |

## 7. Requisitos

- Navegador actualizado (Chrome, Edge, Firefox o Safari). Funciona en celular, tablet y computador.
- Conexión con el servidor de la tienda (en local: backend en `http://localhost:8080`).
