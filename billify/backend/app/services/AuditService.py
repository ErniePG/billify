"""
Servicio de Auditoría (Audit Service)
Registra todas las acciones importantes del sistema.
Implementa RF-19 del proyecto Billify.
Trabaja con la tabla invoice_audit (antes auditoria_facturas).
"""

from datetime import datetime
from app.core.supabase import get_supabase_client
from app.utils.safe_logging import safe_print


class AuditService:
    """
    Servicio de registro de auditoría para facturas.
    Registra: creación, edición, anulación, envío de email, pagos.
    """

    def __init__(self):
        self.supabase = get_supabase_client()

    def log(self, invoice_id=None, user_id=None, action='', description='',
            previous_data=None, new_data=None, ip_address='', user_agent=''):
        """
        Registra una acción en invoice_audit (antes auditoria_facturas).

        Args:
            invoice_id: ID de la factura
            user_id: UUID del usuario que realizó la acción
            action: Tipo de acción (action, antes accion):
                    'create', 'edit', 'void', 'pay', 'send_email'
            description: Descripción legible (description, antes descripcion)
            previous_data: Datos anteriores en JSON (previous_data, antes datos_anteriores)
            new_data: Datos nuevos en JSON (new_data, antes datos_nuevos)
            ip_address: Dirección IP del request
            user_agent: User agent del browser
        """
        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,      # invoice_id (antes factura_id)
                'user_id': user_id,
                'action': action,              # action (antes accion)
                'description': description,    # description (antes descripcion)
                'previous_data': previous_data,# previous_data (antes datos_anteriores)
                'new_data': new_data,          # new_data (antes datos_nuevos)
                'ip_address': ip_address,
                'user_agent': user_agent,
                'created_at': datetime.now().isoformat()
            }).execute()
        except Exception as e:
            # El error de auditoría nunca debe interrumpir la operación principal
            safe_print('WARNING Audit log error (non-critical):', e)

    def log_event(self, user_id, action, description, company_id=None, module='', record_id=None,
                 previous_data=None, new_data=None, ip_address='', user_agent=''):
        """Registra un evento transversal del sistema reutilizando invoice_audit."""
        event_data = {
            **(new_data or {}),
            '_audit_meta': {
                'company_id': company_id,
                'module': module,
                'record_id': record_id,
            },
        }
        self.log(
            invoice_id=None,
            user_id=user_id,
            action=action,
            description=description,
            previous_data=previous_data,
            new_data=event_data,
            ip_address=ip_address,
            user_agent=user_agent,
        )

    def log_create(self, invoice_id, user_id, invoice_number, ip=''):
        """Registra la creación de una factura."""
        self.log(
            invoice_id=invoice_id,
            user_id=user_id,
            action='create',
            description=f'Invoice {invoice_number} created',
            ip_address=ip
        )

    def log_void(self, invoice_id, user_id, invoice_number, void_reason,
                 previous_status, ip=''):
        """Registra la anulación de una factura."""
        self.log(
            invoice_id=invoice_id,
            user_id=user_id,
            action='void',
            description=f'Invoice {invoice_number} voided. Reason: {void_reason}',
            previous_data={'status': previous_status},
            new_data={'status': 'voided', 'void_reason': void_reason},
            ip_address=ip
        )

    def log_payment(self, invoice_id, user_id, invoice_number, amount, method, ip=''):
        """Registra un pago aplicado a una factura."""
        self.log(
            invoice_id=invoice_id,
            user_id=user_id,
            action='pay',
            description=f'Payment of RD$ {amount} via {method} applied to {invoice_number}',
            new_data={'amount': amount, 'payment_method': method},
            ip_address=ip
        )

    def log_email_sent(self, invoice_id, user_id, invoice_number, customer_email, ip=''):
        """Registra el envío de factura por email."""
        self.log(
            invoice_id=invoice_id,
            user_id=user_id,
            action='send_email',
            description=f'Invoice {invoice_number} sent to {customer_email}',
            new_data={'sent_to': customer_email},
            ip_address=ip
        )

    def get_invoice_history(self, invoice_id):
        """
        Retorna el historial de auditoría de una factura.
        """
        result = self.supabase.table('invoice_audit') \
            .select('*, users:user_id(first_name, last_name, email)') \
            .eq('invoice_id', invoice_id) \
            .order('created_at', desc=False) \
            .execute()

        return result.data or []

