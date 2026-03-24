"""
Servicio de Correo Electrónico (Email Service)
Maneja el envío de facturas por email y notificaciones del sistema.
Implementa RF-13 del proyecto Billify.
"""

import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders


class EmailService:
    """
    Servicio de envío de correos electrónicos.
    Configurable mediante variables de entorno SMTP.
    """

    def __init__(self):
        # Configuración SMTP desde variables de entorno
        self.smtp_host = os.getenv('SMTP_HOST', 'smtp.gmail.com')
        self.smtp_port = int(os.getenv('SMTP_PORT', '587'))
        self.smtp_user = os.getenv('SMTP_USER', '')
        self.smtp_password = os.getenv('SMTP_PASSWORD', '')
        self.from_name = os.getenv('EMAIL_FROM_NAME', 'Billify')
        self.from_email = os.getenv('SMTP_USER', '')

    def _get_connection(self):
        """Crea y retorna una conexión SMTP autenticada."""
        server = smtplib.SMTP(self.smtp_host, self.smtp_port)
        server.ehlo()
        server.starttls()
        server.login(self.smtp_user, self.smtp_password)
        return server

    def send_invoice(self, invoice, pdf_bytes=None):
        """
        Envía una factura por email al cliente.
        Implementa RF-13: Envío por correo al cliente.

        Args:
            invoice: Diccionario con datos de la factura (ya migrado a inglés)
            pdf_bytes: Bytes del PDF generado (opcional, para adjuntar)
        """
        # Obtener email del cliente — customers.email (relación en invoice)
        customer = invoice.get('customers', {})
        customer_email = customer.get('email')

        if not customer_email:
            raise ValueError('Customer does not have an email address')

        # Obtener datos de la empresa — companies (antes empresas)
        company = invoice.get('companies', {})
        company_name = company.get('legal_name', 'Empresa')  # legal_name (antes razon_social)

        # Obtener número de factura — invoice_number (antes numero_factura)
        invoice_number = invoice.get('invoice_number', 'N/A')

        # Nombre del cliente — customers.name (antes nombre)
        customer_name = customer.get('name', 'Estimado cliente')

        subject = f'Factura {invoice_number} - {company_name}'
        body_html = self._build_invoice_email_body(invoice, company_name, customer_name)

        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f'{self.from_name} <{self.from_email}>'
        msg['To'] = customer_email

        # Adjuntar HTML
        msg.attach(MIMEText(body_html, 'html', 'utf-8'))

        # Adjuntar PDF si se proporcionó
        if pdf_bytes:
            attachment = MIMEBase('application', 'octet-stream')
            attachment.set_payload(pdf_bytes)
            encoders.encode_base64(attachment)
            attachment.add_header(
                'Content-Disposition',
                f'attachment; filename="Factura_{invoice_number}.pdf"'
            )
            msg.attach(attachment)

        # Enviar
        try:
            server = self._get_connection()
            server.sendmail(self.from_email, customer_email, msg.as_string())
            server.quit()
            return True
        except Exception as e:
            raise Exception(f'Error sending email: {str(e)}')

    def send_payment_reminder(self, invoice, customer_email, days_overdue):
        """
        Envía recordatorio de pago para facturas vencidas.
        Implementa RF-15: Recordatorios de pago.

        Args:
            invoice: Datos de la factura
            customer_email: Email del cliente
            days_overdue: Días de vencimiento
        """
        # invoice_number (antes numero_factura)
        invoice_number = invoice.get('invoice_number', 'N/A')
        total = invoice.get('total', 0)

        subject = f'Recordatorio de pago - Factura {invoice_number}'
        body_html = f"""
        <html>
        <body>
            <h2>Recordatorio de Pago</h2>
            <p>Le recordamos que la factura <strong>{invoice_number}</strong>
               tiene un saldo pendiente de <strong>RD$ {float(total):,.2f}</strong>
               con {days_overdue} días de vencimiento.</p>
            <p>Por favor, realice su pago a la brevedad posible.</p>
            <br>
            <p>Billify - Sistema de Facturación</p>
        </body>
        </html>
        """

        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f'{self.from_name} <{self.from_email}>'
        msg['To'] = customer_email
        msg.attach(MIMEText(body_html, 'html', 'utf-8'))

        try:
            server = self._get_connection()
            server.sendmail(self.from_email, customer_email, msg.as_string())
            server.quit()
            return True
        except Exception as e:
            raise Exception(f'Error sending payment reminder: {str(e)}')

    def _build_invoice_email_body(self, invoice, company_name, customer_name):
        """
        Construye el HTML del email de factura.
        Usa los nuevos nombres de campo migrados.
        """
        # issue_date (antes fecha_emision)
        issue_date = invoice.get('issue_date', '')
        # due_date (antes fecha_vencimiento)
        due_date = invoice.get('due_date', 'No especificado')
        total = invoice.get('total', 0)
        tax_amount = invoice.get('tax_amount', 0)    # tax_amount (antes itbis)
        subtotal = invoice.get('subtotal', 0)
        # invoice_number (antes numero_factura)
        invoice_number = invoice.get('invoice_number', '')

        # Construir filas de ítems
        items = invoice.get('items', [])
        items_rows = ''
        for item in items:
            # product_name / quantity / unit_price / total (nuevos nombres)
            items_rows += f"""
            <tr>
                <td style="padding: 8px; border-bottom: 1px solid #eee;">
                    {item.get('product_name', '')}
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: center;">
                    {item.get('quantity', 0)}
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">
                    RD$ {float(item.get('unit_price', 0)):,.2f}
                </td>
                <td style="padding: 8px; border-bottom: 1px solid #eee; text-align: right;">
                    RD$ {float(item.get('total', 0)):,.2f}
                </td>
            </tr>
            """

        return f"""
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #FFD100; padding: 20px; text-align: center;">
                <h1 style="color: #202020; margin: 0;">Billify</h1>
                <p style="color: #202020; margin: 5px 0;">Sistema de Facturación</p>
            </div>

            <div style="padding: 30px;">
                <p>Estimado/a <strong>{customer_name}</strong>,</p>
                <p>Adjuntamos la factura <strong>{invoice_number}</strong> de {company_name}.</p>

                <table style="width: 100%; margin: 20px 0; border-collapse: collapse;">
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">N° Factura</td>
                        <td style="padding: 10px;">{invoice_number}</td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; font-weight: bold;">Fecha Emisión</td>
                        <td style="padding: 10px;">{issue_date}</td>
                    </tr>
                    <tr style="background: #f5f5f5;">
                        <td style="padding: 10px; font-weight: bold;">Fecha Vencimiento</td>
                        <td style="padding: 10px;">{due_date}</td>
                    </tr>
                </table>

                <h3>Detalle de Productos</h3>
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
                    <p>Subtotal: <strong>RD$ {float(subtotal):,.2f}</strong></p>
                    <p>ITBIS: <strong>RD$ {float(tax_amount):,.2f}</strong></p>
                    <p style="font-size: 1.3em; color: #FFD100;">
                        TOTAL: <strong>RD$ {float(total):,.2f}</strong>
                    </p>
                </div>

                <hr style="margin: 30px 0;">
                <p style="color: #666; font-size: 0.85em; text-align: center;">
                    Este correo fue enviado automáticamente por Billify.<br>
                    Sistema de Facturación Electrónica para República Dominicana.
                </p>
            </div>
        </body>
        </html>
        """