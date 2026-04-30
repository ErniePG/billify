"""
Official payment routes module.
"""

from __future__ import annotations

from typing import Any

from flask import Blueprint, jsonify, request

from app.middleware.permissions_middleware import token_required
from app.services.PaymentService import PaymentRequestContext, PaymentService
from app.services.stripe_gateway import StripeConfigurationError, StripeGatewayError, StripeSignatureError
from app.services.stripe_payment_service import StripePaymentService

payments_bp = Blueprint('payments', __name__)


class PaymentController:
    """
    Controlador HTTP del modulo de pagos.
    """

    def __init__(self) -> None:
        self.service = PaymentService()

    def list_payments(self, user: dict[str, Any], query_args: dict[str, Any]) -> list[dict[str, Any]]:
        """
        Lista pagos con filtros opcionales.
        """
        return self.service.list_payments(user, query_args)

    def get_payment(self, user: dict[str, Any], payment_id: int) -> dict[str, Any]:
        """
        Retorna el detalle de un pago.
        """
        return self.service.get_payment(user, payment_id)

    def create_payment(
        self,
        user: dict[str, Any],
        payload: dict[str, Any] | None,
        ip_address: str = '',
        user_agent: str = '',
    ) -> dict[str, Any]:
        """
        Registra un nuevo pago.
        """
        context = PaymentRequestContext(ip_address=ip_address, user_agent=user_agent)
        return self.service.create_payment(user, payload, context)

    def get_receivables(self, user: dict[str, Any], company_id: int) -> list[dict[str, Any]]:
        """
        Retorna cuentas por cobrar de la empresa.
        """
        return self.service.get_receivables(user, company_id)

    def get_stats(self, user: dict[str, Any], company_id: int) -> dict[str, Any]:
        """
        Retorna estadisticas de pagos.
        """
        return self.service.get_stats(user, company_id)

    def send_receivable_reminder(
        self,
        user: dict[str, Any],
        invoice_id: int,
        ip_address: str = '',
        user_agent: str = '',
    ) -> dict[str, Any]:
        context = PaymentRequestContext(ip_address=ip_address, user_agent=user_agent)
        return self.service.send_receivable_reminder(user, invoice_id, context)


@payments_bp.route('/payments', methods=['GET'])
@token_required
def list_payments():
    """
    GET /api/payments
    """
    try:
        controller = PaymentController()
        payments = controller.list_payments(
            request.user,
            {
                'company_id': request.args.get('company_id', type=int),
                'invoice_id': request.args.get('invoice_id', type=int),
                'customer_id': request.args.get('customer_id', type=int),
                'payment_method': request.args.get('payment_method'),
                'status': request.args.get('status'),
                'date_from': request.args.get('date_from'),
                'date_to': request.args.get('date_to'),
                'search': request.args.get('search'),
            },
        )
        return jsonify({'success': True, 'data': payments}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error list_payments: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/payments/<int:payment_id>', methods=['GET'])
@token_required
def get_payment(payment_id: int):
    """
    GET /api/payments/:id
    """
    try:
        controller = PaymentController()
        payment = controller.get_payment(request.user, payment_id)
        return jsonify({'success': True, 'data': payment}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        print(f'Error get_payment: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/payments', methods=['POST'])
@token_required
def create_payment():
    """
    POST /api/payments
    """
    try:
        controller = PaymentController()
        payment = controller.create_payment(
            request.user,
            request.get_json(silent=True),
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify(
            {
                'success': True,
                'message': 'Payment registered successfully',
                'data': payment,
            }
        ), 201
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error create_payment: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/payments/receivables', methods=['GET'])
@token_required
def get_receivables():
    """
    GET /api/payments/receivables?company_id=X
    """
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = PaymentController()
        receivables = controller.get_receivables(request.user, company_id)
        return jsonify({'success': True, 'data': receivables}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error get_receivables: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/payments/receivables/<int:invoice_id>/send-reminder', methods=['POST'])
@token_required
def send_receivable_reminder(invoice_id: int):
    """POST /api/payments/receivables/:invoice_id/send-reminder"""
    try:
        controller = PaymentController()
        payload = controller.send_receivable_reminder(
            request.user,
            invoice_id,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'data': payload}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error send_receivable_reminder: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/payments/stats', methods=['GET'])
@token_required
def get_payment_stats():
    """
    GET /api/payments/stats?company_id=X
    """
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = PaymentController()
        stats = controller.get_stats(request.user, company_id)
        return jsonify({'success': True, 'data': stats}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error get_payment_stats: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500

@payments_bp.route('/public/invoices/<int:invoice_id>/pay/<verification_code>', methods=['POST'])
def create_public_invoice_checkout_session(invoice_id: int, verification_code: str):
    """POST /api/public/invoices/:id/pay/:code - Crea Checkout Session para la factura."""
    try:
        service = StripePaymentService()
        payload = service.create_public_checkout_session(invoice_id, verification_code)
        return jsonify({'success': True, 'data': payload}), 200
    except (ValueError, StripeConfigurationError, StripeGatewayError) as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error create_public_invoice_checkout_session: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/public/invoices/<int:invoice_id>/pay/<verification_code>/status', methods=['GET'])
def get_public_invoice_checkout_status(invoice_id: int, verification_code: str):
    """GET /api/public/invoices/:id/pay/:code/status?session_id=cs_xxx"""
    try:
        session_id = str(request.args.get('session_id') or '').strip()
        if not session_id:
            return jsonify({'success': False, 'error': 'session_id is required'}), 400

        service = StripePaymentService()
        payload = service.get_public_checkout_status(invoice_id, verification_code, session_id)
        return jsonify({'success': True, 'data': payload}), 200
    except (ValueError, StripeConfigurationError, StripeGatewayError) as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error get_public_invoice_checkout_status: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@payments_bp.route('/public/payments/stripe/webhook', methods=['POST'])
def stripe_webhook():
    """POST /api/public/payments/stripe/webhook - Confirma pagos desde Stripe."""
    try:
        payload = request.get_data(as_text=True)
        signature = request.headers.get('Stripe-Signature')
        service = StripePaymentService()
        result = service.handle_webhook(payload, signature)
        return jsonify({'success': True, 'data': result}), 200
    except StripeSignatureError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except (ValueError, StripeConfigurationError, StripeGatewayError) as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error stripe_webhook: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500
