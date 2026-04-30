# Manual de Usuario - Billify

## 1. Informacion general

- Proyecto: Billify
- Tipo de sistema: plataforma web de facturacion, cobros y reportes
- Version documentada: estado funcional con corte al 2026-04-28
- Dirigido a: propietarios, administradores, contadores, cajeros, vendedores y personal operativo

## 2. Objetivo del manual

Este manual explica como usar Billify desde la perspectiva del usuario final. Incluye el acceso al sistema, la configuracion inicial, el uso de los modulos principales y las buenas practicas para operar el sistema de forma ordenada.

## 3. Alcance funcional actual

Billify permite actualmente:

- Registrar empresas y trabajar por contexto de empresa activa.
- Gestionar sucursales y miembros por empresa.
- Configurar permisos por modulo y accion dentro de cada empresa.
- Administrar clientes.
- Administrar productos y servicios por sucursal.
- Crear facturas con impuestos, retenciones, multi-moneda, fechas de vencimiento y terminos.
- Descargar facturas en PDF.
- Enviar facturas por correo.
- Registrar pagos manuales y dar seguimiento a cuentas por cobrar.
- Enviar recordatorios de cobro.
- Generar reportes descargables.
- Exportar respaldo JSON de la empresa activa.
- Configurar preferencias del usuario y parametros operativos por empresa.
- Verificar facturas desde un enlace publico.
- Cobrar facturas en linea con Stripe si esa integracion esta activada.

### Funciones fuera de alcance actual

Por decision actual del proyecto, no se esta trabajando como sistema fiscal electronico formal ante DGII. Por eso, hoy quedan fuera de alcance:

- Emision fiscal NCF como bloque formal DGII.
- Envio a DGII o motor fiscal.
- Reporte 606/607 como cumplimiento fiscal oficial.
- Firma digital y transmision fiscal.

## 4. Requisitos para usar el sistema

Para operar Billify necesitas:

- Navegador web moderno.
- Conexion a internet.
- Cuenta registrada en el sistema.
- Al menos una empresa creada o asignada a tu usuario.

## 5. Acceso al sistema

### 5.1 Inicio de sesion

Desde la pantalla de acceso puedes:

- Iniciar sesion con correo y contrasena.
- Iniciar sesion con Google si esa opcion fue configurada en Supabase.
- Ir al registro de cuenta.
- Solicitar recuperacion de contrasena.

### 5.2 Registro

En el formulario de registro debes completar:

- Correo electronico.
- Contrasena.
- Datos basicos del perfil.

Cuando el registro termina correctamente, el sistema puede pedirte crear tu primera empresa antes de usar el resto del panel.

### 5.3 Recuperacion de contrasena

Si olvidaste tu contrasena:

1. Entra a `Olvide mi contrasena`.
2. Escribe tu correo.
3. Recibe el enlace de recuperacion.
4. Cambia la contrasena desde la pagina de reseteo.

## 6. Estructura general de la interfaz

La aplicacion se organiza en un panel principal con menu lateral.

### 6.1 Menu lateral

El menu esta dividido en tres bloques:

- Operacion: Dashboard, Facturas, Pagos, Clientes, Productos.
- Control: Empresas, Reportes.
- Sistema: Configuracion, Usuarios.

### 6.2 Empresa activa global

Billify trabaja con una empresa activa global. Eso significa que:

- Los datos visibles cambian segun la empresa seleccionada.
- Facturas, clientes, productos, pagos y reportes dependen de esa empresa activa.
- Si necesitas cambiar de empresa, debes hacerlo desde el selector global del layout.

### 6.3 Permisos por rol

Los modulos y acciones dependen del rol del usuario en la empresa.

Roles de empresa soportados:

- Owner
- Admin
- Contador
- Cajero
- Vendedor
- Empleado

Rol especial:

- Super Admin

Resumen practico:

- `Owner` y `Admin`: pueden gestionar empresa, sucursales, configuracion y la mayoria de las operaciones.
- `Contador`: puede ver reportes, pagos y facturas; tambien puede emitir notas de credito/debito.
- `Cajero`: puede trabajar con facturas, clientes, productos visibles y pagos.
- `Vendedor`: puede trabajar con facturas, clientes y productos, pero no pagos ni reportes.
- `Empleado`: acceso mas limitado.
- `Super Admin`: acceso total del sistema.

Ademas, Billify permite que `Owner` y `Admin` ajusten la matriz de permisos por modulo y por accion desde `Configuracion > Permisos`.

## 7. Flujo inicial recomendado

Si es la primera vez que usas Billify, el orden recomendado es este:

