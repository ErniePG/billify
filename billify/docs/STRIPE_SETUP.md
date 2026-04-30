# Stripe Setup en Billify

## Donde encaja Stripe

En Billify, Stripe se usa para cobrar una factura pendiente en linea.
El flujo es este:

1. El cliente abre la pagina publica de verificacion de factura desde el QR o el enlace.
2. Si la empresa tiene Stripe activo, aparece el boton `Pagar en linea`.
3. Billify crea una Checkout Session de Stripe.
4. Stripe procesa el cobro.
5. Billify confirma el pago por webhook y tambien puede reconciliarlo al volver del checkout.

## Variables de entorno requeridas

Agregar en `backend/.env`:

```env
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
```

`STRIPE_WEBHOOK_SECRET` es altamente recomendado para que Billify marque el pago como aplicado aunque el cliente cierre el navegador al terminar.

## Como obtener la secret key

1. Crea o inicia sesion en tu cuenta de Stripe.
2. Abre Developers > API keys.
3. Copia la `Secret key` del modo que vayas a usar:
   - `sk_test_...` para pruebas
   - `sk_live_...` para produccion
4. Pegala en `STRIPE_SECRET_KEY`.

## Como obtener el webhook secret

1. En Stripe ve a Developers > Webhooks.
2. Crea un endpoint apuntando a:

```text
https://TU-BACKEND/api/public/payments/stripe/webhook
```

Para desarrollo local, puedes exponer tu backend con un tunel como Stripe CLI o ngrok.

3. Escucha al menos estos eventos:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`

4. Guarda el `Signing secret` que empieza con `whsec_...`.
5. Pegalo en `STRIPE_WEBHOOK_SECRET`.

## Activacion dentro de Billify

1. Ejecuta primero `docs/sql/add_stripe_invoice_payments.sql` en Supabase.
2. Reinicia el backend despues de guardar las variables de entorno.
3. En Billify entra a `Configuracion > Facturacion`.
4. Activa:
   - `Activar Stripe para esta empresa`
   - `Permitir cobro online de facturas`
5. Opcional: llena `Statement descriptor`.

## Donde se ve en la app

- En la pagina publica de verificacion de factura aparece `Pagar en linea`.
- En la vista interna de la factura, el enlace publico/QR sigue siendo el mismo y ahora tambien sirve como portal de pago.
- Los pagos confirmados por Stripe se registran en `payments` con:
  - `payment_method = 'stripe'`
  - `payment_source = 'stripe'`

## Prueba recomendada

1. Activa modo prueba en Stripe.
2. Usa una factura pendiente en Billify.
3. Abre su enlace publico.
4. Pulsa `Pagar en linea`.
5. Completa el checkout con una tarjeta de prueba de Stripe.
6. Verifica que la factura cambie a `pagada` o `parcial` segun corresponda y que aparezca el pago en el modulo `Pagos`.
