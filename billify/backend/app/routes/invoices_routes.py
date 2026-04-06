"""
Rutas de Facturación (Invoices)
Refactorizado a inglés — nueva estructura de BD migrada
Tablas: invoices, invoice_items, invoice_sequences, credit_notes, invoice_audit
"""

from flask import Blueprint, request, jsonify
import io
from flask import send_file
from app.services.invoice_pdf_service import InvoicePDFService
import os
from supabase import create_client
from app.middleware.permissions_middleware import token_required
from app.utils.constants import CompanyRoles
from datetime import datetime, date, timedelta
from decimal import Decimal, ROUND_HALF_UP

invoices_bp = Blueprint('invoices', __name__)


def get_supabase_client():
    """Crea y retorna el cliente de Supabase."""
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
    return create_client(url, key)


# ============================================================
# CLASE: InvoiceCalculator
# Calcula totales de items y facturas con precisión decimal
# ============================================================

class InvoiceCalculator:
    """Calculadora de totales para ítems y facturas."""

    @staticmethod
    def calculate_item(quantity, unit_price, discount_percent=0, has_tax=True, tax_rate=18):
        """
        Calcula los totales de un ítem de factura.
        Retorna dict con: subtotal, discount_amount, tax_amount, total
        """
        qty = Decimal(str(quantity))
        price = Decimal(str(unit_price))
        disc_pct = Decimal(str(discount_percent))
        tax_pct = Decimal(str(tax_rate))

        # Subtotal bruto antes del descuento
        gross = qty * price

        # Monto de descuento
        discount_amount = (gross * disc_pct / 100).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

        # Subtotal después del descuento
        subtotal = gross - discount_amount

        # ITBIS (solo si aplica)
        tax_amount = Decimal('0.00')
        if has_tax:
            tax_amount = (subtotal * tax_pct / 100).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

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
        Calcula los totales generales de una factura a partir de sus ítems.
        Retorna dict con: subtotal, tax_amount, discount_amount, total
        """
        subtotal = sum(item['subtotal'] for item in items)
        tax_amount = sum(item['tax_amount'] for item in items)

        # Descuento global sobre el subtotal
        disc = Decimal(str(global_discount_percent))
        global_discount = float((Decimal(str(subtotal)) * disc / 100).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        ))

        total = subtotal + tax_amount - global_discount

        return {
            'subtotal': subtotal,
            'tax_amount': tax_amount,
            'discount_amount': global_discount,
            'total': total
        }


# ============================================================
# CLASE: InvoiceValidator
# Validaciones de negocio previas a crear facturas
# ============================================================

class InvoiceValidator:
    """Valida las condiciones necesarias para crear una factura."""

    def __init__(self, supabase):
        self.supabase = supabase

    def validate_branch(self, branch_id, company_id):
        """Verifica que la sucursal pertenece a la empresa."""
        result = self.supabase.table('branches') \
            .select('id') \
            .eq('id', branch_id) \
            .eq('company_id', company_id) \
            .execute()
        if not result.data:
            raise ValueError('Branch not found or does not belong to this company')

    def validate_customer(self, customer_id, company_id):
        """Verifica que el cliente existe, pertenece a la empresa y está activo."""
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

    def validate_product(self, product_id, company_id, quantity, item_index):
        """Verifica que el producto existe, pertenece a la empresa y tiene stock suficiente."""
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

        # Validar stock solo si el producto lo controla
        if product.get('track_stock'):
            available = product.get('stock', 0)
            if available < quantity:
                raise ValueError(
                    f'Insufficient stock for "{product["name"]}". '
                    f'Available: {available}, Requested: {quantity}'
                )

        return product


# ============================================================
# CLASE: InvoiceService
# Orquesta la creación de facturas en la BD
# ============================================================

class InvoiceService:
    """Servicio principal para creación y gestión de facturas."""

    def __init__(self):
        self.supabase = get_supabase_client()
        self.calculator = InvoiceCalculator()
        self.validator = InvoiceValidator(self.supabase)

    def _check_access(self, user_id, company_id):
        """Verifica que el usuario tenga acceso a la empresa."""
        result = self.supabase.table('company_users') \
            .select('company_role, is_owner') \
            .eq('user_id', user_id) \
            .eq('company_id', company_id) \
            .execute()
        return result.data[0] if result.data else None

    def _ensure_invoice_view_access(self, user, company_id):
        if user.get('is_super_admin'):
            return None

        membership = self._check_access(user['id'], company_id)
        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.INVOICE_VIEW_ROLES:
            raise PermissionError('You do not have access to invoices in this company')
        return membership

    def _ensure_invoice_write_access(self, user, company_id):
        if user.get('is_super_admin'):
            return None

        membership = self._check_access(user['id'], company_id)
        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.INVOICE_WRITE_ROLES:
            raise PermissionError('Your role cannot create invoices in this company')
        return membership

    def _ensure_void_access(self, user, company_id):
        if user.get('is_super_admin'):
            return None

        membership = self._check_access(user['id'], company_id)
        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.VOID_ROLES:
            raise PermissionError('Only owner or admin can void invoices')
        return membership

    def list_invoices(self, user, company_id, filters=None):
        """Lista facturas de una empresa con filtros opcionales."""
        self._ensure_invoice_view_access(user, company_id)

        query = self.supabase.table('invoices') \
            .select('''
                *,
                customers:customer_id(id, name, id_number),
                branches:branch_id(id, name),
                users:created_by(first_name, last_name)
            ''') \
            .eq('company_id', company_id)

        if filters:
            if filters.get('branch_id'):
                query = query.eq('branch_id', filters['branch_id'])
            if filters.get('customer_id'):
                query = query.eq('customer_id', filters['customer_id'])
            if filters.get('status'):
                query = query.eq('status', filters['status'])
            if filters.get('date_from'):
                query = query.gte('issue_date', filters['date_from'])
            if filters.get('date_to'):
                query = query.lte('issue_date', filters['date_to'])
            if filters.get('search'):
                query = query.ilike('invoice_number', f'%{filters["search"]}%')
            if filters.get('limit'):
                query = query.limit(filters['limit'])

        result = query.order('issue_date', desc=True).order('id', desc=True).execute()
        return result.data or []

    def get_invoice(self, user, invoice_id):
        """Obtiene una factura con todos sus detalles."""
        result = self.supabase.table('invoices') \
            .select('''
                *,
                customers:customer_id(*),
                branches:branch_id(*),
                companies:company_id(*),
                users:created_by(first_name, last_name, email)
            ''') \
            .eq('id', invoice_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Invoice not found')

        invoice = result.data

        self._ensure_invoice_view_access(user, invoice['company_id'])

        # Obtener ítems
        items = self.supabase.table('invoice_items') \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .order('sort_order') \
            .execute()

        invoice['items'] = items.data or []

        # Obtener notas de crédito
        credit_notes = self.supabase.table('credit_notes') \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .execute()

        invoice['credit_notes'] = credit_notes.data or []

        return invoice

    def create_invoice(self, user, data):
        """
        Crea una factura completa con sus ítems.
        Valida acceso, cliente, productos y stock.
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
        self._ensure_invoice_write_access(user, company_id)

        # Validar sucursal
        self.validator.validate_branch(branch_id, company_id)

        # Validar cliente
        customer = self.validator.validate_customer(customer_id, company_id)

        # Validar ítems
        if not items_input:
            raise ValueError('Invoice must have at least one item')

        # Procesar cada ítem
        processed_items = []
        for i, item in enumerate(items_input):
            if not item.get('product_id'):
                raise ValueError(f'Item {i + 1}: product_id is required')

            quantity = float(item.get('quantity', 0))
            if quantity <= 0:
                raise ValueError(f'Item {i + 1}: quantity must be greater than 0')

            product = self.validator.validate_product(item['product_id'], company_id, quantity, i)

            # Calcular totales del ítem
            discount_pct = float(item.get('discount_percent', 0))
            totals = self.calculator.calculate_item(
                quantity=quantity,
                unit_price=product['price'],
                discount_percent=discount_pct,
                has_tax=product.get('has_tax', True),
                tax_rate=product.get('tax_rate', 18)
            )

            processed_items.append({
                'product_id': product['id'],
                'product_code': product['code'],
                'product_name': product['name'],
                'description': product.get('description', ''),
                'quantity': quantity,
                'unit_of_measure': product.get('unit_of_measure', 'unidad'),
                'unit_price': float(product['price']),
                'discount_percent': discount_pct,
                'discount_amount': totals['discount_amount'],
                'has_tax': product.get('has_tax', True),
                'tax_rate': float(product.get('tax_rate', 18)),
                'tax_amount': totals['tax_amount'],
                'subtotal': totals['subtotal'],
                'total': totals['total'],
                'sort_order': i
            })

        # Calcular totales de la factura
        global_discount = float(data.get('discount_percent', 0))
        invoice_totals = self.calculator.calculate_invoice_totals(processed_items, global_discount)

        # Generar número de factura con la función SQL
        try:
            num_result = self.supabase.rpc('generate_invoice_number', {
                'p_branch_id': branch_id
            }).execute()
            invoice_number = num_result.data
            prefijo, numero = invoice_number.split('-', 1)
            numero = int(numero)
        except Exception as e:
            raise ValueError(f'Error generating invoice number: {str(e)}')

        # Fechas
        issue_date = data.get('issue_date', date.today().isoformat())
        due_date = data.get('due_date')
        if not due_date:
            credit_days = customer.get('credit_days', 30)
            if isinstance(issue_date, str):
                issue_date_obj = datetime.strptime(issue_date, '%Y-%m-%d').date()
            else:
                issue_date_obj = issue_date
            due_date = (issue_date_obj + timedelta(days=credit_days)).isoformat()

        # Datos de la factura
        invoice_data = {
            'company_id': company_id,
            'branch_id': branch_id,
            'customer_id': customer_id,
            'invoice_number': invoice_number,
            'prefijo': prefijo,
            'numero': numero,
            'issue_date': issue_date,
            'due_date': due_date,
            'subtotal': invoice_totals['subtotal'],
            'discount_percent': global_discount,
            'discount_amount': invoice_totals['discount_amount'],
            'tax_amount': invoice_totals['tax_amount'],
            'total': invoice_totals['total'],
            'notes': data.get('notes', ''),
            'terms': data.get('terms', ''),
            'status': 'pendiente',
            'created_by': user['id']
        }

        # Insertar factura
        invoice_result = self.supabase.table('invoices').insert(invoice_data).execute()
        if not invoice_result.data:
            raise Exception('Error creating invoice')

        invoice_id = invoice_result.data[0]['id']

        # Insertar ítems
        for item in processed_items:
            item['invoice_id'] = invoice_id

        items_result = self.supabase.table('invoice_items').insert(processed_items).execute()

        if not items_result.data:
            # Rollback manual
            self.supabase.table('invoices').delete().eq('id', invoice_id).execute()
            raise Exception('Error inserting invoice items')

        # Registrar auditoría
        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': 'create',
                'description': f'Invoice {invoice_number} created',
                'ip_address': ''
            }).execute()
        except Exception:
            pass  # No fallar por error de auditoría

        # Retornar factura completa
        return self.get_invoice(user, invoice_id)

    def void_invoice(self, user, invoice_id, reason):
        """
        Anula una factura.
        Solo puede hacerlo owner o admin de la empresa.
        """
        if not reason:
            raise ValueError('Void reason is required')

        invoice_result = self.supabase.table('invoices') \
            .select('*') \
            .eq('id', invoice_id) \
            .single() \
            .execute()

        if not invoice_result.data:
            raise ValueError('Invoice not found')

        invoice = invoice_result.data

        self._ensure_void_access(user, invoice['company_id'])

        # Validar estado actual
        if invoice['status'] == 'voided':
            raise ValueError('Invoice is already voided')
        if invoice['status'] == 'pagada':
            raise ValueError('Cannot void a paid invoice')

        # Anular factura (el trigger restaura el stock automáticamente)
        update_result = self.supabase.table('invoices').update({
            'status': 'voided',
            'void_reason': reason,
            'void_date': datetime.now().isoformat(),
            'voided_by': user['id']
        }).eq('id', invoice_id).execute()

        # Registrar auditoría
        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': 'void',
                'description': f'Invoice voided. Reason: {reason}',
                'previous_data': {'status': invoice['status']},
                'new_data': {'status': 'voided', 'void_reason': reason},
                'ip_address': request.remote_addr
            }).execute()
        except Exception:
            pass

        return update_result.data[0] if update_result.data else None

    def get_stats(self, user, company_id):
        """Retorna estadísticas de facturas de una empresa."""
        self._ensure_invoice_view_access(user, company_id)
        result = self.supabase.table('invoices') \
            .select('id, total, status, issue_date') \
            .eq('company_id', company_id) \
            .execute()

        invoices = result.data or []
        today = date.today()
        first_of_month = today.replace(day=1).isoformat()

        stats = {
            'total_invoices': len(invoices),
            'pending': sum(1 for f in invoices if f['status'] == 'pendiente'),
            'paid': sum(1 for f in invoices if f['status'] == 'pagada'),
            'overdue': sum(1 for f in invoices if f['status'] == 'vencida'),
            'voided': sum(1 for f in invoices if f['status'] == 'voided'),
            'total_billed': sum(float(f['total']) for f in invoices if f['status'] != 'voided'),
            'total_pending': sum(float(f['total']) for f in invoices if f['status'] in ['pendiente', 'vencida', 'parcial']),
            'total_collected': sum(float(f['total']) for f in invoices if f['status'] == 'pagada'),
            'month_invoices': len([f for f in invoices if f['issue_date'] >= first_of_month and f['status'] != 'voided']),
            'month_total': sum(float(f['total']) for f in invoices if f['issue_date'] >= first_of_month and f['status'] != 'voided')
        }

        return stats