1. Crear la empresa.
2. Crear al menos una sucursal.
3. Invitar miembros del equipo si aplica.
4. Registrar clientes.
5. Registrar productos o servicios.
6. Revisar configuracion de facturacion y correo.
7. Crear la primera factura.
8. Registrar pagos y generar reportes.

## 8. Modulo Dashboard

El Dashboard es el centro de operaciones del sistema.

### 8.1 Que muestra

- Resumen de facturas del mes.
- Total facturado.
- Total cobrado.
- Balance pendiente.
- Cantidad de clientes activos.
- Cantidad de productos activos.
- Facturas recientes.
- Progreso de configuracion inicial.

### 8.2 Para que sirve

Usa el Dashboard para:

- Medir el avance comercial.
- Detectar cuentas pendientes.
- Confirmar si ya tienes clientes, productos y facturas creadas.
- Navegar rapidamente a los modulos principales.

## 9. Modulo Empresas

Este modulo administra las empresas del sistema.

### 9.1 Crear una empresa

Campos principales:

- RNC
- Razon social
- Nombre comercial
- Regimen fiscal
- Direccion
- Telefono
- Email
- Logo

Notas importantes:

- El RNC se valida con formato `000-00000-0`.
- El logo puede usarse luego en PDFs y reportes.
- Al crear una empresa, normalmente quedas como propietario.

### 9.2 Activar una empresa

Desde la lista de empresas puedes marcar una empresa como activa con el boton `Usar`. Esa seleccion afecta todo el resto del panel.

### 9.3 Editar empresa

Puedes actualizar:

- Nombre legal
- Nombre comercial
- Direccion
- Telefono
- Email
- Regimen fiscal
- Logo

### 9.4 Gestionar sucursales

Cada empresa puede tener una o varias sucursales.

Datos de sucursal:

- Nombre
- Codigo
- Direccion
- Telefono
- Email
- Serie NCF
- Almacen
- Indicador de sucursal principal
- Estado activa/inactiva

### 9.5 Gestionar equipo

Puedes invitar miembros por correo y asignarles rol dentro de la empresa.

Roles disponibles en invitacion:

- Empleado
- Vendedor
- Cajero
- Contador
- Admin

Tambien puedes:

- Cambiar rol.
- Eliminar miembro.

## 10. Modulo Clientes

Este modulo administra la cartera comercial de la empresa activa.

### 10.1 Operaciones disponibles

- Crear cliente.
- Editar cliente.
- Desactivar cliente.
- Buscar por nombre, RNC, cedula o correo.
- Filtrar por tipo: persona o empresa.

### 10.2 Datos de cliente

Campos principales:

- Tipo de cliente: persona o empresa.
- Tipo de identificacion: cedula, RNC, pasaporte u otro.
- Numero de identificacion.
- Nombre o razon social.
- Nombre comercial.
- Email.
- Telefono.
- Celular.
- Direccion.
- Ciudad.
- Provincia.
- Codigo postal.
- Aplica impuesto.
- Retencion.
- Moneda preferida.
- Limite de credito.
- Dias de credito.
- Notas.
- Avatar.

### 10.3 Recomendaciones

- Registra el correo del cliente si deseas enviar facturas y recordatorios.
- Usa correctamente `dias de credito` y `limite de credito` para mantener coherencia de cobro.
- Manten actualizadas las notas del cliente para seguimiento comercial.
## 11. Modulo Productos y Servicios

Este modulo administra el catalogo de la empresa activa y trabaja por sucursal.

### 11.1 Contexto por sucursal

Antes de operar, debes elegir la sucursal de trabajo. El listado y las acciones se aplican sobre esa sucursal.

### 11.2 Operaciones disponibles

- Crear producto o servicio.
- Editar producto o servicio.
- Eliminar o desactivar.
- Buscar por nombre o codigo.
- Filtrar por tipo.
- Subir imagen del producto.

### 11.3 Datos de producto

Campos principales:

- Sucursal
- Codigo
- Nombre
- Descripcion
- Categoria
- Tipo: producto o servicio
- Precio
- Costo
- Aplica impuesto
- Tasa de impuesto
- Unidad de medida
- Stock
- Stock minimo
- Control de stock
- Imagen

### 11.4 Buenas practicas

- Asigna cada producto a la sucursal correcta.
- Activa control de stock solo cuando realmente deseas seguimiento de inventario.
- Define el stock minimo para detectar productos con bajo inventario.

## 12. Modulo Facturas

Es el modulo principal de facturacion y seguimiento documental.

### 12.1 Que permite hacer

- Crear facturas.
- Consultar detalle de facturas.
- Filtrar por estado, sucursal, fecha y texto libre.
- Descargar PDF.
- Enviar factura por correo.
- Anular facturas.
- Emitir notas de credito o debito sobre una factura existente.

