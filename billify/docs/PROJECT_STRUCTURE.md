# Estructura de proyecto recomendada

Esta base ya tiene una estructura mas clara sin duplicar paginas entre carpetas.

## Backend

```text
backend/
  app/
    core/
      config.py
      extensions.py
      supabase.py
    middleware/
    models/
    routes/
      auth_routes.py
      branches_routes.py
      companies_routes.py
      customers_routes.py
      invoices_routes.py
      products_routes.py
      users_routes.py
    services/
    utils/
```

### Regla sugerida

- Codigo nuevo del backend: `app/routes/`
- Configuracion, cliente Supabase compartido y extensiones: `app/core/`
- Ya no hay doble capa de rutas

## Frontend

```text
frontend/
  src/
    pages/
      auth/
      clientes/
      configuracion/
      dashboard/
      empresas/
      facturas/
      pagos/
      productos/
      reportes/
      usuarios/
    components/
      clientes/
      common/
      empresas/
      facturas/
    hooks/
    layouts/
    services/
    store/
    utils/
```

### Regla sugerida

- `pages/`: pantallas enrutables
- `components/`: piezas reutilizables, idealmente agrupadas por modulo
- No duplicar una misma pagina en `pages/` y otra carpeta distinta

## Compatibilidad

- Los imports viejos importantes del backend siguen funcionando.
- En frontend la ruta canonica actual para el modal de clientes es `components/clientes/ClienteModal.jsx`.
