# tu-sticker-frontend

Aplicación web de **Tu Sticker**: tienda en línea para clientes y panel de administración para gestionar productos, categorías, pedidos, usuarios y finanzas.

Está construida con **Angular 22** (componentes standalone), TypeScript y SCSS, y consume la API REST de [`tu-sticker-api`](../tu-sticker-api/README.md).

## Requisitos

- Node.js compatible con Angular 22 (se recomienda la versión LTS más reciente).
- npm 11 (el proyecto declara `npm@11.17.0` en `packageManager`).
- La API `tu-sticker-api` en ejecución.

## Instalación

```bash
npm install
```

## Configuración

La URL de la API se define en [`src/environments/environment.ts`](src/environments/environment.ts):

```ts
export const environment = {
    production: true,
    apiUrl: 'http://localhost:3000/api/v1',
};
```

> El puerto coincide con el que usa la API por defecto (`3000`). Si cambias `PORT` en el `.env` de la API, actualiza también `apiUrl`.

Actualmente `angular.json` no define `fileReplacements`, así que siempre se usa `environment.ts`, en desarrollo y en producción. El archivo `environment.development.ts` existe, pero no se aplica hasta que se configure el reemplazo en la configuración `development`.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm start` | Servidor de desarrollo en `http://localhost:4200` con recarga automática. |
| `npm run build` | Build de producción en `dist/`. |
| `npm run watch` | Build en modo desarrollo, recompilando ante cambios. |
| `npm test` | Pruebas unitarias con [Vitest](https://vitest.dev/). |

El formato de código se gestiona con Prettier (`.prettierrc`: comillas simples, ancho de 100 caracteres):

```bash
npx prettier --write "src/**/*.{ts,html,scss}"
```

## Estructura del proyecto

El código está organizado por funcionalidades (*features*). Cada una contiene sus componentes, modelos y servicios:

```text
src/
├── environments/            # Configuración por entorno (apiUrl)
├── styles.scss              # Estilos globales
└── app/
    ├── app.config.ts        # Providers: router, HttpClient e interceptor
    ├── app.routes.ts        # Definición de rutas
    ├── core/
    │   ├── auth/            # SessionService: token, usuario y carrito en localStorage
    │   ├── guards/          # authGuard y roleGuard
    │   └── interceptors/    # authInterceptor: añade JWT y X-Cart-Id
    ├── shared/
    │   └── components/      # Componentes reutilizables (site-header)
    └── features/
        ├── auth/            # Login y registro
        ├── shop/            # Inicio, listado y detalle de productos
        ├── cart/            # Carrito y checkout
        ├── orders/          # Pedidos del cliente
        ├── customers/       # Servicio y modelos de clientes
        └── admin/           # Panel de administración
            ├── dashboard/
            ├── products/
            ├── categories/
            ├── orders/
            ├── users/
            └── finance/
```

## Rutas

### Tienda (públicas)

| Ruta | Descripción |
| --- | --- |
| `/shop` | Página de inicio de la tienda (ruta por defecto). |
| `/products` | Catálogo de productos. |
| `/products/:slug` | Detalle de un producto. |
| `/cart` | Carrito de compras y checkout. |
| `/login` | Inicio de sesión. |
| `/register` | Registro de clientes. |

### Cliente autenticado

| Ruta | Descripción |
| --- | --- |
| `/orders` | Historial de pedidos del usuario. |

### Administración (rol `ADMIN`)

| Ruta | Descripción |
| --- | --- |
| `/admin` | Dashboard. |
| `/admin/products` | Listado de productos. |
| `/admin/products/new` | Crear producto. |
| `/admin/products/:slug` | Editar producto. |
| `/admin/categories` | Gestión de categorías. |
| `/admin/orders` | Listado de pedidos. |
| `/admin/orders/:id` | Detalle y edición de un pedido. |
| `/admin/users` | Listado de usuarios. |
| `/admin/users/new` | Crear usuario. |
| `/admin/users/:id` | Editar usuario. |
| `/admin/finance` | Movimientos financieros. |
| `/admin/finance/new` | Registrar movimiento. |
| `/admin/finance/:id/edit` | Editar movimiento. |

Las secciones de pedidos y finanzas del panel se cargan de forma diferida (*lazy loading*). Cualquier ruta desconocida redirige a `/shop`.

## Autenticación y sesión

- Al iniciar sesión, `SessionService` guarda en `localStorage` el token JWT (`tu-sticker-token`) y el usuario (`tu-sticker-user`).
- `authInterceptor` añade el encabezado `Authorization: Bearer <token>` a todas las peticiones cuando hay sesión.
- `authGuard` redirige a `/login` si no hay sesión activa.
- `roleGuard` revisa los roles definidos en `data.roles` de la ruta y redirige a `/shop` si el usuario no tiene permiso.
- Roles disponibles: `CUSTOMER`, `ADMIN`, `SALES`, `DESIGNER`, `PRODUCTION`.

> Los guards solo controlan la navegación en el cliente. La autorización real la aplica la API.

## Carrito y pagos

- El carrito funciona también para usuarios anónimos. La API devuelve un encabezado `X-Cart-Id`, que el interceptor guarda (`tu-sticker-cart-id`) y reenvía en las peticiones a `/cart`.
- En el checkout se crea el pedido y se ofrecen los métodos de pago que la API reporte como disponibles:
  - **Wompi**: redirige al Web Checkout de Wompi (requiere `WOMPI_ENABLED=true` en la API).
  - **Abono por WhatsApp**: alternativa cuando Wompi no está disponible.

## Desarrollo local

1. Levanta la API (ver [`tu-sticker-api/README.md`](../tu-sticker-api/README.md)) en el puerto que coincida con `apiUrl`.
2. En este directorio, ejecuta `npm install` y `npm start`.
3. Abre `http://localhost:4200`.
4. Para entrar al panel, inicia sesión con el administrador creado por el bootstrap de la API (`ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`).
