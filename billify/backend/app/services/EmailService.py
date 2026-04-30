"""
Email service for invoices and payment reminders.
"""

from __future__ import annotations

import os
import re
import smtplib
from email import encoders
from email.mime.base import MIMEBase
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from flask import current_app, has_app_context
from html import escape
from app.core.config import config as env_config
from app.utils.invoice_verification import build_invoice_verification_code, build_invoice_verification_url

TEMPLATE_TOKEN_PATTERN = re.compile(r'{{\s*([a-zA-Z0-9_]+)\s*}}')


class EmailService:
    """
    Servicio de envio de correos soportando facturas y recordatorios.
    """

    def __init__(self):
        self.smtp_host = self._read_setting('MAIL_SERVER', 'smtp.gmail.com', fallback_env='SMTP_HOST')
        self.smtp_port = int(self._read_setting('MAIL_PORT', '587', fallback_env='SMTP_PORT'))
        self.smtp_user = self._read_setting('MAIL_USERNAME', '', fallback_env='SMTP_USER')
        self.smtp_password = self._read_setting('MAIL_PASSWORD', '', fallback_env='SMTP_PASSWORD')
        self.use_tls = str(self._read_setting('MAIL_USE_TLS', 'true')).strip().lower() not in ('false', '0', 'no')
        self.use_ssl = str(self._read_setting('MAIL_USE_SSL', 'false')).strip().lower() in ('true', '1', 'yes')
        self.from_name = self._read_setting('EMAIL_FROM_NAME', 'Billify')
        configured_sender = env_config('MAIL_DEFAULT_SENDER', default='') or os.getenv('MAIL_DEFAULT_SENDER', '')
        if not configured_sender and has_app_context():
            app_sender = current_app.config.get('MAIL_DEFAULT_SENDER')
            if app_sender and app_sender != 'noreply@billify.com':
                configured_sender = app_sender
        self.from_email = (
            configured_sender
            or self.smtp_user
        )

    @staticmethod
    def _read_setting(key: str, default='', fallback_env: str | None = None):
        if has_app_context():
            value = current_app.config.get(key)
            if value not in (None, ''):
                return value

        value = env_config(key, default=None)
        if value not in (None, ''):
            return value

        if fallback_env:
            fallback_value = os.getenv(fallback_env, '')
            if fallback_value not in (None, ''):
                return fallback_value

        direct_env = os.getenv(key, '')
        if direct_env not in (None, ''):
            return direct_env

        return default

    def is_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_port and self.smtp_user and self.smtp_password and self.from_email)

    def _get_missing_config(self) -> list[str]:
        missing = []

        if not self.smtp_host:
            missing.append('MAIL_SERVER')
        if not self.smtp_port:
            missing.append('MAIL_PORT')
        if not self.smtp_user:
            missing.append('MAIL_USERNAME')
        if not self.smtp_password:
            missing.append('MAIL_PASSWORD')
        if not self.from_email:
            missing.append('MAIL_DEFAULT_SENDER')

        return missing

    def _ensure_configured(self) -> None:
        missing = self._get_missing_config()
        if not missing:
            return

        raise ValueError(
            'Email service is not configured. '
            f"Missing: {', '.join(missing)}. "
            'The invoice is sent to the customer email, but you must configure the sender account first in backend/.env.'
        )

    def _get_connection(self):
        self._ensure_configured()
        if self.use_ssl:
            server = smtplib.SMTP_SSL(self.smtp_host, self.smtp_port)
        else:
            server = smtplib.SMTP(self.smtp_host, self.smtp_port)
        server.ehlo()
        if self.use_tls and not self.use_ssl:
            server.starttls()
            server.ehlo()
        server.login(self.smtp_user, self.smtp_password)
        return server

    @staticmethod
    def _format_smtp_error_detail(error) -> str:
        detail = getattr(error, 'smtp_error', b'')
        if isinstance(detail, bytes):
            detail = detail.decode('utf-8', errors='ignore')
        detail = str(detail or '').strip()
        code = getattr(error, 'smtp_code', None)
        if code and detail:
            return f'{code} {detail}'
        if code:
            return str(code)
        return detail

    def _deliver_message(self, msg, recipients, action_label='email'):
        """Envia un mensaje SMTP y normaliza errores de red/autenticacion."""
        try:
            server = self._get_connection()
            server.sendmail(self.from_email, recipients, msg.as_bytes())
            server.quit()
            return True
        except smtplib.SMTPAuthenticationError as error:
            detail = self._format_smtp_error_detail(error)
            raise ValueError(
                'SMTP authentication failed. '
                'Check that Gmail 2-Step Verification is enabled and that MAIL_PASSWORD is a valid App Password. '
                f'Detail: {detail}'
            ) from error
        except smtplib.SMTPException as error:
            raise ValueError(
                f'{action_label.capitalize()} delivery failed. Check MAIL_SERVER, MAIL_PORT and the sender account. Detail: {error}'
            ) from error
        except OSError as error:
            raise ValueError(
                f'{action_label.capitalize()} connection failed. The operating system blocked the SMTP connection or the port is unavailable. Detail: {error}'
            ) from error
        except Exception as error:
            raise Exception(f'Error sending {action_label}: {error}') from error

    @staticmethod
    def _format_money(amount, currency='RD$') -> str:
        return f"{currency} {float(amount or 0):,.2f}"

    @staticmethod
    def _render_template(template, context, fallback='') -> str:
        base_template = str(template or fallback or '').strip()
        if not base_template:
            return ''

        def replace_token(match):
            key = match.group(1)
            return str(context.get(key, '') or '')

        return TEMPLATE_TOKEN_PATTERN.sub(replace_token, base_template).strip()

    @staticmethod
    def _template_to_html(text: str) -> str:
        blocks = [block.strip() for block in str(text or '').split('\n\n') if block.strip()]
        if not blocks:
            return ''

        html_blocks = []
        for block in blocks:
            line_html = '<br>'.join(escape(line.strip()) for line in block.splitlines() if line.strip())
            if line_html:
                html_blocks.append(
                    f'<p style="margin: 0 0 16px; color: #555; line-height: 1.7;">{line_html}</p>'
                )
        return ''.join(html_blocks)

    def send_invoice(self, invoice, pdf_bytes=None, settings=None):
        """
        Envia una factura al correo del cliente.
        """
        settings = settings or {}
        customer = invoice.get('customers', {}) or {}
        company = invoice.get('companies', {}) or {}

        customer_email = customer.get('email')
        if not customer_email:
            raise ValueError('Customer does not have an email address')

        company_name = company.get('legal_name', 'Empresa')
        invoice_number = invoice.get('invoice_number', 'N/A')
        customer_name = customer.get('name', 'Estimado cliente')
        currency = invoice.get('currency') or settings.get('currency', 'RD$')
        due_date = invoice.get('due_date') or 'No especificado'
        total = self._format_money(invoice.get('net_total', invoice.get('total', 0)), currency)
        verification_code = build_invoice_verification_code(invoice)
        verification_url = build_invoice_verification_url(invoice)
        reply_to = settings.get('email_reply_to') or company.get('email') or self.from_email
        cc_email = settings.get('email_cc') or ''
        email_signature = settings.get('email_signature') or ''

        template_context = {
            'company_name': company_name,
            'customer_name': customer_name,
            'invoice_number': invoice_number,
            'due_date': str(due_date),
            'total': total,
            'verification_code': verification_code,
            'verification_url': verification_url,
        }

        subject = self._render_template(
            settings.get('invoice_email_subject_template'),
            template_context,
            fallback=f'Factura {invoice_number} - {company_name}',
        )
        intro_html = self._template_to_html(
            self._render_template(
                settings.get('invoice_email_message_template'),
                template_context,
                fallback=(
                    'Hola {{customer_name}},\n\n'
                    'Adjuntamos la factura {{invoice_number}} emitida por {{company_name}} '
                    'por un total de {{total}}.\n\n'
                    'Fecha de vencimiento: {{due_date}}.\n\n'
                    'Gracias por tu confianza.'
                ),
            )
        )
        body_html = self._build_invoice_email_body(
            invoice,
            company_name,
            customer_name,
            currency=currency,
            email_signature=email_signature,
            intro_html=intro_html,
        )

        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f'{self.from_name} <{self.from_email}>'
        msg['To'] = customer_email
        msg['Reply-To'] = reply_to

        recipients = [customer_email]
        if cc_email:
            msg['Cc'] = cc_email
            recipients.append(cc_email)

        msg.attach(MIMEText(body_html, 'html', 'utf-8'))

        if pdf_bytes:
            attachment = MIMEBase('application', 'octet-stream')
            attachment.set_payload(pdf_bytes)
            encoders.encode_base64(attachment)
            attachment.add_header(
                'Content-Disposition',
                f'attachment; filename="Factura_{invoice_number}.pdf"',
            )
            msg.attach(attachment)
        return self._deliver_message(msg, recipients, action_label='invoice email')

    def send_payment_receipt(self, payment, settings=None):
        """
        Envia un recibo de pago al correo del cliente.
        """
        settings = settings or {}
        customer = payment.get('customers', {}) or {}
        invoice = payment.get('invoices', {}) or {}

        customer_email = customer.get('email')
        if not customer_email:
            raise ValueError('Customer does not have an email address')

        company_name = settings.get('company_name') or 'Empresa'
        company_email = settings.get('company_email') or self.from_email
        invoice_number = invoice.get('invoice_number', 'N/A')
        customer_name = customer.get('name', 'Estimado cliente')
        currency = payment.get('currency') or invoice.get('currency') or settings.get('currency', 'RD$')
        amount_paid = self._format_money(payment.get('amount', 0), currency)
        pending_balance = self._format_money(payment.get('invoice_pending_balance', 0), currency)
        payment_date = payment.get('payment_date', '')
        payment_method = str(payment.get('payment_method', 'N/A')).replace('_', ' ').title()
        reply_to = settings.get('email_reply_to') or company_email or self.from_email
        cc_email = settings.get('email_cc') or ''
        email_signature = settings.get('email_signature') or ''

        template_context = {
            'company_name': company_name,
            'customer_name': customer_name,
            'invoice_number': invoice_number,
            'amount_paid': amount_paid,
            'pending_balance': pending_balance,
            'payment_date': str(payment_date),
            'payment_method': payment_method,
        }

        subject = self._render_template(
            settings.get('payment_receipt_subject_template'),
            template_context,
            fallback=f'Recibo de pago - Factura {invoice_number}',
        )
        intro_html = self._template_to_html(
            self._render_template(
                settings.get('payment_receipt_message_template'),
                template_context,
                fallback=(
                    'Hola {{customer_name}},\n\n'
                    'Confirmamos un pago de {{amount_paid}} aplicado a la factura '
                    '{{invoice_number}} de {{company_name}}.\n\n'
                    'Balance pendiente: {{pending_balance}}.\n\n'
                    'Gracias por tu pago.'
                ),
            )
        )
        body_html = self._build_payment_receipt_email_body(
            payment,
            company_name,
            customer_name,
            currency=currency,
            email_signature=email_signature,
            intro_html=intro_html,
        )

        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f'{self.from_name} <{self.from_email}>'
        msg['To'] = customer_email
        msg['Reply-To'] = reply_to

        recipients = [customer_email]
        if cc_email:
            msg['Cc'] = cc_email
            recipients.append(cc_email)

        msg.attach(MIMEText(body_html, 'html', 'utf-8'))
        return self._deliver_message(msg, recipients, action_label='payment receipt')

    def send_payment_reminder(self, invoice, customer_email, days_overdue):
        """
        Envia recordatorio de pago para facturas vencidas.
        """
        invoice_number = invoice.get('invoice_number', 'N/A')
        total = invoice.get('net_total', invoice.get('total', 0))
        currency = invoice.get('currency', 'RD$')

        subject = f'Recordatorio de pago - Factura {invoice_number}'
        body_html = f"""
        <html>
        <body>
            <h2>Recordatorio de Pago</h2>
            <p>La factura <strong>{escape(str(invoice_number))}</strong>
               mantiene un saldo pendiente de <strong>{currency} {float(total):,.2f}</strong>
               y ya tiene {int(days_overdue)} dia(s) de vencimiento.</p>
            <p>Por favor, regulariza el pago a la brevedad posible.</p>
            <br>
            <p>Billify</p>
        </body>
        </html>
        """

        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f'{self.from_name} <{self.from_email}>'
        msg['To'] = customer_email
        msg.attach(MIMEText(body_html, 'html', 'utf-8'))
        return self._deliver_message(msg, [customer_email], action_label='payment reminder')

    def _build_invoice_email_body(self, invoice, company_name, customer_name, currency='RD$', email_signature='', intro_html=''):
        issue_date = invoice.get('issue_date', '')
        due_date = invoice.get('due_date', 'No especificado')
        total = invoice.get('net_total', invoice.get('total', 0))
        gross_total = invoice.get('gross_total', total)
        tax_amount = invoice.get('tax_amount', 0)
        subtotal = invoice.get('subtotal', 0)
        exempt_subtotal = invoice.get('exempt_subtotal', 0)
        retention_amount = invoice.get('retention_amount', 0)
        invoice_number = invoice.get('invoice_number', '')
        terms = invoice.get('terms', '')
        notes = invoice.get('notes', '')
        verification_code = build_invoice_verification_code(invoice)
        verification_url = build_invoice_verification_url(invoice)

        items = invoice.get('items', []) or []
        items_rows = ''
        for item in items:
            items_rows += f"""
            <tr>
                <td style="padding: 8px; border-bottom: 1px solid #eee;">
                    {escape(str(item.get('product_name', '')))}
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">
                    {item.get('quantity', 0)}
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">
                    {currency} {float(item.get('unit_price', 0)):,.2f}
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">
                    {currency} {float(item.get('total', 0)):,.2f}
                </td>
            </tr>
            """

        signature_block = ''
        if str(email_signature).strip():
            signature_lines = '<br>'.join(
                escape(line.strip())
                for line in str(email_signature).splitlines()
                if line.strip()
            )
            if signature_lines:
                signature_block = f'<p style="margin-top: 28px;">{signature_lines}</p>'

        notes_block = ''
        if notes:
            notes_block = f"""
            <div style="margin-top: 24px; padding: 16px; background: #FFF9E1; border: 1px solid #F3D34A; border-radius: 12px;">
                <p style="margin: 0 0 8px; font-weight: bold; color: #202020;">Notas</p>
                <p style="margin: 0; color: #555;">{escape(str(notes))}</p>
            </div>
            """

        terms_block = ''
        if terms:
            terms_block = f"""
            <div style="margin-top: 16px; padding: 16px; background: #FFFDF5; border: 1px solid #F3D34A; border-radius: 12px;">
                <p style="margin: 0 0 8px; font-weight: bold; color: #202020;">Terminos y condiciones</p>
                <p style="margin: 0; color: #555;">{escape(str(terms))}</p>
            </div>
            """

        verification_block = f"""
            <div style="margin-top: 20px; padding: 18px; background: #FFF9E1; border: 1px solid #F3D34A; border-radius: 14px;">
                <p style="margin: 0 0 8px; font-weight: bold; color: #202020;">Verificacion publica</p>
                <p style="margin: 0 0 12px; color: #555;">
                    Abre este enlace para validar la factura en una vista publica de Billify.
                </p>
                <p style="margin: 0 0 10px;">
                    <a href="{escape(verification_url)}" style="color: #9A7200; font-weight: bold; word-break: break-all;">
                        {escape(verification_url)}
                    </a>
                </p>
                <p style="margin: 0; color: #555;">Codigo de verificacion: <strong>{escape(verification_code)}</strong></p>
            </div>
            """

        return f"""
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #FFD100; padding: 20px; text-align: center;">
                <h1 style="color: #202020; margin: 0;">Billify</h1>
                <p style="color: #202020; margin: 5px 0;">Sistema de facturacion</p>
            </div>

            <div style="padding: 30px;">
                {intro_html or f'<p>Estimado/a <strong>{escape(str(customer_name))}</strong>,</p><p>Adjuntamos la factura <strong>{escape(str(invoice_number))}</strong> de {escape(str(company_name))}.</p>'}

                <table style="width: 100%; margin: 20px 0; border-collapse: collapse;">
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">No. Factura</td>
                        <td style="padding: 10px;">{escape(str(invoice_number))}</td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; font-weight: bold;">Fecha Emision</td>
                        <td style="padding: 10px;">{escape(str(issue_date))}</td>
                    </tr>
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">Fecha Vencimiento</td>
                        <td style="padding: 10px;">{escape(str(due_date))}</td>
                    </tr>
                </table>

                <h3>Detalle de productos</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background: #FFD100; color: #202020;">
                            <th style="padding: 10px; text-align: left;">Producto</th>
                            <th style="padding: 10px; text-align: center;">Cant.</th>
                            <th style="padding: 10px; text-align: right;">P. Unit.</th>
                            <th style="padding: 10px; text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items_rows}
                    </tbody>
                </table>

                <div style="text-align: right; margin-top: 20px;">
                    <p>Subtotal: <strong>{currency} {float(subtotal):,.2f}</strong></p>
                    {f'<p>Exento: <strong>{currency} {float(exempt_subtotal):,.2f}</strong></p>' if float(exempt_subtotal or 0) > 0 else ''}
                    <p>ITBIS: <strong>{currency} {float(tax_amount):,.2f}</strong></p>
                    {f'<p>Total bruto: <strong>{currency} {float(gross_total):,.2f}</strong></p>' if float(gross_total or 0) != float(total or 0) else ''}
                    {f'<p>Retencion: <strong>- {currency} {float(retention_amount):,.2f}</strong></p>' if float(retention_amount or 0) > 0 else ''}
                    <p style="font-size: 1.3em; color: #C89A00;">
                        TOTAL: <strong>{currency} {float(total):,.2f}</strong>
                    </p>
                </div>

                {notes_block}
                {terms_block}
                {verification_block}
                {signature_block}

                <hr style="margin: 30px 0;">
                <p style="color: #666; font-size: 0.85em; text-align: center;">
                    Este correo fue enviado automaticamente por Billify.
                </p>
            </div>
        </body>
        </html>
        """

    def _build_payment_receipt_email_body(self, payment, company_name, customer_name, currency='RD$', email_signature='', intro_html=''):
        invoice = payment.get('invoices', {}) or {}
        amount = float(payment.get('amount', 0) or 0)
        pending_balance = float(payment.get('invoice_pending_balance', 0) or 0)
        invoice_number = invoice.get('invoice_number', '')
        payment_date = payment.get('payment_date', '')
        payment_method = payment.get('payment_method', 'N/A')
        payment_reference = payment.get('payment_reference') or 'Sin referencia'

        signature_block = ''
        if str(email_signature).strip():
            signature_lines = '<br>'.join(
                escape(line.strip())
                for line in str(email_signature).splitlines()
                if line.strip()
            )
            if signature_lines:
                signature_block = f'<p style="margin-top: 28px;">{signature_lines}</p>'

        return f"""
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #FFD100; padding: 20px; text-align: center;">
                <h1 style="color: #202020; margin: 0;">Billify</h1>
                <p style="color: #202020; margin: 5px 0;">Recibo de pago</p>
            </div>

            <div style="padding: 30px;">
                {intro_html or f'<p>Hola <strong>{escape(str(customer_name))}</strong>,</p><p>Confirmamos que recibimos un pago aplicado a tu factura <strong>{escape(str(invoice_number))}</strong> de {escape(str(company_name))}.</p>'}

                <table style="width: 100%; margin: 20px 0; border-collapse: collapse;">
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">Fecha de pago</td>
                        <td style="padding: 10px;">{escape(str(payment_date))}</td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; font-weight: bold;">Metodo</td>
                        <td style="padding: 10px;">{escape(str(payment_method).replace('_', ' ').title())}</td>
                    </tr>
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">Referencia</td>
                        <td style="padding: 10px;">{escape(str(payment_reference))}</td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; font-weight: bold;">Monto aplicado</td>
                        <td style="padding: 10px;"><strong>{currency} {amount:,.2f}</strong></td>
                    </tr>
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">Balance pendiente</td>
                        <td style="padding: 10px;">{currency} {pending_balance:,.2f}</td>
                    </tr>
                </table>

                <div style="margin-top: 20px; padding: 16px; background: #FFF9E1; border: 1px solid #F3D34A; border-radius: 12px;">
                    <p style="margin: 0 0 8px; font-weight: bold; color: #202020;">Factura relacionada</p>
                    <p style="margin: 0; color: #555;">{escape(str(invoice_number))}</p>
                </div>

                {signature_block}

                <hr style="margin: 30px 0;">
                <p style="color: #666; font-size: 0.85em; text-align: center;">
                    Este recibo fue enviado automaticamente por Billify.
                </p>
            </div>
        </body>
        </html>
        """






