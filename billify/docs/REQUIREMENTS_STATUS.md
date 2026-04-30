# Estado de Requerimientos Billify

Fecha de corte: 2026-04-28

Este documento resume el estado funcional actual de Billify con base en la implementacion disponible en frontend, backend, pruebas y scripts SQL del proyecto.

## Fuera de alcance por decision actual

Los siguientes puntos se mantienen fuera del alcance actual porque el proyecto no se esta cerrando como plataforma fiscal electronica formal ante DGII:

- RF-07 Emision de comprobantes fiscales (NCF)
- RF-11 Envio a DGII o motor fiscal
- RF-17 Reporte 606/607 como cumplimiento fiscal oficial
- La parte fiscal/NCF avanzada de RF-21 Control de numeraciones/series

Si en el futuro se retoman, conviene tratarlos como un bloque nuevo y separado.

## Resumen rapido

- Completos dentro del alcance actual: RF-01, RF-02, RF-03, RF-04, RF-05, RF-06, RF-08, RF-09, RF-10, RF-12, RF-13, RF-14, RF-15, RF-16, RF-18, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25
- Parciales: Ninguno
- Pendientes: Ninguno dentro del bloque funcional actualmente en alcance
- Fuera de alcance: RF-07, RF-11, RF-17 y la parte fiscal/NCF de RF-21

## Detalle por requerimiento

### RF-01 Registro de empresa (tenant)
Estado: Completo

Notas:
- Ya se pueden crear empresas con datos principales y branding base.
- El onboarding empuja a crear empresa cuando el usuario aun no tiene una activa.

### RF-02 Gestion de sucursales
Estado: Completo

Notas:
- Existe CRUD operativo de sucursales por empresa.
- Cada sucursal maneja direccion, telefono, email, almacen, prefijo operativo y secuencia activa.
- Facturas y catalogos respetan el contexto de sucursal para no mezclar operacion entre sedes.

### RF-03 Gestion de usuarios y roles
Estado: Completo

Notas:
- Existe membresia por empresa, empresa activa global y control de acceso por rol.
- El owner o admin puede gestionar miembros y roles del equipo.
- La configuracion ya expone permisos por modulo y por accion desde UI mediante `permission_overrides`, y el backend los aplica al validar acceso.

### RF-04 Catalogo de clientes
Estado: Completo

Notas:
- Hay CRUD funcional de clientes por empresa.
- Se manejan identificacion, contacto, direccion, credito, notas, avatar, retencion y moneda preferida.

### RF-05 Catalogo de productos/servicios
Estado: Completo

Notas:
- Hay productos y servicios con codigo, ITBIS, unidad, precio y control opcional de stock.
- El catalogo opera por sucursal mediante `branch_id`, con validacion en backend y filtrado operativo en UI.

### RF-06 Gestion de impuestos y retenciones
Estado: Completo

Notas:
- Existe ITBIS configurable a nivel empresa y por producto.
- El cliente puede marcarse exento, manejar retencion y preferencia de moneda.
- La factura calcula base gravada, base exenta, ITBIS, retencion y total neto desde pre-check y persistencia final.

### RF-07 Emision de comprobantes fiscales (NCF)
Estado: Fuera de alcance

### RF-08 Factura
Estado: Completo

Notas:
- Se crean facturas con cliente, sucursal, lineas, descuentos, impuestos y totales.
- La factura soporta dias de pago, vencimiento calculado, politica al vencerse y moneda operativa.
- El flujo usa pre-check antes de persistir para mantener consistencia entre UI y backend.

### RF-09 Nota de credito/debito
Estado: Completo

Notas:
- Existe emision de notas de credito y debito asociadas a la factura.
- Los ajustes impactan balance pendiente, total neto, estados y detalle visible del documento.
- Se mantiene trazabilidad dentro del historial operativo de la factura.

### RF-10 Anulacion controlada
Estado: Completo

Notas:
- Existe anulacion con motivo y permisos por rol.
- La auditoria guarda actor, rol, motivo, snapshot financiero, IP y user-agent.

### RF-11 Envio a DGII o motor fiscal
Estado: Fuera de alcance

### RF-12 Validacion previa (pre-check)
Estado: Completo

