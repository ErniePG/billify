"""
Servicio de Generación de PDF para Facturas (Invoice PDF Service)
Implementa RF-12: Generación de PDF de facturas.
Usa ReportLab para crear PDFs con el diseño Sunflower de Billify.
"""

import io
from decimal import Decimal
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch, cm
from reportlab.lib.colors import HexColor, white, black
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_RIGHT, TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    HRFlowable, KeepTogether
)
from reportlab.graphics.shapes import Drawing, Rect
from reportlab.graphics import renderPDF


# ============================================================
# PALETA DE COLORES — Sunflower Theme
# ============================================================
COLOR_PRIMARY    = HexColor('#FFD100')   # Amarillo sunflower
COLOR_DARK       = HexColor('#202020')   # Negro casi puro
COLOR_DARK_LIGHT = HexColor('#333533')   # Gris oscuro
COLOR_LIGHT_BG   = HexColor('#FFFBEB')   # Fondo amarillo muy claro
COLOR_BORDER     = HexColor('#E5D200')   # Borde dorado
COLOR_GREEN      = HexColor('#10B981')   # Pagada
COLOR_YELLOW     = HexColor('#F59E0B')   # Pendiente
COLOR_RED        = HexColor('#EF4444')   # Vencida
COLOR_GRAY       = HexColor('#9CA3AF')   # Anulada
COLOR_WHITE      = white


# ============================================================
# CLASE: InvoicePDFService
# Genera el PDF completo de una factura
# ============================================================

