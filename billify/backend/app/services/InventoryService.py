"""
Servicio de Facturación (Invoice Service)
Contiene las clases de negocio principales para el módulo de facturas.
Separa la lógica de cálculo, validación y persistencia.
"""

import os
from decimal import Decimal, ROUND_HALF_UP
from datetime import date, datetime, timedelta
from supabase import create_client


def get_supabase_client():
    """Retorna cliente de Supabase."""
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
    return create_client(url, key)


# ============================================================
# CLASE: InvoiceCalculator
# Responsable de todos los cálculos matemáticos de facturas
# ============================================================

class InvoiceCalculator:
    """
    Calculadora de totales para ítems y facturas.
    Usa Decimal para evitar errores de punto flotante en cálculos financieros.
    """

    @staticmethod
    def calculate_item(quantity, unit_price, discount_percent=0, has_tax=True, tax_rate=18):
        """
        Calcula los totales de un ítem de factura.

        Args:
            quantity: Cantidad del producto
            unit_price: Precio unitario (price en la nueva BD)
            discount_percent: Porcentaje de descuento del ítem
            has_tax: Si aplica ITBIS (has_tax en la nueva BD)
            tax_rate: Tasa del impuesto (tax_rate en la nueva BD, default 18%)

        Returns:
            dict con subtotal, discount_amount, tax_amount, total
        """
        qty = Decimal(str(quantity))
        price = Decimal(str(unit_price))
        disc_pct = Decimal(str(discount_percent))
        tax_pct = Decimal(str(tax_rate))

        # Subtotal bruto antes del descuento
        gross = qty * price

        # Monto de descuento del ítem
        discount_amount = (gross * disc_pct / 100).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        )

        # Subtotal después del descuento
        subtotal = gross - discount_amount

        # ITBIS — solo si has_tax es verdadero
        tax_amount = Decimal('0.00')
        if has_tax:
            tax_amount = (subtotal * tax_pct / 100).quantize(
                Decimal('0.01'), rounding=ROUND_HALF_UP
            )

        total = subtotal + tax_amount

        return {
            'subtotal': float(subtotal),
            'discount_amount': float(discount_amount),
            'tax_amount': float(tax_amount),
            'total': float(total)
        }

    @staticmethod
    def calculate_invoice_totals(items, global_discount_percent=0):
        """
        Calcula los totales generales de la factura a partir de sus ítems.

        Args:
            items: Lista de ítems ya calculados (con subtotal y tax_amount)
            global_discount_percent: Descuento general sobre el subtotal

        Returns:
            dict con subtotal, tax_amount, discount_amount, total
        """
        subtotal = sum(Decimal(str(item.get('subtotal', 0))) for item in items)
        tax_amount = sum(Decimal(str(item.get('tax_amount', 0))) for item in items)

        # Descuento global
        disc = Decimal(str(global_discount_percent))
        global_discount = (subtotal * disc / 100).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        )

        total = subtotal + tax_amount - global_discount

        return {
            'subtotal': float(subtotal),
            'tax_amount': float(tax_amount),
            'discount_amount': float(global_discount),
            'total': float(total)
        }


# ============================================================
# CLASE: InvoiceValidator
# Responsable de todas las validaciones previas a crear facturas
# ============================================================