Notas:
- Existe una capa explicita de pre-check centralizado en backend para validar y calcular la factura antes de guardarla.
- El frontend consume ese pre-check antes de crear la factura.
- El pre-check devuelve fechas resueltas, estado preliminar, totales y advertencias operativas como cliente sin correo o equivalencia monetaria aplicada.

### RF-13 Generacion PDF / representacion impresa
Estado: Completo

Notas:
- Existe PDF con branding, estado, desglose, notas, terminos y pie configurable.
- El PDF incluye QR y codigo de verificacion visibles.
- El QR apunta a una ruta publica real de verificacion.

### RF-14 Envio por correo al cliente
Estado: Completo

Notas:
- Existe envio real de factura por correo, manual y automatico al emitir, usando configuracion de la empresa.
- Se respetan Reply-To, CC, firma, adjunto PDF y plantillas editables por empresa.
- Tambien existe recibo de pago por correo cuando la empresa activa `send_payment_receipt`.

### RF-15 Pagos y metodos
Estado: Completo

Notas:
- Existe registro de pagos, metodos de pago y flujo de cobro asociado a facturas.
- El modulo contempla pagos parciales y conciliacion del estado de la factura.
- Tambien soporta cobro online opcional por Stripe en la pagina publica de verificacion.

### RF-16 Cuentas por cobrar (CxC)
Estado: Completo

Notas:
- Hay cuentas por cobrar con balance pendiente, vencimiento y dias de atraso.
- Existe envio de recordatorios simples por correo desde el modulo de pagos.
- La vista operativa expone notas internas del cliente para seguimiento.

### RF-17 Reporte 606/607
Estado: Fuera de alcance

### RF-18 Reporte de ventas
Estado: Completo

Notas:
- Hay reportes de ventas, ingresos, clientes y productos con exportacion descargable.

### RF-19 Reporte de ITBIS e impuestos
Estado: Completo

Notas:
- Existe reporte dedicado de ITBIS e impuestos en el modulo de reportes.
- El snapshot incluye base gravada, base exenta, ITBIS, retencion, totales y equivalencias base cuando aplica multi-moneda.

### RF-20 Integracion con inventario opcional
Estado: Completo

Notas:
- Existe control opcional de stock por producto.
- La factura valida stock antes de emitir y descuenta existencias al registrar items.
- La anulacion repone stock mediante triggers SQL, y el dashboard/reportes muestran alertas de bajo inventario y valor inventariado.

### RF-21 Control de numeraciones/series
Estado: Completo

Notas:
- Existe numeracion operativa por sucursal con prefijo, rango, proximo numero, vencimiento y alertas de agotamiento.
- La configuracion se consulta y edita desde la gestion de sucursales.
- La parte NCF/fiscal avanzada de este RF sigue fuera de alcance actual.

### RF-22 Auditoria de eventos
Estado: Completo

Notas:
- Existe auditoria transversal para eventos sensibles en facturas, pagos, recordatorios, sucursales, clientes, empresas y configuracion.
- El detalle de factura expone un historial operativo util para seguimiento rapido.

### RF-23 Multi-moneda (opcional)
Estado: Completo

Notas:
- La empresa puede definir moneda base, monedas habilitadas y tipos de cambio.
- El cliente puede tener moneda preferida.
- Facturas, pagos, verificacion publica y reportes manejan moneda operativa, moneda base y equivalencias.

### RF-24 Plantillas y personalizacion
Estado: Completo

Notas:
- Se puede configurar logo, pie de factura, firma y plantillas de email por empresa.
- El branding se refleja en layout, landing, PDF y salidas documentales clave.

### RF-25 Respaldo / exportacion de datos
Estado: Completo

Notas:
- Existe descarga centralizada de respaldo JSON del tenant activo desde configuracion.
- El respaldo incluye empresa, configuracion, miembros, sucursales, secuencias, clientes, productos, facturas, items, pagos, reportes e historial operativo.

## Siguientes mejoras opcionales

No quedan RF parciales dentro del alcance actual. Si se quiere seguir puliendo el proyecto, las mejoras siguientes ya son de calidad o expansion:

1. Aumentar la cobertura automatizada de pruebas para pagos, reportes y configuracion.
2. Mantener sincronizados los scripts SQL con el estado real de Supabase.
3. Revisar periodicamente modulos historicos para seguir consolidando la capa de servicios.
4. Si se retoma la parte fiscal, tratar DGII/NCF como un bloque nuevo y separado.
