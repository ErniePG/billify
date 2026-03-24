# Estructura de proyecto recomendada

Esta base ya tiene una estructura mas clara sin duplicar paginas entre carpetas.

## Backend

```text
backend/
  app/
    api/
      routes/
        auth.py
        branches.py
        companies.py
        customers.py
        invoices.py
        products.py
        users.py
    core/
      config.py
      extensions.py
      supabase.py
    middleware/
    models/
    routes/            # wrappers de compatibilidad
    services/
    utils/
```

### Regla sugerida

- Codigo nuevo de API: `app/api/routes/`
- Configuracion, clientes compartidos y extensiones: `app/core/`
- `app/routes/` queda solo como compatibilidad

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
- En frontend se dejo `Clientemodal.jsx` como wrapper hacia `ClienteModal.jsx` para no romper referencias viejas.