### 12.2 Campos de una factura

Datos principales:

- Empresa
- Sucursal
- Cliente
- Fecha de emision
- Fecha de vencimiento
- Dias de pago
- Politica al vencer
- Moneda
- Retencion
- Notas
- Terminos adicionales

Cada factura incluye lineas o items con:

- Producto
- Cantidad
- Precio unitario
- Descuento por item
- Impuesto
- Total por linea

### 12.3 Como crear una factura

1. Entra a `Facturas`.
2. Pulsa `Nueva factura`.
3. Selecciona la sucursal.
4. Selecciona el cliente.
5. Agrega productos o servicios.
6. Define cantidades y descuentos.
7. Revisa terminos, fechas y notas.
8. Guarda la factura.

### 12.4 Validacion previa

Antes de crear la factura, Billify hace un pre-check en backend. Ese paso verifica:

- Que existan cliente y sucursal.
- Que los productos pertenezcan a la sucursal correcta.
- Que la factura tenga items validos.
- Que el calculo de fechas y terminos sea consistente.
- Que existan advertencias operativas, por ejemplo cliente sin correo.
- Que la moneda seleccionada este habilitada y tenga equivalencia valida cuando aplique.

### 12.5 Politica de vencimiento

Actualmente existen dos politicas:

- Marcar como vencida.
- Cancelar automaticamente.

Eso afecta el estado operativo de la factura cuando se cumple la fecha de vencimiento.

### 12.6 Estados de factura

Estados operativos visibles:

- Pendiente
- Parcial
- Pagada
- Vencida
- Voided

### 12.7 PDF de factura

El PDF puede incluir:

- Branding de la empresa.
- Estado del documento.
- Detalle de lineas.
- Totales.
- Notas.
- Terminos y condiciones.
- QR y codigo de verificacion.
- Pie de factura.

### 12.8 Envio por correo

La factura puede enviarse por correo:

- Automaticamente al emitir, si la empresa activa esa opcion.
- Manualmente desde la vista de facturas.

Para eso se requiere:

- Que el cliente tenga email.
- Que el backend tenga SMTP configurado.

### 12.9 Anulacion

Las facturas pueden anularse con motivo. El sistema registra auditoria del evento.

### 12.10 Notas de credito y debito

Sobre una factura existente, el sistema permite registrar:

- Nota de credito.
- Nota de debito.

Estas notas impactan el balance pendiente y el total neto operativo de la factura.

## 13. Modulo Pagos

Este modulo se enfoca en cobros y cuentas por cobrar.

### 13.1 Que muestra

- Total cobrado.
- Pagos del dia.
- Facturas por cobrar.
- Balance pendiente.
- Lista de cuentas por cobrar.
- Historial de pagos.

### 13.2 Registrar un pago

1. Entra a `Pagos`.
2. Pulsa `Registrar pago`.
3. Elige una factura pendiente.
4. Define monto.
5. Elige metodo de pago.
6. Agrega fecha, referencia y notas si aplica.
7. Guarda.

### 13.3 Metodos de pago soportados

- Efectivo
- Tarjeta
- Transferencia
- Cheque
- Stripe, cuando el pago viene del portal publico

### 13.4 Reglas importantes

- No puedes aplicar un monto mayor al balance pendiente.
- El pago actualiza el estado de la factura.
- Si esta activado `send_payment_receipt`, el sistema intenta enviar recibo por correo.

### 13.5 Recordatorios

Desde cuentas por cobrar puedes enviar recordatorios a clientes con correo registrado.
## 14. Modulo Reportes

Este modulo genera snapshots descargables y mantiene historial cuando la persistencia SQL esta instalada.

### 14.1 Tipos de reporte disponibles

- Ventas
- Ingresos
- Clientes
- Productos
- ITBIS
- 607 como extracto de revision, no como cumplimiento fiscal oficial DGII

### 14.2 Formatos soportados

- PDF
- Excel
- CSV
- TXT en reportes que lo permitan

### 14.3 Filtros disponibles

Segun el reporte, puedes usar:

- Fecha desde
- Fecha hasta
- Cliente
- Sucursal

### 14.4 Flujo recomendado

1. Entra a `Reportes`.
2. Ajusta el rango de fechas.
3. Pulsa `Nuevo reporte`.
4. Selecciona tipo y formato.
5. Aplica filtros si el reporte los soporta.
6. Genera el reporte.
7. Descargalo o consultalo desde el historial.

## 15. Modulo Configuracion

Este modulo mezcla preferencias personales y configuracion operativa de la empresa activa.

