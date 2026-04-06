# Estado de Requerimientos Billify

Fecha de corte: 2026-04-06

Este documento resume el estado funcional actual de Billify con base en la implementación disponible en frontend, backend y SQL del proyecto.

## Fuera de alcance por decisión actual

Los siguientes puntos se consideran retirados o parcialmente retirados del alcance por la decisión actual del proyecto de no seguir con DGII, firma digital, transmisión fiscal ni electrónica fiscal formal:

- RF-07 Emisión de comprobantes fiscales (NCF)
- RF-11 Envío a DGII o motor fiscal
- RF-17 Reporte 606/607
- La parte fiscal/NCF de RF-21 Control de numeraciones/series

Si en el futuro vuelven a entrar, conviene tratarlos como un bloque nuevo de trabajo.

## Resumen rápido

- Completos: RF-01, RF-04, RF-05, RF-08, RF-15, RF-18
- Parciales: RF-02, RF-03, RF-06, RF-10, RF-12, RF-13, RF-14, RF-16, RF-19, RF-20, RF-21, RF-22, RF-23, RF-24, RF-25
- Pendientes: RF-09
- Fuera de alcance: RF-07, RF-11, RF-17 y la parte fiscal/NCF de RF-21

## Detalle por requerimiento

### RF-01 Registro de empresa (tenant)
Estado: Completo

Notas:
- Ya se pueden crear empresas con datos principales.
- El onboarding de usuario nuevo ya empuja a crear empresa cuando todavía no tiene una.

### RF-02 Gestión de sucursales
Estado: Parcial

Notas:
- Ya existen sucursales y la factura pertenece a una sucursal.
- Falta validar si toda la parte de serie/almacén asociado y datos fiscales por sucursal está cerrada end-to-end.

### RF-03 Gestión de usuarios y roles
Estado: Parcial

Notas:
- Ya existe membresía por empresa, empresa activa global y control de acceso por rol.
- El `owner` de una empresa puede gestionar equipo y roles.
- Falta una capa más madura de permisos por módulo configurable desde UI; hoy la matriz está definida en código por rol.

### RF-04 Catálogo de clientes
Estado: Completo

Notas:
- Ya hay CRUD funcional de clientes por empresa.
- Se manejan identificación, dirección, contacto y tipo.

### RF-05 Catálogo de productos/servicios
Estado: Completo

Notas:
- Ya hay productos/servicios con código, ITBIS, unidad, precio y control opcional de stock.

### RF-06 Gestión de impuestos y retenciones
Estado: Parcial

Notas:
- Ya existe ITBIS configurable a nivel base y por producto.
- Faltan retenciones, exenciones y reglas automáticas por cliente/producto de forma más completa.

### RF-07 Emisión de comprobantes fiscales (NCF)
Estado: Fuera de alcance

### RF-08 Factura
Estado: Completo

Notas:
- Ya se crean facturas con cliente, sucursal, líneas, descuentos, impuestos y totales.
- Existe validación operativa básica antes de emitir.

### RF-09 Nota de crédito/débito
Estado: Pendiente

Notas:
- No está cerrada como módulo funcional completo.

### RF-10 Anulación controlada
Estado: Parcial

Notas:
- Ya existe anulación con motivo y permisos por rol.
- Falta completar la parte de auditoría fuerte del evento, incluyendo trazabilidad técnica más rica.

### RF-11 Envío a DGII o motor fiscal
Estado: Fuera de alcance

### RF-12 Validación previa (pre-check)
Estado: Parcial

Notas:
- Existen validaciones operativas en frontend y backend.
- Falta una capa explícita y más completa de pre-check centralizado.

### RF-13 Generación PDF / representación impresa
Estado: Parcial

Notas:
- Ya existe PDF con branding, estado, desglose y personalización básica.
- Falta revisar si QR/UUID y leyendas finales requeridas entran todavía al alcance real del proyecto.

### RF-14 Envío por correo al cliente
Estado: Parcial

Notas:
- Ya existen ajustes visuales y de configuración para email.
- Falta confirmar o terminar el flujo real de envío automático con plantilla editable y adjuntos operando end-to-end.

### RF-15 Pagos y métodos
Estado: Completo

Notas:
- Ya existe registro de pagos, métodos de pago y flujo de cobro asociado a facturas.
- El manejo de pagos parciales ya está contemplado a nivel funcional del módulo.

### RF-16 Cuentas por cobrar (CxC)
Estado: Parcial

Notas:
- Ya hay estados de factura, pendientes, vencimientos y módulo de pagos.
- Faltan recordatorios, notas internas por cliente y una vista de seguimiento más madura.

### RF-17 Reporte 606/607
Estado: Fuera de alcance

### RF-18 Reporte de ventas
Estado: Completo

Notas:
- Ya hay reportes de ventas y exportación descargable.

### RF-19 Reporte de ITBIS e impuestos
Estado: Parcial

Notas:
- Ya existe reporte fiscal/impuestos.
- Sigue parcial mientras no exista soporte más completo de retenciones/exenciones.

### RF-20 Integración con inventario opcional
Estado: Parcial

Notas:
- Ya existe base para control de stock.
- Falta validar y cerrar completamente el circuito de descuento al facturar y reversión al anular en todos los casos.

### RF-21 Control de numeraciones/series
Estado: Parcial

Notas:
- Existe numeración funcional de facturas.
- No está cerrado el control de agotamiento, alertas ni una gestión avanzada de series.
- La parte NCF/fiscal de este RF está fuera de alcance actual.

### RF-22 Auditoría de eventos
Estado: Parcial

Notas:
- Hay parte de control operativo y permisos.
- Falta un sistema de auditoría transversal más completo para login, cambios de configuración, ediciones sensibles y eventos clave.

### RF-23 Multi-moneda (opcional)
Estado: Parcial

Notas:
- Ya existe moneda por empresa y formato monetario consistente en varias pantallas y PDF.
- Falta manejo de tasa, equivalencia y facturación realmente multi-moneda.

### RF-24 Plantillas y personalización
Estado: Parcial

Notas:
- Ya se puede configurar logo, pie y ciertos parámetros visuales.
- Falta una personalización más completa del layout del PDF por empresa.

### RF-25 Respaldo / exportación de datos
Estado: Parcial

Notas:
- Ya hay exportaciones y descargas en reportes.
- Falta un backup descargable integral del tenant y exportación más clara de entidades clave como clientes/facturas desde una experiencia centralizada.

## Bloques recomendados siguientes

Orden sugerido para acercar Billify a un sistema de facturación más completo:

1. RF-09 Notas de crédito/débito
2. RF-06 + RF-19 Impuestos, retenciones y automatización real
3. RF-16 CxC completo con recordatorios y notas internas
4. RF-22 Auditoría transversal
5. RF-23 Multi-moneda real con tasa y equivalencia
6. RF-24 + RF-25 Personalización avanzada y backup/exportación global