class InvoiceValidator:
    """
    Valida que todos los datos necesarios para crear una factura sean correctos.
    Consulta la BD para verificar existencia y estado de entidades relacionadas.
    """

    def __init__(self, supabase_client=None):
        # Aceptar cliente inyectado o crear uno nuevo
        self.supabase = supabase_client or get_supabase_client()

    def validate_company_access(self, user_id, company_id, is_super_admin=False):
        """
        Verifica que el usuario tenga acceso a la empresa.
        Usa company_users (nueva tabla migrada).
        """
        if is_super_admin:
            return True

        result = self.supabase.table('company_users') \
            .select('id') \
            .eq('user_id', user_id) \
            .eq('company_id', company_id) \
            .execute()

        if not result.data:
            raise PermissionError('You do not have access to this company')
        return True

    def validate_branch(self, branch_id, company_id):
        """
        Verifica que la sucursal exista y pertenezca a la empresa.
        Usa branches (nueva tabla migrada).
        """
        result = self.supabase.table('branches') \
            .select('id, is_active') \
            .eq('id', branch_id) \
            .eq('company_id', company_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Branch not found or does not belong to this company')
        if not result.data.get('is_active'):
            raise ValueError('Branch is inactive')
        return result.data

    def validate_customer(self, customer_id, company_id):
        """
        Verifica que el cliente exista, pertenezca a la empresa y esté activo.
        Usa customers (nueva tabla migrada), campo name en lugar de nombre.
        """
        result = self.supabase.table('customers') \
            .select('*') \
            .eq('id', customer_id) \
            .eq('company_id', company_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Customer not found or does not belong to this company')
        if not result.data.get('is_active'):
            raise ValueError('Customer is inactive')
        return result.data

    def validate_product(self, product_id, company_id, quantity, item_index=0):
        """
        Verifica que el producto exista, pertenezca a la empresa, esté activo
        y tenga stock suficiente (si track_stock es verdadero).
        Usa products (nueva tabla migrada), campos: name, price, has_tax, tax_rate, track_stock.
        """
        result = self.supabase.table('products') \
            .select('*') \
            .eq('id', product_id) \
            .eq('company_id', company_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError(f'Item {item_index + 1}: Product not found or does not belong to this company')

        product = result.data

        if not product.get('is_active'):
            raise ValueError(f'Item {item_index + 1}: Product "{product["name"]}" is inactive')

        # Validar stock — track_stock en lugar de controla_stock
        if product.get('track_stock'):
            available = product.get('stock', 0)
            if available < quantity:
                raise ValueError(
                    f'Insufficient stock for "{product["name"]}". '
                    f'Available: {available}, Requested: {quantity}'
                )

        return product

    def validate_items(self, items):
        """Valida que la lista de ítems no esté vacía."""
        if not items:
            raise ValueError('Invoice must have at least one item')

        for i, item in enumerate(items):
            if not item.get('product_id'):
                raise ValueError(f'Item {i + 1}: product_id is required')

            quantity = float(item.get('quantity', 0))
            if quantity <= 0:
                raise ValueError(f'Item {i + 1}: quantity must be greater than 0')


# ============================================================
# CLASE: InvoiceService
# Orquesta la creación, consulta y anulación de facturas
# ============================================================

class InvoiceService:
    """
    Servicio principal de facturas.
    Coordina InvoiceCalculator e InvoiceValidator para ejecutar operaciones completas.
    """

    def __init__(self):
        self.supabase = get_supabase_client()
        self.calculator = InvoiceCalculator()
        self.validator = InvoiceValidator(self.supabase)

    def get_active_sequence(self, branch_id):
        """
        Obtiene la secuencia activa de una sucursal.
        Usa invoice_sequences (nueva tabla migrada).
        """
        result = self.supabase.table('invoice_sequences') \
            .select('*') \
            .eq('branch_id', branch_id) \
            .eq('is_active', True) \
            .execute()

        if not result.data:
            raise ValueError('No active sequence found for this branch')

        return result.data[0]

    def generate_invoice_number(self, branch_id):
        """
        Genera el número de factura usando la función SQL generate_invoice_number.
        Retorna el número formateado: B01-00000001
        """
        result = self.supabase.rpc('generate_invoice_number', {
            'p_branch_id': branch_id
        }).execute()

        if not result.data:
            raise ValueError('Error generating invoice number')

        return result.data

    def process_items(self, items_input, company_id):
        """
        Valida y calcula los totales de cada ítem.
        Retorna lista de ítems procesados listos para insertar en invoice_items.
        """
        processed = []

        for i, item in enumerate(items_input):
            quantity = float(item.get('quantity', 0))

            # Validar producto con nuevos nombres de columna
            product = self.validator.validate_product(
                item['product_id'], company_id, quantity, i
            )

            discount_pct = float(item.get('discount_percent', 0))

            # Calcular con campos migrados: price, has_tax, tax_rate
            totals = self.calculator.calculate_item(
                quantity=quantity,
                unit_price=product['price'],
                discount_percent=discount_pct,
                has_tax=product.get('has_tax', True),
                tax_rate=product.get('tax_rate', 18)
            )

            # Estructura del ítem para invoice_items (nuevos nombres de columna)
            processed.append({
                'product_id': product['id'],
                'product_code': product['code'],       # code (antes codigo)
                'product_name': product['name'],       # name (antes nombre)
                'description': product.get('description', ''),
                'quantity': quantity,
                'unit_of_measure': product.get('unit_of_measure', 'unidad'),
                'unit_price': float(product['price']), # price (antes precio)
                'discount_percent': discount_pct,
                'discount_amount': totals['discount_amount'],
                'has_tax': product.get('has_tax', True),
                'tax_rate': float(product.get('tax_rate', 18)),
                'tax_amount': totals['tax_amount'],    # tax_amount (antes itbis)
                'subtotal': totals['subtotal'],
                'total': totals['total'],
                'sort_order': i                        # sort_order (antes orden)
            })

        return processed

    def create_invoice(self, user, data):
        """
        Crea una factura completa con sus ítems.
        Orquesta validaciones, cálculos e inserción en BD.
        """
        required = ['company_id', 'branch_id', 'customer_id', 'items']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        company_id = data['company_id']
        branch_id = data['branch_id']
        customer_id = data['customer_id']
        items_input = data['items']

        # Verificar acceso a la empresa
        self.validator.validate_company_access(
            user['id'], company_id, user.get('is_super_admin', False)
        )

        # Validar sucursal, cliente e ítems
        self.validator.validate_branch(branch_id, company_id)
        customer = self.validator.validate_customer(customer_id, company_id)
        self.validator.validate_items(items_input)

        # Procesar ítems
        processed_items = self.process_items(items_input, company_id)

        # Calcular totales de la factura
        global_discount = float(data.get('discount_percent', 0))
        invoice_totals = self.calculator.calculate_invoice_totals(
            processed_items, global_discount
        )

        # Generar número de factura usando función SQL (renombrada)
        invoice_number = self.generate_invoice_number(branch_id)
        prefijo, numero = invoice_number.split('-', 1)
        numero = int(numero)

        # Calcular fecha de vencimiento si no se proporcionó
        issue_date = data.get('issue_date', date.today().isoformat())
        due_date = data.get('due_date')
        if not due_date:
            credit_days = customer.get('credit_days', 30)  # credit_days (antes dias_credito)
            if isinstance(issue_date, str):
                issue_dt = datetime.strptime(issue_date, '%Y-%m-%d').date()
            else:
                issue_dt = issue_date
            due_date = (issue_dt + timedelta(days=credit_days)).isoformat()

        # Datos de la factura con nuevos nombres de columna
        invoice_data = {
            'company_id': company_id,          # company_id (antes empresa_id)
            'branch_id': branch_id,            # branch_id (antes sucursal_id)
            'customer_id': customer_id,        # customer_id (antes cliente_id)
            'invoice_number': invoice_number,  # invoice_number (antes numero_factura)
            'prefijo': prefijo,                # legacy DB column kept in invoices
            'numero': numero,                  # legacy DB column kept in invoices
            'issue_date': issue_date,          # issue_date (antes fecha_emision)
            'due_date': due_date,              # due_date (antes fecha_vencimiento)
            'subtotal': invoice_totals['subtotal'],
            'discount_percent': global_discount,
            'discount_amount': invoice_totals['discount_amount'],
            'tax_amount': invoice_totals['tax_amount'],  # tax_amount (antes itbis)
            'total': invoice_totals['total'],
            'notes': data.get('notes', ''),    # notes (antes notas)
            'terms': data.get('terms', ''),    # terms (antes terminos_condiciones)
            'status': 'pendiente',             # status (antes estado)
            'created_by': user['id']
        }

        # Insertar factura en invoices (antes facturas)
        invoice_result = self.supabase.table('invoices').insert(invoice_data).execute()
        if not invoice_result.data:
            raise Exception('Error creating invoice in database')

        invoice_id = invoice_result.data[0]['id']

        # Asociar ítems con la factura e insertar en invoice_items (antes facturas_items)
        for item in processed_items:
            item['invoice_id'] = invoice_id  # invoice_id (antes factura_id)

        items_result = self.supabase.table('invoice_items').insert(processed_items).execute()
        if not items_result.data:
            # Rollback manual
            self.supabase.table('invoices').delete().eq('id', invoice_id).execute()
            raise Exception('Error inserting invoice items')

        # Registrar en auditoría (invoice_audit, antes auditoria_facturas)
        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': 'create',             # action (antes accion)
                'description': f'Invoice {invoice_number} created'
            }).execute()
        except Exception:
            pass  # No fallar por error de auditoría

        # Retornar factura completa con relaciones
        return self.get_invoice_detail(invoice_id)

    def get_invoice_detail(self, invoice_id):
        """
        Obtiene el detalle completo de una factura con sus relaciones.
        """
        result = self.supabase.table('invoices') \
            .select('''
                *,
                customers:customer_id(*),
                branches:branch_id(*),
                companies:company_id(*)
            ''') \
            .eq('id', invoice_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Invoice not found')

        invoice = result.data

        # Obtener ítems — invoice_items, ordenados por sort_order
        items = self.supabase.table('invoice_items') \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .order('sort_order') \
            .execute()

        invoice['items'] = items.data or []

        return invoice

    def void_invoice(self, user, invoice_id, void_reason, ip_address=''):
        """
        Anula una factura.
        Solo pueden hacerlo owner/admin de la empresa o super admin.
        El trigger de BD restaura el stock automáticamente.

        Args:
            void_reason: Motivo de anulación (void_reason, antes motivo_anulacion)
        """
        if not void_reason:
            raise ValueError('Void reason is required')

        # Obtener factura
        result = self.supabase.table('invoices') \
            .select('*') \
            .eq('id', invoice_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Invoice not found')

        invoice = result.data

        # Verificar acceso y permisos
        if not user.get('is_super_admin'):
            membership = self.supabase.table('company_users') \
                .select('company_role') \
                .eq('user_id', user['id']) \
                .eq('company_id', invoice['company_id']) \
                .execute()

            if not membership.data:
                raise PermissionError('You do not have access to this invoice')

            # company_role (antes rol_empresa)
            if membership.data[0]['company_role'] not in ['owner', 'admin']:
                raise PermissionError('Only owner or admin can void invoices')

        # Validar estado actual — status (antes estado)
        if invoice['status'] == 'voided':
            raise ValueError('Invoice is already voided')
        if invoice['status'] == 'pagada':
            raise ValueError('Cannot void a paid invoice')

        # Anular — el trigger restore_product_stock se ejecuta automáticamente
        update_result = self.supabase.table('invoices').update({
            'status': 'voided',
            'void_reason': void_reason,       # void_reason (antes motivo_anulacion)
            'void_date': datetime.now().isoformat(),  # void_date (antes fecha_anulacion)
            'voided_by': user['id']           # voided_by (antes anulada_por)
        }).eq('id', invoice_id).execute()

        # Registrar en auditoría
        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': 'void',
                'description': f'Invoice voided. Reason: {void_reason}',
                'previous_data': {'status': invoice['status']},
                'new_data': {'status': 'voided', 'void_reason': void_reason},
                'ip_address': ip_address
            }).execute()
        except Exception:
            pass

        return update_result.data[0] if update_result.data else None