### 15.1 Pestañas disponibles

- Perfil
- Seguridad
- Notificaciones
- Facturacion
- Permisos
- Apariencia
- Email
- Respaldo

### 15.2 Perfil

Permite editar:

- Nombre
- Apellido
- Telefono
- Foto de perfil

### 15.3 Seguridad

Permite cambiar la contrasena del usuario.

### 15.4 Notificaciones y apariencia

Permite ajustar preferencias como:

- Estado del sidebar
- Densidad
- Formato de fecha
- Reduccion de movimiento
- Visibilidad de totales
- Notificaciones por modulo

### 15.5 Facturacion

Parametros operativos por empresa:

- Moneda base
- Monedas habilitadas
- Tipos de cambio
- Tasa de impuesto
- Retencion por defecto
- Permitir clientes exentos de ITBIS
- Dias de pago por defecto
- Politica por defecto al vencer
- Notas por defecto de factura
- Pie de factura
- Activacion de Stripe
- Cobro de facturas online con Stripe

### 15.6 Permisos

Desde esta pestana, `Owner` y `Admin` pueden ajustar:

- Acceso por modulo: dashboard, facturas, pagos, clientes, productos, reportes y empresas.
- Acciones sensibles: configurar empresa, gestionar miembros, generar reportes, anular facturas, crear notas, registrar pagos y otras acciones clave.

Los cambios aplican solo a la empresa activa.

### 15.7 Email

Configuracion por empresa:

- Reply-To
- CC
- Firma
- Enviar factura automaticamente
- Adjuntar PDF al correo
- Enviar recibo al registrar pago
- Plantilla de asunto para factura
- Plantilla de mensaje para factura
- Plantilla de asunto para recibo
- Plantilla de mensaje para recibo

### 15.8 Respaldo

Desde esta pestana puedes descargar un respaldo JSON de la empresa activa.

El respaldo incluye:

- Empresa y configuracion operativa.
- Miembros y sucursales.
- Clientes y productos.
- Facturas, items, pagos y reportes.
- Historial operativo disponible.

## 16. Modulo Usuarios

Este modulo esta reservado para usuarios con acceso elevado, especialmente Super Admin.

Permite:

- Ver usuarios.
- Buscar usuarios.
- Consultar detalle.
- Asignar rol general.
- Activar o desactivar usuarios.

## 17. Verificacion publica de factura

Cada factura puede tener un enlace publico de verificacion.

### 17.1 Para que sirve

- Validar que la factura existe en Billify.
- Mostrar resumen del documento.
- Exponer el codigo de verificacion.
- Permitir cobro online si Stripe esta habilitado.

### 17.2 Informacion visible

- Empresa
- Cliente
- Fechas
- Estado
- Totales
- Notas
- Terminos
- Detalle de items

## 18. Pago online con Stripe

Si la empresa activa Stripe:

- El cliente puede pulsar `Pagar en linea` desde la pagina publica.
- Billify redirige a Stripe Checkout.
- Al confirmarse el pago, se registra en el sistema.
- La factura puede pasar a `pagada` o `parcial`.

## 19. Buenas practicas de uso

- Trabaja siempre sobre la empresa correcta.
- Antes de facturar, confirma la sucursal seleccionada.
- Revisa moneda, retencion y configuracion de ITBIS antes de emitir una factura nueva.
- Manten correos actualizados en clientes para envio y recordatorios.
- Revisa el Dashboard al iniciar la jornada.
- Usa los reportes para cierres parciales o mensuales.
- No elimines datos por costumbre; cuando sea posible, desactiva en lugar de borrar.

## 20. Problemas comunes y solucion

### 20.1 No puedo crear una factura

Posibles causas:

- No has seleccionado empresa.
- No hay clientes registrados.
- No hay productos registrados.
- Los productos no pertenecen a la sucursal activa.

### 20.2 No se envia el correo

Revisa:

- El cliente tenga email.
- La configuracion SMTP del backend.
- Las opciones de email en `Configuracion`.

### 20.3 No veo productos o clientes

Revisa:

- La empresa activa.
- La sucursal activa en productos.
- Los permisos de tu rol.

### 20.4 No puedo ver reportes historicos

Puede pasar si:

- Aun no se ha ejecutado el SQL de persistencia de reportes.
- El reporte fue generado solo como snapshot local de sesion.

## 21. Cierre

Billify esta orientado a una operacion clara y practica: empresa activa, catalogos ordenados, facturas verificables, cobro documentado y reportes descargables. Si mantienes primero la estructura de empresa, clientes y productos, el resto del flujo del sistema funciona con mucha mas facilidad.
