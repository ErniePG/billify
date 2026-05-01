# Entregable de Base de Datos - Billify

## Archivos recomendados para entregar

- Script SQL consolidado:
  - [deliverable_complete_schema.sql](/C:/Users/PC/Desktop/all/5TO/TALLER/proyectos/billify/billify/docs/sql/deliverable_complete_schema.sql)
- Scripts incrementales originales del proyecto:
  - [docs/sql](/C:/Users/PC/Desktop/all/5TO/TALLER/proyectos/billify/billify/docs/sql)

## Backup

El backup real no puede generarse desde el repositorio porque depende de tu instancia activa de Supabase.

Para obtenerlo correctamente:

1. Entra a Supabase.
2. Ve a `Project Settings > Database`.
3. Exporta un backup SQL si tu plan lo permite.
4. Como alternativa, usa `pg_dump` contra tu `DATABASE_URL`.

Ejemplo de comando:

```bash
pg_dump "postgresql://USUARIO:CLAVE@HOST:5432/postgres?sslmode=require" > billify_backup.sql
```

## Realtime

El proyecto **no consume suscripciones Realtime en el frontend** al dia de hoy, pero el script consolidado deja preparadas tablas principales dentro de la publicacion `supabase_realtime` para fines de entrega y posible expansion futura.

## Edge Functions

El proyecto **no implementa Edge Functions de Supabase** dentro del repositorio.

Lo mas cercano a ese rol es:

- Webhook de Stripe manejado en el backend Flask.
- Rutas publicas de verificacion y cobro expuestas desde el backend.

Si te piden un apartado de Edge Functions, la forma correcta de documentarlo es:

- `No implementadas en Supabase Edge Functions en esta version del sistema.`
- `La logica serverless equivalente se resolvio desde el backend Flask mediante endpoints publicos y webhook Stripe.`

## Recomendacion para el entregable

Si el profesor pide un paquete limpio:

1. Entrega `billify_backup.sql` como respaldo exportado de Supabase.
2. Entrega `deliverable_complete_schema.sql` como script completo consolidado.
3. Adjunta esta nota para justificar Realtime y Edge Functions.
