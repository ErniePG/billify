"""
Servicio de Generación de PDF para Facturas (Invoice PDF Service)
Implementa RF-12: Generación de PDF de facturas.
Usa ReportLab para crear PDFs con el diseño Sunflower de Billify.
"""

import io
from datetime import datetime
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER
from reportlab.graphics.barcode import qr as qr_code
from reportlab.graphics.shapes import Drawing
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)

from app.models.CompanySetting import CompanySetting
from app.services.branding_assets import (
    build_first_available_reportlab_image,
    default_billify_logo_candidates,
)
from app.utils.invoice_verification import (
    build_invoice_verification_code,
    build_invoice_verification_url,
)


# ============================================================
# PALETA DE COLORES — Sunflower Theme
# ============================================================
COLOR_PRIMARY    = HexColor('#FFD100')   # Amarillo sunflower
COLOR_DARK       = HexColor('#202020')   # Negro casi puro
COLOR_DARK_LIGHT = HexColor('#555555')   # Gris oscuro
COLOR_LIGHT_BG   = HexColor('#FFFBEB')   # Fondo amarillo muy claro
COLOR_BORDER     = HexColor('#E5D200')   # Borde dorado
COLOR_GRAY       = HexColor('#9CA3AF')   # Texto secundario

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
        self.margin = 0.75 * inch
        self.company_setting_model = CompanySetting()
        self.currency = 'RD$'
        self.tax_rate = 18.0
        self.invoice_footer = 'Gracias por confiar en Billify.'

    def _build_brand_logo(self, company: dict | None = None):
        """Carga primero el logo de la empresa y luego usa Billify como respaldo."""
        company = company or {}
        sources = []
        if company.get('logo_url'):
            sources.append(company['logo_url'])
        sources.extend(default_billify_logo_candidates())
        return build_first_available_reportlab_image(
            sources,
            max_width=2.55 * inch,
            max_height=0.92 * inch,
            h_align='LEFT',
        )


    def generate(self, invoice: dict) -> bytes:
        """
        Genera el PDF de una factura y retorna los bytes.

        Args:
            invoice: Diccionario con datos completos de la factura.
                     Incluye relaciones: customers, companies, branches, items.
        Returns:
            bytes: Contenido del PDF listo para enviar o descargar.
        """
        settings = self._get_company_settings(invoice.get('company_id'))
        self.currency = invoice.get('currency') or settings.get('currency', 'RD$')
        self.tax_rate = float(settings.get('tax_rate', 18) or 18)
        self.invoice_footer = settings.get('invoice_footer') or 'Gracias por confiar en Billify.'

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
        story.append(Spacer(1, 0.25 * inch))
        story += self._build_invoice_info(invoice)
        story.append(Spacer(1, 0.2 * inch))
        story += self._build_items_table(invoice)
        story.append(Spacer(1, 0.15 * inch))
        story += self._build_totals(invoice)
        story.append(Spacer(1, 0.2 * inch))
        story += self._build_notes(invoice)
        story += self._build_footer(invoice)

        doc.build(story)
        buffer.seek(0)
        return buffer.read()

    # --------------------------------------------------------
    # SECCIÓN: Encabezado
    # --------------------------------------------------------

    def _build_header(self, invoice: dict) -> list:
        """Construye el encabezado con datos de empresa y número de factura."""
        company = invoice.get('companies', {}) or {}
        invoice_number = invoice.get('invoice_number', 'N/A')
        status = invoice.get('status', 'pendiente')

        # Etiqueta y color del estado
        status_labels = {
            'pagada':    ('PAGADA',       '#10B981'),
            'pendiente': ('PENDIENTE',    '#F59E0B'),
            'vencida':   ('VENCIDA',      '#EF4444'),
            'parcial':   ('PAGO PARCIAL', '#3B82F6'),
            'voided':    ('ANULADA',      '#9CA3AF'),
            'anulada':   ('ANULADA',      '#9CA3AF'),
        }
        status_label, status_hex = status_labels.get(status, ('PENDIENTE', '#F59E0B'))

        # Estilos
        company_name_style = ParagraphStyle(
            'co_name', fontSize=18, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, leading=22, spaceAfter=4
        )
        co_detail_style = ParagraphStyle(
            'co_detail', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT, leading=12, spaceAfter=2
        )
        invoice_title_style = ParagraphStyle(
            'inv_title', fontSize=22, fontName='Helvetica-Bold',
            textColor=COLOR_PRIMARY, alignment=TA_RIGHT, leading=24
        )
        invoice_num_style = ParagraphStyle(
            'inv_num', fontSize=13, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_RIGHT, leading=16
        )
        status_style = ParagraphStyle(
            'status', fontSize=10, fontName='Helvetica-Bold',
            textColor=HexColor(status_hex), alignment=TA_RIGHT, leading=12
        )

        # Columna izquierda — datos empresa
        left = []
        brand_logo = self._build_brand_logo(company)
        if brand_logo:
            left.extend([brand_logo, Spacer(1, 8)])

        company_display_name = company.get('trade_name') or company.get('legal_name') or 'Empresa'
        left.append(Paragraph(company_display_name, company_name_style))
        if company.get('trade_name') and company.get('legal_name') and company['trade_name'] != company['legal_name']:
            left.append(Paragraph(company['legal_name'], co_detail_style))
        if company.get('rnc'):
            left.append(Paragraph(f"RNC: {company['rnc']}", co_detail_style))
        if company.get('address'):
            left.append(Paragraph(company['address'], co_detail_style))
        if company.get('phone'):
            left.append(Paragraph(f"Tel: {company['phone']}", co_detail_style))
        if company.get('email'):
            left.append(Paragraph(company['email'], co_detail_style))

        # Columna derecha — número de factura y estado
        right = Table(
            [[Paragraph('FACTURA', invoice_title_style)],
             [Paragraph(invoice_number, invoice_num_style)],
             [Paragraph(status_label, status_style)]],
            colWidths=[2.15 * inch]
        )
        right.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (0, 0), 0),
            ('BOTTOMPADDING', (0, 0), (0, 0), 0),
            ('TOPPADDING', (0, 1), (0, 1), 0),
            ('BOTTOMPADDING', (0, 1), (0, 1), 8),
            ('TOPPADDING', (0, 2), (0, 2), 0),
            ('BOTTOMPADDING', (0, 2), (0, 2), 0),
        ]))

        header_table = Table(
            [[left, right]],
            colWidths=[4.55 * inch, 2.25 * inch]
        )
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('LEFTPADDING', (1, 0), (1, 0), 18),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        hr = HRFlowable(
            width='100%', thickness=4,
            color=COLOR_PRIMARY, spaceAfter=0, spaceBefore=8
        )

        return [header_table, hr]

    # --------------------------------------------------------
    # SECCIÓN: Información de cliente y fechas
    # --------------------------------------------------------

    def _build_invoice_info(self, invoice: dict) -> list:
        """Construye el bloque con datos del cliente y fechas."""
        customer = invoice.get('customers', {}) or {}
        branch   = invoice.get('branches', {}) or {}

        issue_date = self._format_date(invoice.get('issue_date', ''))
        due_date   = self._format_date(invoice.get('due_date', ''))

        # Estilos — con espacio entre líneas explícito
        label_style = ParagraphStyle(
            'lbl', fontSize=8, fontName='Helvetica-Bold',
            textColor=COLOR_DARK_LIGHT, spaceAfter=1
        )
        value_style = ParagraphStyle(
            'val', fontSize=10, fontName='Helvetica',
            textColor=COLOR_DARK, spaceAfter=3
        )
        value_bold = ParagraphStyle(
            'val_bold', fontSize=10, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, spaceAfter=3
        )
        date_label_style = ParagraphStyle(
            'dlbl', fontSize=8, fontName='Helvetica-Bold',
            textColor=COLOR_DARK_LIGHT
        )
        date_value_style = ParagraphStyle(
            'dval', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK
        )

        # Bloque cliente — cada dato en su propia celda (sin \n ni concatenación)
        client_rows = [
            [Paragraph('FACTURAR A:', label_style)],
            [Paragraph(customer.get('name', 'N/A'), value_bold)],
        ]
        if customer.get('id_number'):
            id_type = customer.get('id_type', '').upper()
            client_rows.append([
                Paragraph(f"{id_type}: {customer['id_number']}", value_style)
            ])
        if customer.get('address'):
            client_rows.append([Paragraph(customer['address'], value_style)])
        if customer.get('phone'):
            client_rows.append([Paragraph(f"Tel: {customer['phone']}", value_style)])
        if customer.get('email'):
            client_rows.append([Paragraph(customer['email'], value_style)])

        client_table = Table(client_rows, colWidths=[3.6 * inch])
        client_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), COLOR_LIGHT_BG),
            ('BOX', (0, 0), (-1, -1), 1, COLOR_BORDER),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
        ]))

        # Bloque fechas — cada par en su propia fila
        date_rows = [
            [Paragraph('FECHA EMISIÓN:', date_label_style),
             Paragraph(issue_date, date_value_style)],
            [Paragraph('FECHA VENCIMIENTO:', date_label_style),
             Paragraph(due_date, date_value_style)],
        ]
        if branch.get('name'):
            date_rows.append([
                Paragraph('SUCURSAL:', date_label_style),
                Paragraph(branch['name'], date_value_style)
            ])

        dates_table = Table(date_rows, colWidths=[1.7 * inch, 1.4 * inch])
        dates_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), COLOR_LIGHT_BG),
            ('BOX', (0, 0), (-1, -1), 1, COLOR_BORDER),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]))

        # Envolver en tabla contenedora con espacio entre columnas
        wrapper = Table(
            [[client_table, '', dates_table]],
            colWidths=[3.6 * inch, 0.5 * inch, 3.1 * inch]
        )
        wrapper.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        return [wrapper]

    # --------------------------------------------------------
    # SECCIÓN: Tabla de ítems
    # --------------------------------------------------------

    def _build_items_table(self, invoice: dict) -> list:
        """Construye la tabla de productos/servicios de la factura."""
        items = invoice.get('items', [])

        # Estilos de encabezado y celdas
        th_style = ParagraphStyle(
            'th', fontSize=9, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_CENTER
        )
        td_left = ParagraphStyle(
            'td_l', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK, spaceAfter=0
        )
        td_desc = ParagraphStyle(
            'td_desc', fontSize=8, fontName='Helvetica',
            textColor=COLOR_GRAY, spaceAfter=0
        )
        td_right = ParagraphStyle(
            'td_r', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )

        # Encabezados
        table_data = [[
            Paragraph('DESCRIPCIÓN', th_style),
            Paragraph('CANT.', th_style),
            Paragraph('P. UNIT.', th_style),
            Paragraph('DESC.', th_style),
            Paragraph('ITBIS', th_style),
            Paragraph('TOTAL', th_style),
        ]]

        # Filas de ítems — nombre y descripción en celdas separadas con Table anidada
        for item in items:
            product_name = item.get('product_name', '')
            description  = item.get('description', '')

            # Nombre y descripción separados con tabla anidada para evitar textos pegados
            if description:
                name_cell = Table(
                    [[Paragraph(product_name, td_left)],
                     [Paragraph(description, td_desc)]],
                    colWidths=[2.6 * inch]
                )
                name_cell.setStyle(TableStyle([
                    ('TOPPADDING',    (0, 0), (-1, -1), 0),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
                    ('LEFTPADDING',   (0, 0), (-1, -1), 0),
                    ('RIGHTPADDING',  (0, 0), (-1, -1), 0),
                ]))
            else:
                name_cell = Paragraph(product_name, td_left)

            quantity   = float(item.get('quantity', 0))
            unit_price = float(item.get('unit_price', 0))
            discount   = float(item.get('discount_amount', 0))
            tax_amount = float(item.get('tax_amount', 0))
            total      = float(item.get('total', 0))

            table_data.append([
                name_cell,
                Paragraph(self._fmt_qty(quantity), td_right),
                Paragraph(self._fmt_money(unit_price), td_right),
                Paragraph(self._fmt_money(discount) if discount > 0 else '—', td_right),
                Paragraph(self._fmt_money(tax_amount) if tax_amount > 0 else '—', td_right),
                Paragraph(self._fmt_money(total), td_right),
            ])

        if len(table_data) == 1:
            table_data.append([Paragraph('Sin ítems', td_left), '', '', '', '', ''])

        col_widths = [2.65 * inch, 0.55 * inch, 0.95 * inch, 0.85 * inch, 0.80 * inch, 0.90 * inch]

        items_table = Table(table_data, colWidths=col_widths, repeatRows=1)
        items_table.setStyle(TableStyle([
            # Encabezado
            ('BACKGROUND',    (0, 0), (-1, 0), COLOR_PRIMARY),
            ('FONTNAME',      (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE',      (0, 0), (-1, 0), 9),
            ('ALIGN',         (0, 0), (-1, 0), 'CENTER'),
            ('TOPPADDING',    (0, 0), (-1, 0), 8),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            # Celdas de datos
            ('FONTNAME',      (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE',      (0, 1), (-1, -1), 9),
            ('TOPPADDING',    (0, 1), (-1, -1), 7),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 7),
            ('LEFTPADDING',   (0, 0), (-1, -1), 8),
            ('RIGHTPADDING',  (0, 0), (-1, -1), 8),
            ('ALIGN',         (1, 1), (-1, -1), 'RIGHT'),
            ('ALIGN',         (0, 1), (0, -1), 'LEFT'),
            ('VALIGN',        (0, 0), (-1, -1), 'MIDDLE'),
            # Líneas
            ('LINEBELOW',     (0, 0), (-1, 0), 1.5, COLOR_DARK),
            ('LINEBELOW',     (0, 1), (-1, -1), 0.5, HexColor('#E5E7EB')),
            # Filas alternas
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [white, COLOR_LIGHT_BG]),
            # Borde
            ('BOX',           (0, 0), (-1, -1), 1, COLOR_BORDER),
        ]))

        title_style = ParagraphStyle(
            'sec_title', fontSize=11, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, spaceAfter=6
        )

        return [Paragraph('Detalle de Productos y Servicios', title_style), items_table]

    # --------------------------------------------------------
    # SECCIÓN: Totales
    # --------------------------------------------------------

    def _build_totals(self, invoice: dict) -> list:
        """Construye el bloque de totales alineado a la derecha."""
        subtotal   = float(invoice.get('subtotal', 0))
        taxable_subtotal = float(invoice.get('taxable_subtotal', subtotal))
        exempt_subtotal = float(invoice.get('exempt_subtotal', 0))
        discount   = float(invoice.get('discount_amount', 0))
        tax_amount = float(invoice.get('tax_amount', 0))
        gross_total = float(invoice.get('gross_total', subtotal + tax_amount - discount))
        retention_amount = float(invoice.get('retention_amount', 0))
        total      = float(invoice.get('total', 0))

        lbl_style = ParagraphStyle(
            'tot_lbl', fontSize=10, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT, alignment=TA_RIGHT
        )
        val_style = ParagraphStyle(
            'tot_val', fontSize=10, fontName='Helvetica',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )
        total_lbl = ParagraphStyle(
            'tot_total_lbl', fontSize=12, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )
        total_val = ParagraphStyle(
            'tot_total_val', fontSize=12, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_RIGHT
        )

        rows = [
            [Paragraph('Subtotal:', lbl_style),
             Paragraph(self._fmt_money(subtotal), val_style)],
        ]

        if exempt_subtotal > 0:
            rows.append([
                Paragraph('Base gravada:', lbl_style),
                Paragraph(self._fmt_money(taxable_subtotal), val_style)
            ])
            rows.append([
                Paragraph('Monto exento:', lbl_style),
                Paragraph(self._fmt_money(exempt_subtotal), val_style)
            ])

        if discount > 0:
            rows.append([
                Paragraph('Descuento:', lbl_style),
                Paragraph(f'- {self._fmt_money(discount)}', val_style)
            ])

        rows.append([
            Paragraph(f'ITBIS ({self._format_tax_label(self.tax_rate)}):', lbl_style),
            Paragraph(self._fmt_money(tax_amount), val_style)
        ])

        if gross_total != total or retention_amount > 0:
            rows.append([
                Paragraph('Total bruto:', lbl_style),
                Paragraph(self._fmt_money(gross_total), val_style)
            ])

        if retention_amount > 0:
            rows.append([
                Paragraph('Retencion:', lbl_style),
                Paragraph(f'- {self._fmt_money(retention_amount)}', val_style)
            ])

        # Separador
        rows.append([
            HRFlowable(width='100%', thickness=1, color=COLOR_DARK),
            HRFlowable(width='100%', thickness=1, color=COLOR_DARK)
        ])

        # Fila total con fondo amarillo
        rows.append([
            Paragraph('TOTAL:', total_lbl),
            Paragraph(self._fmt_money(total), total_val)
        ])

        totals_table = Table(rows, colWidths=[1.6 * inch, 1.6 * inch])
        totals_table.setStyle(TableStyle([
            ('TOPPADDING',    (0, 0), (-1, -2), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -2), 4),
            ('TOPPADDING',    (0, -1), (-1, -1), 8),
            ('BOTTOMPADDING', (0, -1), (-1, -1), 8),
            ('LEFTPADDING',   (0, -1), (-1, -1), 8),
            ('RIGHTPADDING',  (0, -1), (-1, -1), 8),
            ('BACKGROUND',    (0, -1), (-1, -1), COLOR_PRIMARY),
        ]))

        # Alinear a la derecha
        wrapper = Table(
            [['', totals_table]],
            colWidths=[4.0 * inch, 3.2 * inch]
        )
        wrapper.setStyle(TableStyle([
            ('VALIGN',        (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING',    (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        return [wrapper]

    # --------------------------------------------------------
    # SECCIÓN: Notas
    # --------------------------------------------------------

    def _build_notes(self, invoice: dict) -> list:
        """Construye la sección de notas y términos si existen."""
        notes = invoice.get('notes', '')
        terms = invoice.get('terms', '')
        elements = []

        lbl = ParagraphStyle(
            'note_lbl', fontSize=9, fontName='Helvetica-Bold', textColor=COLOR_DARK
        )
        txt = ParagraphStyle(
            'note_txt', fontSize=9, fontName='Helvetica', textColor=COLOR_DARK_LIGHT
        )

        if notes:
            elements.append(Paragraph('Notas:', lbl))
            elements.append(Paragraph(notes, txt))
            elements.append(Spacer(1, 0.1 * inch))
        if terms:
            elements.append(Paragraph('Términos y Condiciones:', lbl))
            elements.append(Paragraph(terms, txt))
            elements.append(Spacer(1, 0.1 * inch))

        return elements

    # --------------------------------------------------------
    # SECCIÓN: Pie de página
    # --------------------------------------------------------

    def _build_footer(self, invoice: dict) -> list:
        """Construye el pie de página."""
        company = invoice.get('companies', {}) or {}
        company_name = company.get('legal_name', 'la empresa')
        generated_at = datetime.now().strftime('%d/%m/%Y %H:%M')
        footer_message = self.invoice_footer or f'Gracias por su preferencia. Para consultas, contacte a {company_name}.'
        verification_code = self._build_verification_code(invoice)
        verification_payload = self._build_verification_payload(invoice)
        verification_qr = self._build_verification_qr(verification_payload)

        hr = HRFlowable(
            width='100%', thickness=2,
            color=COLOR_PRIMARY, spaceBefore=10, spaceAfter=8
        )
        footer_style = ParagraphStyle(
            'footer', fontSize=9, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT, alignment=TA_CENTER
        )
        brand_style = ParagraphStyle(
            'brand', fontSize=8, fontName='Helvetica',
            textColor=COLOR_GRAY, alignment=TA_CENTER
        )
        verification_title_style = ParagraphStyle(
            'verification_title', fontSize=8, fontName='Helvetica-Bold',
            textColor=COLOR_DARK, alignment=TA_CENTER
        )
        verification_text_style = ParagraphStyle(
            'verification_text', fontSize=7, fontName='Helvetica',
            textColor=COLOR_DARK_LIGHT, alignment=TA_CENTER, leading=10
        )

        verification_block = Table(
            [[
                verification_qr,
                [
                    Paragraph('Verificación Billify', verification_title_style),
                    Spacer(1, 0.04 * inch),
                    Paragraph(f'Código: {verification_code}', verification_text_style),
                    Spacer(1, 0.02 * inch),
                    Paragraph('Escanea este QR o conserva el código para validar esta factura dentro de Billify.', verification_text_style),
                ],
            ]],
            colWidths=[0.95 * inch, 5.95 * inch]
        )
        verification_block.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))

        return [
            hr,
            Paragraph(
                footer_message,
                footer_style
            ),
            Spacer(1, 0.1 * inch),
            verification_block,
            Spacer(1, 0.06 * inch),
            Paragraph(
                f'Documento generado el {generated_at}  ·  Generado por Billify',
                brand_style
            ),
        ]

    # --------------------------------------------------------
    # HELPERS de formato
    # --------------------------------------------------------

    def _fmt_money(self, amount: float) -> str:
        """Formatea un monto usando la moneda visible de la factura."""
        return f'{self.currency} {amount:,.2f}'

    def _format_tax_label(self, tax_rate: float) -> str:
        """Retorna la tasa sin decimales innecesarios."""
        return str(int(tax_rate)) if float(tax_rate).is_integer() else f'{tax_rate:.2f}'

    def _get_company_settings(self, company_id: int | None) -> dict:
        """Obtiene configuracion operativa de la empresa con fallback seguro."""
        defaults = {
            'currency': 'RD$',
            'tax_rate': 18.0,
            'invoice_footer': 'Gracias por confiar en Billify.',
        }

        if not company_id:
            return defaults

        try:
            stored = self.company_setting_model.get_by_company_id(company_id) or {}
            return {**defaults, **stored}
        except Exception as error:
            print(f'Warning loading company settings for invoice PDF: {error}')
            return defaults

    def _fmt_qty(self, qty: float) -> str:
        """Formatea cantidad — entero si no tiene decimales."""
        return str(int(qty)) if qty == int(qty) else f'{qty:.2f}'

    def _format_date(self, date_str: str) -> str:
        """Convierte fecha ISO a DD/MM/YYYY."""
        if not date_str:
            return 'N/A'
        try:
            parts = date_str.split('T')[0].split('-')
            return f'{parts[2]}/{parts[1]}/{parts[0]}'
        except (IndexError, AttributeError):
            return str(date_str)

    def _build_verification_code(self, invoice: dict) -> str:
        """Genera un identificador estable para verificar el PDF."""
        return build_invoice_verification_code(invoice)

    def _build_verification_payload(self, invoice: dict) -> str:
        """Genera la URL publica codificada en el QR."""
        return build_invoice_verification_url(invoice)

    def _build_verification_qr(self, payload: str):
        """Construye el QR de verificación para incrustarlo en el PDF."""
        qr_widget = qr_code.QrCodeWidget(payload)
        bounds = qr_widget.getBounds()
        width = bounds[2] - bounds[0]
        height = bounds[3] - bounds[1]
        size = 0.8 * inch

        drawing = Drawing(size, size, transform=[size / width, 0, 0, size / height, 0, 0])
        drawing.add(qr_widget)
        return drawing