# ============================================================
# RUTAS HTTP
# ============================================================

@invoices_bp.route('/invoices', methods=['GET'])
@token_required
def list_invoices():
    """GET /api/invoices?company_id=X — Lista facturas con filtros."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        filters = {
            'branch_id': request.args.get('branch_id', type=int),
            'customer_id': request.args.get('customer_id', type=int),
            'status': request.args.get('status'),
            'date_from': request.args.get('date_from'),
            'date_to': request.args.get('date_to'),
            'search': request.args.get('search'),
            'limit': request.args.get('limit', type=int),
        }
        # Limpiar filtros vacíos
        filters = {k: v for k, v in filters.items() if v}

        service = InvoiceService()
        invoices = service.list_invoices(request.user, company_id, filters)
        return jsonify({'success': True, 'data': invoices}), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        print(f"❌ Error list_invoices: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>', methods=['GET'])
@token_required
def get_invoice(invoice_id):
    """GET /api/invoices/:id — Obtiene detalle completo de una factura."""
    try:
        service = InvoiceService()
        invoice = service.get_invoice(request.user, invoice_id)
        return jsonify({'success': True, 'data': invoice}), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        print(f"❌ Error get_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices', methods=['POST'])
@token_required
def create_invoice():
    """
    POST /api/invoices — Crea una nueva factura.

    Body esperado:
    {
        "company_id": 1,
        "branch_id": 1,
        "customer_id": 5,
        "issue_date": "2026-03-22",
        "items": [
            {
                "product_id": 10,
                "quantity": 5,
                "discount_percent": 0
            }
        ],
        "discount_percent": 0,
        "notes": "",
        "terms": ""
    }
    """
    try:
        service = InvoiceService()
        data = request.get_json()
        invoice = service.create_invoice(request.user, data)
        return jsonify({
            'success': True,
            'message': f'Invoice {invoice["invoice_number"]} created successfully',
            'data': invoice
        }), 201

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"❌ Error create_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>/void', methods=['PUT'])
@token_required
def void_invoice(invoice_id):
    """
    PUT /api/invoices/:id/void — Anula una factura.

    Body:
    {
        "void_reason": "Error en el cliente"
    }
    """
    try:
        data = request.get_json() or {}
        reason = data.get('void_reason')

        service = InvoiceService()
        result = service.void_invoice(request.user, invoice_id, reason)
        return jsonify({
            'success': True,
            'message': 'Invoice voided successfully',
            'data': result
        }), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"❌ Error void_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/stats', methods=['GET'])
@token_required
def stats_invoices():
    """GET /api/invoices/stats?company_id=X — Estadísticas de facturas."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        service = InvoiceService()
        stats = service.get_stats(request.user, company_id)
        return jsonify({'success': True, 'data': stats}), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        print(f"❌ Error stats_invoices: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500
    
@invoices_bp.route('/invoices/<int:invoice_id>/pdf', methods=['GET'])
@token_required
def download_invoice_pdf(invoice_id):
    """
    GET /api/invoices/:id/pdf — Genera y descarga el PDF de una factura.
    RF-12: Generación de PDF.
    """
    try:
        service = InvoiceService()
        invoice = service.get_invoice(request.user, invoice_id)

        if invoice.get('status') == 'voided':
            return jsonify({'success': False, 'error': 'Cannot generate PDF for a voided invoice'}), 400

        pdf_service = InvoicePDFService()
        pdf_bytes = pdf_service.generate(invoice)

        filename = f"Factura_{invoice.get('invoice_number', invoice_id)}.pdf"

        return send_file(
            io.BytesIO(pdf_bytes),
            mimetype='application/pdf',
            as_attachment=True,
            download_name=filename
        )
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        print(f"❌ Error download_invoice_pdf: {e}")
        import traceback; traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500