class InvoicePDFService:
    """
    Servicio que genera el PDF de una factura usando ReportLab.
    Implementa el diseño visual Sunflower de Billify.
    """

    def __init__(self):
        # Configuración de página
        self.page_width, self.page_height = letter
        self.margin = 0.75 * inch

    def generate(self, invoice: dict) -> bytes:
        """
        Genera el PDF de una factura y retorna los bytes.

        Args:
            invoice: Diccionario con datos completos de la factura.
                     Incluye relaciones: customers, companies, branches, items.

        Returns:
            bytes: Contenido del PDF listo para enviar o descargar.
        """
        buffer = io.BytesIO()

        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            leftMargin=self.margin,
            rightMargin=self.margin,
            topMargin=self.margin,
            bottomMargin=self.margin,
            title=f"Factura {invoice.get('invoice_number', '')}",
            author='Billify'
        )

        # Construir el contenido del PDF
        story = []
        story += self._build_header(invoice)
        story.append(Spacer(1, 0.3 * inch))
        story += self._build_invoice_info(invoice)
        story.append(Spacer(1, 0.2 * inch))
        story += self._build_items_table(invoice)
        story.append(Spacer(1, 0.2 * inch))
        story += self._build_totals(invoice)
        story.append(Spacer(1, 0.3 * inch))
        story += self._build_notes(invoice)
        story += self._build_footer(invoice)

        doc.build(story)
        buffer.seek(0)
        return buffer.read()

    # --------------------------------------------------------
    # SECCIÓN: Encabezado con logo/nombre empresa
    # --------------------------------------------------------

    def _build_header(self, invoice: dict) -> list:
        """Construye el encabezado con datos de la empresa y número de factura."""
        company = invoice.get('companies', {}) or {}
        invoice_number = invoice.get('invoice_number', 'N/A')
        status = invoice.get('status', 'pendiente')

        # Color del estado
        status_colors = {
            'pagada': COLOR_GREEN,
            'pendiente': COLOR_YELLOW,
            'vencida': COLOR_RED,
            'parcial': HexColor('#3B82F6'),
            'voided': COLOR_GRAY,
        }
        status_labels = {
            'pagada': 'PAGADA',
            'pendiente': 'PENDIENTE',
            'vencida': 'VENCIDA',
            'parcial': 'PAGO PARCIAL',
            'voided': 'ANULADA',
        }
        status_color = status_colors.get(status, COLOR_GRAY)
        status_label = status_labels.get(status, status.upper())

        # Tabla del encabezado: empresa izquierda, nro factura derecha
        company_name = company.get('legal_name', 'Empresa')
        company_rnc = company.get('rnc', '')
        company_address = company.get('address', '')
        company_phone = company.get('phone', '')
        company_email = company.get('email', '')

        # Columna izquierda: datos de empresa
        left_content = [
            Paragraph(
                f'<font size="18" color="#202020"><b>{company_name}</b></font>',
                ParagraphStyle('co_name', fontName='Helvetica-Bold')
            ),
        ]
        if company_rnc:
            left_content.append(
                Paragraph(f'<font size="9" color="#333533">RNC: {company_rnc}</font>',
                          ParagraphStyle('co_rnc'))
            )
        if company_address:
            left_content.append(
                Paragraph(f'<font size="9" color="#333533">{company_address}</font>',
                          ParagraphStyle('co_addr'))
            )
        if company_phone:
            left_content.append(
                Paragraph(f'<font size="9" color="#333533">Tel: {company_phone}</font>',
                          ParagraphStyle('co_phone'))
            )
        if company_email:
            left_content.append(
                Paragraph(f'<font size="9" color="#333533">{company_email}</font>',
                          ParagraphStyle('co_email'))
            )

        # Columna derecha: número de factura y estado
        right_style = ParagraphStyle(
            'right_inv',
            alignment=TA_RIGHT,
            fontName='Helvetica-Bold'
        )
        right_content = [
            Paragraph(
                f'<font size="22" color="#FFD100"><b>FACTURA</b></font>',
                right_style
            ),
            Paragraph(
                f'<font size="14" color="#202020"><b>{invoice_number}</b></font>',
                right_style
            ),
            Spacer(1, 6),
        ]

        # Badge de estado
        right_content.append(
            Paragraph(
                f'<font size="10" color="{status_color.hexval() if hasattr(status_color, "hexval") else "#202020"}"><b>{status_label}</b></font>',
                right_style
            )
        )

        # Tabla principal del header
        header_table = Table(
            [[left_content, right_content]],
            colWidths=[3.8 * inch, 3.0 * inch]
        )
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        # Línea decorativa amarilla debajo del header
        hr = HRFlowable(
            width='100%',
            thickness=4,
            color=COLOR_PRIMARY,
            spaceAfter=0
        )

        return [header_table, Spacer(1, 0.15 * inch), hr]

    # --------------------------------------------------------
    # SECCIÓN: Información de factura y cliente
    # --------------------------------------------------------

    def _build_invoice_info(self, invoice: dict) -> list:
        """Construye el bloque con datos del cliente y fechas."""
        customer = invoice.get('customers', {}) or {}
        branch = invoice.get('branches', {}) or {}

        # Formatear fechas
        issue_date = self._format_date(invoice.get('issue_date', ''))
        due_date = self._format_date(invoice.get('due_date', ''))

        label_style = ParagraphStyle(
            'label', fontSize=8, fontName='Helvetica-Bold',
            textColor=COLOR_DARK_LIGHT
        )
        value_style = ParagraphStyle(
            'value', fontSize=10, fontName='Helvetica',
            textColor=COLOR_DARK
        )

        # Bloque CLIENTE
        customer_name = customer.get('name', 'N/A')
        customer_id = customer.get('id_number', '')
        customer_id_type = customer.get('id_type', '').upper()
        customer_email = customer.get('email', '')
        customer_phone = customer.get('phone', '')
        customer_address = customer.get('address', '')

        client_data = [
            [Paragraph('FACTURAR A:', label_style), ''],
            [Paragraph(f'<b>{customer_name}</b>', value_style), ''],
        ]
        if customer_id:
            client_data.append([
                Paragraph(f'{customer_id_type}: {customer_id}', value_style), ''
            ])
        if customer_address:
            client_data.append([
                Paragraph(customer_address, value_style), ''
            ])
        if customer_phone:
            client_data.append([
                Paragraph(f'Tel: {customer_phone}', value_style), ''
            ])
        if customer_email:
            client_data.append([
                Paragraph(customer_email, value_style), ''
            ])

        # Bloque FECHAS y SUCURSAL
        dates_data = [
            [Paragraph('FECHA EMISIÓN:', label_style),
             Paragraph(issue_date, value_style)],
            [Paragraph('FECHA VENCIMIENTO:', label_style),
             Paragraph(due_date, value_style)],
        ]
        if branch.get('name'):
            dates_data.append([
                Paragraph('SUCURSAL:', label_style),
                Paragraph(branch['name'], value_style)
            ])

        client_table = Table(client_data, colWidths=[2.8 * inch, 1.0 * inch])
        client_table.setStyle(TableStyle([
            ('TOPPADDING', (0, 0), (-1, -1), 2),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
            ('BACKGROUND', (0, 0), (-1, -1), COLOR_LIGHT_BG),
            ('BOX', (0, 0), (-1, -1), 1, COLOR_BORDER),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ]))

        dates_table = Table(dates_data, colWidths=[1.6 * inch, 1.5 * inch])
        dates_table.setStyle(TableStyle([
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
            ('BACKGROUND', (0, 0), (-1, -1), COLOR_LIGHT_BG),
            ('BOX', (0, 0), (-1, -1), 1, COLOR_BORDER),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ]))

        # Combinar en una fila
        info_table = Table(
            [[client_table, '', dates_table]],
            colWidths=[3.8 * inch, 0.4 * inch, 3.1 * inch]
        )
        info_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        return [info_table]

    # --------------------------------------------------------
    # SECCIÓN: Tabla de ítems
    # --------------------------------------------------------

    def _build_items_table(self, invoice: dict) -> list:
        """Construye la tabla de productos/servicios de la factura."""
        items = invoice.get('items', [])

        header_style = ParagraphStyle(
            'th', fontSize=9, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_CENTER
        )
        cell_style = ParagraphStyle(
            'td', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK
        )
        cell_right = ParagraphStyle(
            'td_right', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )

        # Encabezados de la tabla
        table_data = [[
            Paragraph('DESCRIPCIÓN', header_style),
            Paragraph('CANT.', header_style),
            Paragraph('P. UNIT.', header_style),
            Paragraph('DESC.', header_style),
            Paragraph('ITBIS', header_style),
            Paragraph('TOTAL', header_style),
        ]]

        # Filas de ítems
        for item in items:
            product_name = item.get('product_name', '')
            description = item.get('description', '')
            display_name = product_name
            if description:
                display_name = f'{product_name}\n<font size="8" color="#9CA3AF">{description}</font>'

            quantity = float(item.get('quantity', 0))
            unit_price = float(item.get('unit_price', 0))
            discount = float(item.get('discount_amount', 0))
            tax_amount = float(item.get('tax_amount', 0))
            total = float(item.get('total', 0))

            table_data.append([
                Paragraph(display_name, cell_style),
                Paragraph(self._fmt_qty(quantity), cell_right),
                Paragraph(self._fmt_money(unit_price), cell_right),
                Paragraph(self._fmt_money(discount) if discount > 0 else '-', cell_right),
                Paragraph(self._fmt_money(tax_amount) if tax_amount > 0 else '-', cell_right),
                Paragraph(self._fmt_money(total), cell_right),
            ])

        # Fila vacía si no hay ítems
        if len(table_data) == 1:
            table_data.append([
                Paragraph('No hay ítems', cell_style), '', '', '', '', ''
            ])

        col_widths = [2.8 * inch, 0.6 * inch, 0.95 * inch, 0.8 * inch, 0.8 * inch, 0.95 * inch]

        items_table = Table(table_data, colWidths=col_widths, repeatRows=1)

        # Estilos de la tabla
        style = TableStyle([
            # Encabezado
            ('BACKGROUND', (0, 0), (-1, 0), COLOR_PRIMARY),
            ('TEXTCOLOR', (0, 0), (-1, 0), COLOR_DARK),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 9),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            # Filas de datos
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 9),
            ('TOPPADDING', (0, 1), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
            ('ALIGN', (1, 1), (-1, -1), 'RIGHT'),
            ('ALIGN', (0, 1), (0, -1), 'LEFT'),
            ('LEFTPADDING', (0, 0), (0, -1), 8),
            # Líneas divisoras
            ('LINEBELOW', (0, 0), (-1, 0), 1, COLOR_DARK),
            ('LINEBELOW', (0, 1), (-1, -1), 0.5, HexColor('#E5E7EB')),
            # Filas alternas
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [white, COLOR_LIGHT_BG]),
            # Borde exterior
            ('BOX', (0, 0), (-1, -1), 1, COLOR_BORDER),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ])
        items_table.setStyle(style)

        title_style = ParagraphStyle(
            'section_title', fontSize=11, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, spaceBefore=4, spaceAfter=6
        )

        return [
            Paragraph('Detalle de Productos y Servicios', title_style),
            items_table
        ]

    # --------------------------------------------------------
    # SECCIÓN: Totales
    # --------------------------------------------------------

    def _build_totals(self, invoice: dict) -> list:
        """Construye el bloque de totales alineado a la derecha."""
        subtotal = float(invoice.get('subtotal', 0))
        discount = float(invoice.get('discount_amount', 0))
        tax_amount = float(invoice.get('tax_amount', 0))
        total = float(invoice.get('total', 0))

        label_style = ParagraphStyle(
            'tot_label', fontSize=10, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT, alignment=TA_RIGHT
        )
        value_style = ParagraphStyle(
            'tot_value', fontSize=10, fontName='Helvetica',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )
        total_label_style = ParagraphStyle(
            'tot_total_label', fontSize=12, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )
        total_value_style = ParagraphStyle(
            'tot_total_value', fontSize=12, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )

        totals_data = [
            [Paragraph('Subtotal:', label_style),
             Paragraph(self._fmt_money(subtotal), value_style)],
        ]

        if discount > 0:
            totals_data.append([
                Paragraph('Descuento:', label_style),
                Paragraph(f'- {self._fmt_money(discount)}', value_style)
            ])

        totals_data.append([
            Paragraph('ITBIS (18%):', label_style),
            Paragraph(self._fmt_money(tax_amount), value_style)
        ])

        # Línea separadora antes del total
        totals_data.append(['', HRFlowable(width='100%', thickness=1, color=COLOR_DARK)])

        totals_data.append([
            Paragraph('TOTAL:', total_label_style),
            Paragraph(f'<b>{self._fmt_money(total)}</b>', total_value_style)
        ])

        totals_table = Table(
            totals_data,
            colWidths=[1.5 * inch, 1.6 * inch]
        )
        totals_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            # Fondo amarillo para la fila del total
            ('BACKGROUND', (0, -1), (-1, -1), COLOR_PRIMARY),
            ('ROUNDEDCORNERS', [4, 4, 4, 4]),
            ('TOPPADDING', (0, -1), (-1, -1), 8),
            ('BOTTOMPADDING', (0, -1), (-1, -1), 8),
            ('LEFTPADDING', (0, -1), (-1, -1), 8),
            ('RIGHTPADDING', (0, -1), (-1, -1), 8),
        ]))

        # Alinear a la derecha usando tabla contenedora
        wrapper = Table(
            [['', totals_table]],
            colWidths=[4.2 * inch, 3.1 * inch]
        )
        wrapper.setStyle(TableStyle([
            ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        return [wrapper]

    # --------------------------------------------------------
    # SECCIÓN: Notas y términos
    # --------------------------------------------------------

    def _build_notes(self, invoice: dict) -> list:
        """Construye la sección de notas y términos si existen."""
        notes = invoice.get('notes', '')
        terms = invoice.get('terms', '')
        elements = []

        note_style = ParagraphStyle(
            'note', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT
        )
        label_style = ParagraphStyle(
            'note_label', fontSize=9, fontName='Helvetica-Bold',
            textColor=COLOR_DARK
        )

        if notes:
            elements.append(Paragraph('Notas:', label_style))
            elements.append(Paragraph(notes, note_style))
            elements.append(Spacer(1, 0.1 * inch))

        if terms:
            elements.append(Paragraph('Términos y Condiciones:', label_style))
            elements.append(Paragraph(terms, note_style))
            elements.append(Spacer(1, 0.1 * inch))

        return elements

    # --------------------------------------------------------
    # SECCIÓN: Pie de página
    # --------------------------------------------------------

    def _build_footer(self, invoice: dict) -> list:
        """Construye el pie de página con agradecimiento y marca Billify."""
        company = invoice.get('companies', {}) or {}
        company_name = company.get('legal_name', 'la empresa')

        hr = HRFlowable(
            width='100%',
            thickness=2,
            color=COLOR_PRIMARY,
            spaceBefore=8,
            spaceAfter=8
        )

        footer_style = ParagraphStyle(
            'footer', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT, alignment=TA_CENTER
        )
        brand_style = ParagraphStyle(
            'brand', fontSize=8, fontName='Helvetica',
            textColor=COLOR_GRAY, alignment=TA_CENTER
        )

        generated_at = datetime.now().strftime('%d/%m/%Y %H:%M')

        return [
            hr,
            Paragraph(
                f'¡Gracias por su preferencia! Para consultas, contacte a {company_name}.',
                footer_style
            ),
            Spacer(1, 0.08 * inch),
            Paragraph(
                f'Documento generado el {generated_at} · Generado por <b>Billify</b> — Sistema de Facturación',
                brand_style
            ),
        ]

    # --------------------------------------------------------
    # HELPERS de formato
    # --------------------------------------------------------

    def _fmt_money(self, amount: float) -> str:
        """Formatea un monto como moneda dominicana."""
        return f'RD$ {amount:,.2f}'

    def _fmt_qty(self, qty: float) -> str:
        """Formatea una cantidad — entero si no tiene decimales."""
        if qty == int(qty):
            return str(int(qty))
        return f'{qty:.2f}'

    def _format_date(self, date_str: str) -> str:
        """Convierte fecha ISO a formato DD/MM/YYYY."""
        if not date_str:
            return 'N/A'
        try:
            parts = date_str.split('T')[0].split('-')
            return f'{parts[2]}/{parts[1]}/{parts[0]}'
        except (IndexError, AttributeError):
            return str(date_str)