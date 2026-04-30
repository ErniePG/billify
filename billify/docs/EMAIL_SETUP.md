# Configuracion de correos en Billify

Este documento explica como dejar operativo el envio de facturas y recibos por correo.

## Como funciona

- Billify envia la factura al correo del cliente guardado en su ficha.
- Si activas `Enviar factura automaticamente`, se manda al emitir la factura.
- Si activas `Enviar recibo al registrar pago`, se manda cuando registras un pago.
- `Reply-To`, `CC` y la firma se configuran por empresa desde `Configuracion > Email`.
- La cuenta emisora real se configura en `backend/.env`.

## Campos que debes configurar en backend/.env

```env
MAIL_SERVER=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=tu_correo@gmail.com
MAIL_PASSWORD=tu_app_password
MAIL_DEFAULT_SENDER=tu_correo@gmail.com
MAIL_USE_TLS=true
MAIL_USE_SSL=false
EMAIL_FROM_NAME=Billify
```

## Recomendacion rapida con Gmail

1. Entra a tu cuenta de Google.
2. Activa `Verificacion en dos pasos`.
3. Crea una `App Password`.
4. Usa esa App Password en `MAIL_PASSWORD`.
5. Coloca tu correo Gmail en `MAIL_USERNAME` y `MAIL_DEFAULT_SENDER`.

Nota: Gmail normalmente no permite usar la contrasena normal de la cuenta para SMTP moderno.

## Recomendacion con servicios transaccionales

Si quieres una entrega mas profesional, puedes usar proveedores como:

- Brevo
- Mailgun
- SendGrid

En ese caso cambia `MAIL_SERVER`, `MAIL_PORT`, `MAIL_USERNAME` y `MAIL_PASSWORD` por los datos SMTP del proveedor.

## De donde sale el correo del cliente

El destinatario sale del cliente asociado a la factura:

- `Clientes > Editar cliente > correo`

Si el cliente no tiene correo, Billify no podra enviar la factura ni el recibo.

## Flujo recomendado

1. Configura el SMTP en `backend/.env`.
2. Reinicia el backend.
3. Ve a `Configuracion > Email`.
4. Activa:
   - `Enviar factura automaticamente`
   - `Adjuntar PDF al correo`
   - `Enviar recibo al registrar pago`
5. Verifica que tus clientes tengan correo cargado.
6. Emite una factura o registra un pago para probar.

## Que envia hoy Billify

- Factura por correo con PDF adjunto opcional
- Recibo de pago al cliente
- Reply-To
- CC
- Firma de correo

## Errores comunes

### SMTP authentication failed

Suele indicar:

- App Password incorrecta
- Verificacion en dos pasos no activada
- Usuario o remitente mal configurado

### Customer does not have an email address

El cliente de la factura no tiene correo guardado.

### Email connection failed

El puerto SMTP o la salida de red del sistema no esta disponible.
