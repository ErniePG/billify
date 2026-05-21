"""
Official reporting service.
"""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from xml.sax.saxutils import escape

from postgrest.exceptions import APIError
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.supabase import get_supabase_client
from app.models.GeneratedReport import GeneratedReport
from app.models.Payment import Payment
from app.services.branding_assets import (
    build_first_available_reportlab_image,
    default_billify_logo_candidates,
)
from app.utils.billing_profiles import normalize_currency
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import InvoiceStatus, PaymentMethods, ReportFormats, ReportTypes

TWO_DECIMALS = Decimal('0.01')


def _to_decimal(value: Any) -> Decimal:
    """
    Convierte valores numericos a Decimal de forma segura.
    """
    return Decimal(str(value or 0))


def _quantize(value: Any) -> Decimal:
    """
    Normaliza montos monetarios a dos decimales.
    """
    return _to_decimal(value).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)


def _is_missing_relation(error: Exception, relation_name: str) -> bool:
    """
    Detecta cuando una tabla aun no existe en Supabase.
    """
    message = str(error).lower()
    return relation_name.lower() in message and ('does not exist' in message or 'relation' in message)


@dataclass(slots=True)
class ReportFilters:
    """
    Filtros soportados por los reportes.
    """

    company_id: int
    report_type: str
    format: str
    date_from: str | None = None
    date_to: str | None = None
    customer_id: int | None = None
    branch_id: int | None = None
    limit: int = 20


class ReportAccessService:
    """
    Gestiona validaciones de acceso para el modulo.
    """

    def __init__(self, supabase: Any) -> None:
        self.supabase = supabase
        self.permissions = CompanyPermissionService(supabase)

    def ensure_company_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso de lectura.
        """
        return self.permissions.ensure_company_access(user, company_id)

    def ensure_generate_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso suficiente para generar reportes.
        """
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_reports',
            'You do not have permission to generate reports',
        )

    def ensure_report_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso suficiente para consultar o descargar reportes.
        """
        return self.permissions.ensure_permission(
            user,
            company_id,
            'view_reports',
            'You do not have permission to access reports',
        )


class ReportExportService:
    """
    Genera archivos descargables a partir del snapshot del reporte.
    """

    PDF_PRIMARY = colors.HexColor('#FFD100')
    PDF_DARK = colors.HexColor('#202020')
    PDF_BORDER = colors.HexColor('#E5D200')
    PDF_LIGHT = colors.HexColor('#FFFBEB')
    REPORT_LABELS = {
        ReportTypes.SALES: 'Reporte de ventas',
        ReportTypes.INCOME: 'Reporte de ingresos',
        ReportTypes.CUSTOMERS: 'Reporte de clientes',
        ReportTypes.PRODUCTS: 'Reporte de productos',
        ReportTypes.TAX: 'Reporte de ITBIS',
        ReportTypes.REPORT_607: 'Reporte fiscal 607',
    }
    COLUMN_LABELS = {
        'invoice_number': 'Factura',
        'issue_date': 'Fecha de emision',
        'due_date': 'Fecha de vencimiento',
        'customer_name': 'Cliente',
        'customer_id_number': 'Identificacion',
        'branch_name': 'Sucursal',
        'status': 'Estado',
        'currency': 'Moneda',
        'base_currency': 'Moneda base',
        'exchange_rate': 'Tasa',
        'subtotal': 'Subtotal',
        'taxable_subtotal': 'Base gravada',
        'exempt_subtotal': 'Monto exento',
        'tax_amount': 'ITBIS',
        'retention_rate': 'Retencion %',
        'retention_amount': 'Retencion',
        'gross_total': 'Total bruto',
        'total': 'Total',
        'subtotal_base': 'Subtotal (base)',
        'taxable_subtotal_base': 'Base gravada (base)',
        'exempt_subtotal_base': 'Exento (base)',
        'tax_amount_base': 'ITBIS (base)',
        'retention_amount_base': 'Retencion (base)',
        'gross_total_base': 'Bruto (base)',
        'total_base': 'Total (base)',
        'total_paid': 'Cobrado',
        'total_paid_base': 'Cobrado (base)',
        'pending_balance': 'Pendiente',
        'pending_balance_base': 'Pendiente (base)',
        'payment_date': 'Fecha de pago',
        'payment_method': 'Metodo',
        'payment_reference': 'Referencia',
        'amount': 'Monto',
        'amount_base': 'Monto (base)',
        'product_code': 'Codigo',
        'product_name': 'Producto',
        'quantity': 'Cantidad',
    }
    SUMMARY_LABELS = {
        'total_invoices': 'Total de facturas',
        'total_billed': 'Total facturado',
        'total_collected': 'Total cobrado',
        'total_pending': 'Total pendiente',
        'total_tax': 'ITBIS total',
        'summary_currency': 'Moneda resumen',
        'total_payments': 'Total de pagos',
        'average_payment': 'Pago promedio',
        'methods_breakdown': 'Desglose por metodo',
        'total_customers': 'Total de clientes',
        'pending_balance': 'Balance pendiente',
        'total_products': 'Total de productos',
        'total_quantity': 'Cantidad total',
        'total_revenue': 'Ingresos totales',
        'taxable_base': 'Base imponible',
        'exempt_total': 'Total exento',
        'total_retained': 'Retenido total',
        'gross_total': 'Monto bruto',
        'net_total': 'Total neto',
        'total_documents': 'Total de documentos',
        'count': 'Cantidad',
        'label': 'Descripcion',
        'percentage': 'Porcentaje',
        'payment_method': 'Metodo de pago',
    }
    FORMAT_LABELS = {
        ReportFormats.PDF: 'PDF',
        ReportFormats.EXCEL: 'Excel (.xlsx)',
        ReportFormats.CSV: 'CSV',
        ReportFormats.TXT: 'TXT',
    }

    def __init__(self, supabase: Any | None = None) -> None:
        self.supabase = supabase or get_supabase_client()

    def export(self, report: dict[str, Any], format_name: str) -> tuple[bytes, str, str]:
        """
        Retorna bytes, nombre de archivo y mime type.
        """
        if format_name == ReportFormats.PDF:
            return self._to_pdf(report)

        if format_name == ReportFormats.EXCEL:
            return self._to_excel(report)

        if format_name == ReportFormats.CSV:
            return self._to_csv(report)

        if format_name == ReportFormats.TXT:
            return self._to_txt(report)

        raise ValueError('Unsupported report format')

    def _extract_columns_and_rows(self, report: dict[str, Any]) -> tuple[list[dict[str, str]], list[dict[str, Any]]]:
        payload = report.get('payload') or {}
        columns = payload.get('columns') or []
        rows = payload.get('rows') or []
        return columns, rows

    def _value_as_text(self, value: Any) -> str:
        """
        Convierte valores a texto plano para exportacion.
        """
        if value is None:
            return ''
        if isinstance(value, float):
            return f'{value:.2f}'
        if isinstance(value, Decimal):
            return f'{float(value):.2f}'
        return str(value)

    def _pdf_text(self, value: Any) -> str:
        """
        Escapa texto para celdas Paragraph y permite saltos de linea limpios.
        """
        return escape(self._value_as_text(value)).replace('\n', '<br/>')

    def _pdf_paragraph(self, value: Any, style: ParagraphStyle) -> Paragraph:
        return Paragraph(self._pdf_text(value), style)

    def _pdf_column_widths(
        self,
        columns: list[dict[str, str]],
        rows: list[dict[str, Any]],
        available_width: float,
    ) -> list[float]:
        """
        Distribuye ancho segun contenido para evitar columnas iguales demasiado estrechas.
        """
        if not columns:
            return []

        text_like_tokens = ('name', 'description', 'reference', 'customer', 'product', 'branch')
        compact_tokens = ('date', 'currency', 'rate', 'quantity', 'status')
        sample_rows = rows[:30]
        weights: list[float] = []

        for column in columns:
            key = column.get('key', '')
            label = self.COLUMN_LABELS.get(key, column.get('label', ''))
            sample_values = [label, *[self._value_as_text(row.get(key)) for row in sample_rows]]
            max_length = max((len(value) for value in sample_values if value is not None), default=8)
            if any(token in key for token in text_like_tokens):
                weight = min(max(max_length / 9, 1.25), 2.6)
            elif any(token in key for token in compact_tokens):
                weight = min(max(max_length / 10, 0.85), 1.35)
            else:
                weight = min(max(max_length / 8, 1.0), 1.7)
            weights.append(weight)

        total_weight = sum(weights) or 1
        return [(available_width * weight) / total_weight for weight in weights]

    def _file_basename(self, report: dict[str, Any]) -> str:
        file_name = report.get('file_name')
        if file_name:
            return str(file_name).rsplit('.', 1)[0]

        report_type = report.get('report_type', 'report')
        created_at = str(report.get('created_at') or datetime.utcnow().strftime('%Y-%m-%d'))
        safe_date = created_at.split('T')[0]
        return f'billify_{report_type}_{safe_date}'

    def _display_report_name(self, report: dict[str, Any]) -> str:
        """
        Retorna el nombre legible del reporte para archivos de usuario.
        """
        report_type = str(report.get('report_type') or '')
        return self.REPORT_LABELS.get(report_type, str(report.get('report_name') or 'Reporte Billify'))

    def _display_column_labels(self, columns: list[dict[str, str]]) -> list[str]:
        """
        Traduce encabezados técnicos a etiquetas en español.
        """
        return [self.COLUMN_LABELS.get(column.get('key', ''), column.get('label', '')) for column in columns]

    def _summary_label(self, key: str) -> str:
        """
        Traduce claves de resumen a etiquetas legibles.
        """
        normalized = str(key)
        if normalized in self.SUMMARY_LABELS:
            return self.SUMMARY_LABELS[normalized]
        return normalized.replace('_', ' ').capitalize()

    def _format_label(self, format_name: str | None) -> str:
        """
        Traduce el nombre de formato para mostrarlo al usuario.
        """
        return self.FORMAT_LABELS.get(str(format_name or '').lower(), str(format_name or 'N/A').upper())

    def _get_company_branding(self, report: dict[str, Any]) -> dict[str, Any]:
        company_id = report.get('company_id')
        if not company_id:
            return {}

        try:
            result = (
                self.supabase.table('companies')
                .select('id, legal_name, trade_name, rnc, logo_url')
                .eq('id', company_id)
                .single()
                .execute()
            )
            return result.data or {}
        except Exception:
            return {}

    def _build_company_logo(self, company: dict[str, Any]) -> Any | None:
        sources = []
        if company.get('logo_url'):
            sources.append(company['logo_url'])
        sources.extend(default_billify_logo_candidates())
        return build_first_available_reportlab_image(
            sources,
            max_width=2.2 * inch,
            max_height=0.82 * inch,
            h_align='LEFT',
        )

    def _to_excel(self, report: dict[str, Any]) -> tuple[bytes, str, str]:
        """
        Exporta el snapshot a un archivo Excel (.xlsx) con estilo Billify.
        """
        try:
            from openpyxl import Workbook
            from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
            from openpyxl.utils import get_column_letter
        except ImportError as error:
            raise RuntimeError(
                'La exportación a Excel requiere openpyxl. Instala las dependencias del backend para habilitar .xlsx.'
            ) from error

        columns, rows = self._extract_columns_and_rows(report)
        column_labels = self._display_column_labels(columns)
        summary = report.get('summary') or {}
        buffer = io.BytesIO()
        workbook = Workbook()
        sheet = workbook.active
        sheet.title = 'Reporte'

        total_columns = max(len(columns), 2)
        last_column_letter = get_column_letter(total_columns)

        dark_fill = PatternFill(fill_type='solid', fgColor='202020')
        primary_fill = PatternFill(fill_type='solid', fgColor='FFD100')
        light_fill = PatternFill(fill_type='solid', fgColor='FFF8D6')
        white_fill = PatternFill(fill_type='solid', fgColor='FFFFFF')
        thin_border = Border(
            left=Side(style='thin', color='D9D9D9'),
            right=Side(style='thin', color='D9D9D9'),
            top=Side(style='thin', color='D9D9D9'),
            bottom=Side(style='thin', color='D9D9D9'),
        )

        title = self._display_report_name(report)
        sheet.merge_cells(f'A1:{last_column_letter}1')
        title_cell = sheet['A1']
        title_cell.value = title
        title_cell.fill = dark_fill
        title_cell.font = Font(bold=True, color='FFD100', size=16)
        title_cell.alignment = Alignment(horizontal='center', vertical='center')

        sheet.merge_cells(f'A2:{last_column_letter}2')
        subtitle_cell = sheet['A2']
        subtitle_cell.value = (
            f"Tipo: {title}  |  "
            f"Formato: {self._format_label(report.get('format'))}  |  "
            f"Generado: {self._value_as_text(report.get('created_at'))}"
        )
        subtitle_cell.fill = light_fill
        subtitle_cell.font = Font(color='202020', italic=True)
        subtitle_cell.alignment = Alignment(horizontal='center', vertical='center')

        current_row = 4
        sheet.merge_cells(f'A{current_row}:{last_column_letter}{current_row}')
        summary_title = sheet[f'A{current_row}']
        summary_title.value = 'Resumen'
        summary_title.fill = primary_fill
        summary_title.font = Font(bold=True, color='202020', size=12)
        summary_title.alignment = Alignment(horizontal='left', vertical='center')
        current_row += 1

        summary_entries = [(key, value) for key, value in summary.items() if not isinstance(value, list)]
        for key, value in summary_entries:
            label_cell = sheet.cell(row=current_row, column=1, value=self._summary_label(key))
            value_cell = sheet.cell(row=current_row, column=2, value=self._value_as_text(value))
            label_cell.font = Font(bold=True, color='202020')
            label_cell.fill = light_fill
            value_cell.fill = white_fill
            label_cell.border = thin_border
            value_cell.border = thin_border
            current_row += 1

        list_summaries = [(key, value) for key, value in summary.items() if isinstance(value, list) and value]
        for key, items in list_summaries:
            current_row += 1
            sheet.merge_cells(f'A{current_row}:{last_column_letter}{current_row}')
            section_title = sheet[f'A{current_row}']
            section_title.value = self._summary_label(key)
            section_title.fill = primary_fill
            section_title.font = Font(bold=True, color='202020')
            section_title.alignment = Alignment(horizontal='left', vertical='center')
            current_row += 1

            visible_keys = [
                item_key for item_key in ('label', 'count', 'total', 'percentage')
                if any(item_key in item for item in items)
            ]
            if not visible_keys:
                visible_keys = list(items[0].keys())

            for column_index, item_key in enumerate(visible_keys, start=1):
                header_cell = sheet.cell(row=current_row, column=column_index, value=self._summary_label(item_key))
                header_cell.fill = light_fill
                header_cell.font = Font(bold=True, color='202020')
                header_cell.border = thin_border

            current_row += 1
            for item in items:
                for column_index, item_key in enumerate(visible_keys, start=1):
                    cell = sheet.cell(
                        row=current_row,
                        column=column_index,
                        value=self._value_as_text(item.get(item_key)),
                    )
                    cell.border = thin_border
                    cell.fill = white_fill
                current_row += 1

        current_row += 1
        sheet.merge_cells(f'A{current_row}:{last_column_letter}{current_row}')
        data_title = sheet[f'A{current_row}']
        data_title.value = 'Detalle del reporte'
        data_title.fill = primary_fill
        data_title.font = Font(bold=True, color='202020', size=12)
        data_title.alignment = Alignment(horizontal='left', vertical='center')
        current_row += 1

        header_row = current_row
        for column_index, label in enumerate(column_labels, start=1):
            header_cell = sheet.cell(row=header_row, column=column_index, value=label)
            header_cell.fill = primary_fill
            header_cell.font = Font(bold=True, color='202020')
            header_cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            header_cell.border = thin_border

        data_row_start = header_row + 1
        for row_index, row in enumerate(rows, start=data_row_start):
            row_fill = light_fill if (row_index - data_row_start) % 2 else white_fill
            for column_index, column in enumerate(columns, start=1):
                cell = sheet.cell(
                    row=row_index,
                    column=column_index,
                    value=self._value_as_text(row.get(column['key'])),
                )
                cell.fill = row_fill
                cell.border = thin_border
                cell.alignment = Alignment(vertical='top', wrap_text=True)

        sheet.freeze_panes = f'A{data_row_start}'
        if columns:
            sheet.auto_filter.ref = (
                f'A{header_row}:{get_column_letter(len(columns))}'
                f'{max(data_row_start, data_row_start + len(rows) - 1)}'
            )

        for column_index in range(1, total_columns + 1):
            column_letter = get_column_letter(column_index)
            max_length = 14
            for cell in sheet[column_letter]:
                if cell.value is not None:
                    max_length = max(max_length, len(str(cell.value)))
            sheet.column_dimensions[column_letter].width = min(max_length + 2, 42)

        workbook.save(buffer)
        buffer.seek(0)
        return (
            buffer.read(),
            f'{self._file_basename(report)}.xlsx',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )

    def _to_csv(self, report: dict[str, Any]) -> tuple[bytes, str, str]:
        """
        Exporta el snapshot a CSV.
        """
        columns, rows = self._extract_columns_and_rows(report)
        buffer = io.StringIO()
        writer = csv.writer(buffer)
        writer.writerow(self._display_column_labels(columns))

        for row in rows:
            writer.writerow([self._value_as_text(row.get(column['key'])) for column in columns])

        return buffer.getvalue().encode('utf-8-sig'), f'{self._file_basename(report)}.csv', 'text/csv; charset=utf-8'

    def _to_txt(self, report: dict[str, Any]) -> tuple[bytes, str, str]:
        """
        Exporta el snapshot a texto delimitado.
        """
        columns, rows = self._extract_columns_and_rows(report)
        lines = []
        lines.append(self._display_report_name(report))
        lines.append('=' * 72)

        summary = report.get('summary') or {}
        for key, value in summary.items():
            if isinstance(value, list):
                continue
            label = self._summary_label(key)
            lines.append(f'{label}: {self._value_as_text(value)}')

        lines.append('')
        lines.append('|'.join(self._display_column_labels(columns)))
        for row in rows:
            lines.append('|'.join(self._value_as_text(row.get(column['key'])) for column in columns))

        content = '\n'.join(lines)
        return content.encode('utf-8'), f'{self._file_basename(report)}.txt', 'text/plain; charset=utf-8'

    def _to_pdf(self, report: dict[str, Any]) -> tuple[bytes, str, str]:
        """
        Exporta el snapshot a PDF con un estilo simple y consistente.
        """
        columns, rows = self._extract_columns_and_rows(report)
        buffer = io.BytesIO()

        document = SimpleDocTemplate(
            buffer,
            pagesize=landscape(letter),
            leftMargin=0.45 * inch,
            rightMargin=0.45 * inch,
            topMargin=0.55 * inch,
            bottomMargin=0.55 * inch,
            title=self._display_report_name(report),
            author='Billify',
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'billify-title',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=18,
            textColor=self.PDF_DARK,
            spaceAfter=8,
        )
        meta_style = ParagraphStyle(
            'billify-meta',
            parent=styles['BodyText'],
            fontName='Helvetica',
            fontSize=9,
            textColor=colors.HexColor('#555555'),
            spaceAfter=3,
        )
        meta_right_style = ParagraphStyle(
            'billify-meta-right',
            parent=meta_style,
            alignment=2,
        )
        company_name_style = ParagraphStyle(
            'billify-company-name',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=14,
            textColor=self.PDF_DARK,
            spaceAfter=4,
        )
        company_meta_style = ParagraphStyle(
            'billify-company-meta',
            parent=meta_style,
            fontSize=8.5,
            spaceAfter=2,
        )
        report_title_right_style = ParagraphStyle(
            'billify-report-title-right',
            parent=title_style,
            alignment=2,
            spaceAfter=6,
        )
        table_header_style = ParagraphStyle(
            'billify-table-header',
            parent=styles['BodyText'],
            fontName='Helvetica-Bold',
            fontSize=6.8 if len(columns) > 8 else 7.5,
            leading=7.8 if len(columns) > 8 else 8.6,
            textColor=self.PDF_DARK,
            wordWrap='CJK',
            alignment=1,
        )
        table_cell_style = ParagraphStyle(
            'billify-table-cell',
            parent=styles['BodyText'],
            fontName='Helvetica',
            fontSize=6.6 if len(columns) > 8 else 7.3,
            leading=7.7 if len(columns) > 8 else 8.5,
            textColor=self.PDF_DARK,
            wordWrap='CJK',
        )

        company = self._get_company_branding(report)
        company_logo = self._build_company_logo(company)
        company_display_name = company.get('trade_name') or company.get('legal_name')

        company_block: list[Any] = []
        if company_logo:
            company_block.extend([company_logo, Spacer(1, 0.08 * inch)])
        if company_display_name:
            company_block.append(Paragraph(company_display_name, company_name_style))
        if company.get('trade_name') and company.get('legal_name') and company['trade_name'] != company['legal_name']:
            company_block.append(Paragraph(company['legal_name'], company_meta_style))
        if company.get('rnc'):
            company_block.append(Paragraph(f"RNC: {company['rnc']}", company_meta_style))
        if not company_block:
            company_block.append(Paragraph('Billify', company_name_style))

        report_block: list[Any] = [
            Paragraph(self._display_report_name(report), report_title_right_style),
            Paragraph(
                f"Tipo: {self._display_report_name(report)} | Formato: {self._format_label(report.get('format'))}",
                meta_right_style,
            ),
            Paragraph(
                f"Generado: {self._value_as_text(report.get('created_at'))}",
                meta_right_style,
            ),
        ]

        header_table = Table([[company_block, report_block]], colWidths=[4.25 * inch, 2.05 * inch], hAlign='LEFT')
        header_table.setStyle(
            TableStyle(
                [
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('LEFTPADDING', (0, 0), (-1, -1), 0),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 0),
                    ('TOPPADDING', (0, 0), (-1, -1), 0),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
                    ('LEFTPADDING', (1, 0), (1, 0), 18),
                ]
            )
        )

        story: list[Any] = [header_table, Spacer(1, 0.18 * inch)]

        summary = report.get('summary') or {}
        if summary:
            summary_rows = [['Indicador', 'Valor']]
            for key, value in summary.items():
                if isinstance(value, list):
                    continue
                summary_rows.append([self._summary_label(key), self._value_as_text(value)])

            summary_table = Table(summary_rows, colWidths=[2.8 * inch, 2.8 * inch], hAlign='LEFT')
            summary_table.setStyle(
                TableStyle(
                    [
                        ('BACKGROUND', (0, 0), (-1, 0), self.PDF_PRIMARY),
                        ('TEXTCOLOR', (0, 0), (-1, 0), self.PDF_DARK),
                        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                        ('GRID', (0, 0), (-1, -1), 0.5, self.PDF_BORDER),
                        ('BACKGROUND', (0, 1), (-1, -1), self.PDF_LIGHT),
                        ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
                        ('FONTSIZE', (0, 0), (-1, -1), 9),
                        ('PADDING', (0, 0), (-1, -1), 6),
                    ]
                )
            )
            story.extend([summary_table, Spacer(1, 0.2 * inch)])

        if columns and rows:
            table_rows = [[self._pdf_paragraph(label, table_header_style) for label in self._display_column_labels(columns)]]
            for row in rows:
                table_rows.append([
                    self._pdf_paragraph(row.get(column['key']), table_cell_style)
                    for column in columns
                ])

            column_count = max(len(columns), 1)
            available_width = document.width
            col_widths = self._pdf_column_widths(columns, rows, available_width)
            table = Table(table_rows, colWidths=col_widths, repeatRows=1)
            table.setStyle(
                TableStyle(
                    [
                        ('BACKGROUND', (0, 0), (-1, 0), self.PDF_PRIMARY),
                        ('TEXTCOLOR', (0, 0), (-1, 0), self.PDF_DARK),
                        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                        ('GRID', (0, 0), (-1, -1), 0.35, self.PDF_BORDER),
                        ('BACKGROUND', (0, 1), (-1, -1), colors.white),
                        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, self.PDF_LIGHT]),
                        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                        ('LEFTPADDING', (0, 0), (-1, -1), 3),
                        ('RIGHTPADDING', (0, 0), (-1, -1), 3),
                        ('TOPPADDING', (0, 0), (-1, -1), 4),
                        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                    ]
                )
            )
            story.append(table)

        document.build(story)
        buffer.seek(0)
        return buffer.read(), f'{self._file_basename(report)}.pdf', 'application/pdf'


class ReportService:
    """
    Orquesta el modulo completo de reportes.
    """

    REPORT_CATALOG = {
        ReportTypes.SALES: {
            'label': 'Reporte de ventas',
            'description': 'Analisis detallado de ventas por factura.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': True,
        },
        ReportTypes.INCOME: {
            'label': 'Reporte de ingresos',
            'description': 'Pagos cobrados agrupados por periodo y metodo.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': False,
        },
        ReportTypes.CUSTOMERS: {
            'label': 'Reporte de clientes',
            'description': 'Ventas, cobros y balances pendientes por cliente.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': False,
        },
        ReportTypes.PRODUCTS: {
            'label': 'Reporte de productos',
            'description': 'Ingresos, impuestos y cantidad vendida por producto.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': False,
            'supports_branch_filter': True,
        },
        ReportTypes.TAX: {
            'label': 'Reporte de impuestos',
            'description': 'Base gravada, exenciones, ITBIS y retenciones por factura.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': True,
        },
        ReportTypes.REPORT_607: {
            'label': 'Reporte fiscal 607',
            'description': 'Extracto de ventas listo para revision mensual.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV, ReportFormats.TXT],
            'supports_customer_filter': True,
            'supports_branch_filter': True,
        },
    }

    def __init__(self) -> None:
        self.supabase = get_supabase_client()
        self.access = ReportAccessService(self.supabase)
        self.report_model = GeneratedReport()
        self.payment_model = Payment()
        self.exporter = ReportExportService(self.supabase)

    def _parse_positive_int(self, value: Any, field_name: str) -> int:
        """
        Convierte un valor a entero positivo.
        """
        if value in (None, ''):
            raise ValueError(f'{field_name} is required')

        parsed = int(value)
        if parsed <= 0:
            raise ValueError(f'{field_name} must be a positive integer')
        return parsed

    def _parse_optional_positive_int(self, value: Any, field_name: str) -> int | None:
        """
        Convierte un entero opcional.
        """
        if value in (None, ''):
            return None
        return self._parse_positive_int(value, field_name)

    def _parse_date(self, value: Any, field_name: str) -> str | None:
        """
        Valida una fecha ISO opcional.
        """
        if value in (None, ''):
            return None

        try:
            datetime.strptime(str(value), '%Y-%m-%d')
        except ValueError as error:
            raise ValueError(f'{field_name} must be in YYYY-MM-DD format') from error

        return str(value)

    def _parse_optional_limit(self, value: Any) -> int:
        """
        Normaliza el limite del historial.
        """
        if value in (None, ''):
            return 12

        parsed = int(value)
        if parsed <= 0:
            raise ValueError('limit must be greater than zero')
        return min(parsed, 50)

    def parse_filters(self, raw_data: dict[str, Any], require_report_type: bool = True) -> ReportFilters:
        """
        Convierte request args o payload a filtros tipados.
        """
        report_type = raw_data.get('report_type') or raw_data.get('type') or ReportTypes.SALES
        if require_report_type and report_type not in self.REPORT_CATALOG:
            raise ValueError('Unsupported report_type')

        format_name = raw_data.get('format') or ReportFormats.PDF
        if format_name not in ReportFormats.ALL:
            raise ValueError('Unsupported format')

        return ReportFilters(
            company_id=self._parse_positive_int(raw_data.get('company_id'), 'company_id'),
            report_type=report_type,
            format=format_name,
            date_from=self._parse_date(raw_data.get('date_from'), 'date_from'),
            date_to=self._parse_date(raw_data.get('date_to'), 'date_to'),
            customer_id=self._parse_optional_positive_int(raw_data.get('customer_id'), 'customer_id'),
            branch_id=self._parse_optional_positive_int(raw_data.get('branch_id'), 'branch_id'),
            limit=self._parse_optional_limit(raw_data.get('limit')),
        )

    def get_catalog(self) -> list[dict[str, Any]]:
        """
        Retorna los tipos de reporte soportados por el modulo.
        """
        catalog = []
        for report_type, config in self.REPORT_CATALOG.items():
            catalog.append(
                {
                    'report_type': report_type,
                    'label': config['label'],
                    'description': config['description'],
                    'formats': config['formats'],
                    'supports_customer_filter': config['supports_customer_filter'],
                    'supports_branch_filter': config['supports_branch_filter'],
                }
            )
        return catalog

    def _convert_invoice_amount_to_base(self, amount: Any, invoice: dict[str, Any]) -> Decimal:
        invoice_currency = normalize_currency(invoice.get('currency'), 'RD$')
        base_currency = normalize_currency(invoice.get('base_currency'), invoice_currency)
        exchange_rate = _to_decimal(invoice.get('exchange_rate') or 1)

        if invoice_currency == base_currency:
            return _quantize(amount)

        return _quantize(_to_decimal(amount) * exchange_rate)

    def _resolve_summary_currency(
        self,
        invoice_rows: list[dict[str, Any]] | None = None,
        payment_rows: list[dict[str, Any]] | None = None,
    ) -> str:
        for row in invoice_rows or []:
            if row.get('base_currency'):
                return str(row['base_currency'])
            if row.get('currency'):
                return str(row['currency'])

        for row in payment_rows or []:
            if row.get('base_currency'):
                return str(row['base_currency'])
            if row.get('currency'):
                return str(row['currency'])

        return 'RD$'

    def _fetch_invoice_records(self, filters: ReportFilters) -> list[dict[str, Any]]:
        """
        Obtiene facturas base para varios reportes.
        """
        query = (
            self.supabase.table('invoices')
            .select(
                '''
                id, company_id, customer_id, branch_id, invoice_number, issue_date, due_date,
                currency, base_currency, exchange_rate,
                subtotal, taxable_subtotal, exempt_subtotal, tax_amount,
                retention_rate, retention_amount, gross_total, total,
                subtotal_base, taxable_subtotal_base, exempt_subtotal_base,
                tax_amount_base, retention_amount_base, gross_total_base, total_base,
                discount_amount, status,
                customers:customer_id(id, name, id_number, email),
                branches:branch_id(id, name)
                '''
            )
            .eq('company_id', filters.company_id)
            .neq('status', InvoiceStatus.VOIDED)
        )

        if filters.date_from:
            query = query.gte('issue_date', filters.date_from)
        if filters.date_to:
            query = query.lte('issue_date', filters.date_to)
        if filters.customer_id:
            query = query.eq('customer_id', filters.customer_id)
        if filters.branch_id:
            query = query.eq('branch_id', filters.branch_id)

        result = query.order('issue_date', desc=True).execute()
        return result.data or []

    def _build_invoice_rows(self, invoices: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """
        Enriquece facturas con totales cobrados y balance.
        """
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        payment_totals = self.payment_model.get_applied_totals_by_invoice_ids(invoice_ids)
        payment_totals_base = self.payment_model.get_applied_totals_by_invoice_ids(
            invoice_ids,
            amount_field='amount_base',
        )

        rows: list[dict[str, Any]] = []
        for invoice in invoices:
            invoice_total = _quantize(invoice.get('total'))
            invoice_total_base = self._convert_invoice_amount_to_base(invoice_total, invoice)
            total_paid = _quantize(payment_totals.get(int(invoice['id']), Decimal('0')))
            total_paid_base = _quantize(payment_totals_base.get(int(invoice['id']), Decimal('0')))
            pending_balance = max(invoice_total - total_paid, Decimal('0'))
            pending_balance_base = max(invoice_total_base - total_paid_base, Decimal('0'))
            customer = invoice.get('customers') or {}
            branch = invoice.get('branches') or {}
            currency = normalize_currency(invoice.get('currency'), 'RD$')
            base_currency = normalize_currency(invoice.get('base_currency'), currency)
            gross_total = _quantize(invoice.get('gross_total') or invoice_total)
            retention_amount = _quantize(invoice.get('retention_amount'))

            rows.append(
                {
                    'id': int(invoice['id']),
                    'invoice_number': invoice.get('invoice_number'),
                    'issue_date': invoice.get('issue_date'),
                    'due_date': invoice.get('due_date'),
                    'customer_name': customer.get('name'),
                    'customer_id_number': customer.get('id_number'),
                    'branch_name': branch.get('name'),
                    'status': invoice.get('status'),
                    'currency': currency,
                    'base_currency': base_currency,
                    'exchange_rate': float(_to_decimal(invoice.get('exchange_rate') or 1)),
                    'subtotal': float(_quantize(invoice.get('subtotal'))),
                    'taxable_subtotal': float(_quantize(invoice.get('taxable_subtotal') or invoice.get('subtotal'))),
                    'exempt_subtotal': float(_quantize(invoice.get('exempt_subtotal'))),
                    'discount_amount': float(_quantize(invoice.get('discount_amount'))),
                    'tax_amount': float(_quantize(invoice.get('tax_amount'))),
                    'retention_rate': float(_to_decimal(invoice.get('retention_rate'))),
                    'retention_amount': float(retention_amount),
                    'gross_total': float(gross_total),
                    'total': float(invoice_total),
                    'subtotal_base': float(
                        _quantize(
                            invoice.get('subtotal_base')
                            or self._convert_invoice_amount_to_base(invoice.get('subtotal'), invoice)
                        )
                    ),
                    'taxable_subtotal_base': float(
                        _quantize(
                            invoice.get('taxable_subtotal_base')
                            or self._convert_invoice_amount_to_base(
                                invoice.get('taxable_subtotal') or invoice.get('subtotal'),
                                invoice,
                            )
                        )
                    ),
                    'exempt_subtotal_base': float(
                        _quantize(
                            invoice.get('exempt_subtotal_base')
                            or self._convert_invoice_amount_to_base(invoice.get('exempt_subtotal'), invoice)
                        )
                    ),
                    'tax_amount_base': float(
                        _quantize(
                            invoice.get('tax_amount_base')
                            or self._convert_invoice_amount_to_base(invoice.get('tax_amount'), invoice)
                        )
                    ),
                    'retention_amount_base': float(
                        _quantize(
                            invoice.get('retention_amount_base')
                            or self._convert_invoice_amount_to_base(invoice.get('retention_amount'), invoice)
                        )
                    ),
                    'gross_total_base': float(
                        _quantize(
                            invoice.get('gross_total_base')
                            or self._convert_invoice_amount_to_base(invoice.get('gross_total') or invoice_total, invoice)
                        )
                    ),
                    'total_base': float(invoice_total_base),
                    'total_paid': float(total_paid),
                    'total_paid_base': float(total_paid_base),
                    'pending_balance': float(pending_balance),
                    'pending_balance_base': float(pending_balance_base),
                }
            )

        return rows

    def _fetch_payment_rows(self, filters: ReportFilters) -> list[dict[str, Any]]:
        """
        Obtiene pagos aplicados para reportes de ingresos.
        """
        query = (
            self.supabase.table('payments')
            .select(
                '''
                id, invoice_id, customer_id, amount, amount_base, currency, base_currency,
                payment_method, payment_reference,
                payment_date, status, created_at,
                customers:customer_id(id, name, id_number),
                invoices:invoice_id(id, invoice_number, branch_id, issue_date, due_date, currency, base_currency)
                '''
            )
            .eq('company_id', filters.company_id)
            .eq('status', 'applied')
        )

        if filters.date_from:
            query = query.gte('payment_date', filters.date_from)
        if filters.date_to:
            query = query.lte('payment_date', filters.date_to)
        if filters.customer_id:
            query = query.eq('customer_id', filters.customer_id)

        result = query.order('payment_date', desc=True).execute()
        payments = result.data or []

        if filters.branch_id:
            payments = [
                payment
                for payment in payments
                if (payment.get('invoices') or {}).get('branch_id') == filters.branch_id
            ]

        rows: list[dict[str, Any]] = []
        for payment in payments:
            customer = payment.get('customers') or {}
            invoice = payment.get('invoices') or {}
            amount = _quantize(payment.get('amount'))
            amount_base = _quantize(payment.get('amount_base') or payment.get('amount'))
            rows.append(
                {
                    'id': int(payment['id']),
                    'payment_date': payment.get('payment_date'),
                    'invoice_number': invoice.get('invoice_number'),
                    'customer_name': customer.get('name'),
                    'customer_id_number': customer.get('id_number'),
                    'payment_method': payment.get('payment_method'),
                    'payment_reference': payment.get('payment_reference'),
                    'currency': normalize_currency(payment.get('currency'), invoice.get('currency') or 'RD$'),
                    'base_currency': normalize_currency(
                        payment.get('base_currency'),
                        invoice.get('base_currency') or payment.get('currency') or 'RD$',
                    ),
                    'amount': float(amount),
                    'amount_base': float(amount_base),
                }
            )
        return rows

    def _fetch_product_rows(self, invoice_ids: list[int]) -> list[dict[str, Any]]:
        """
        Obtiene y agrupa items vendidos por producto.
        """
        if not invoice_ids:
            return []

        result = (
            self.supabase.table('invoice_items')
            .select(
                '''
                product_id, product_code, product_name, quantity, unit_price,
                subtotal, tax_amount, total, subtotal_base, tax_amount_base, total_base, invoice_id
                '''
            )
            .in_('invoice_id', invoice_ids)
            .execute()
        )

        aggregates: dict[str, dict[str, Any]] = {}
        for item in result.data or []:
            product_key = str(item.get('product_id') or item.get('product_code') or item.get('product_name') or 'unknown')
            aggregate = aggregates.setdefault(
                product_key,
                {
                    'product_id': item.get('product_id'),
                    'product_code': item.get('product_code'),
                    'product_name': item.get('product_name') or 'Unnamed Product',
                    'quantity': Decimal('0'),
                    'subtotal_base': Decimal('0'),
                    'tax_amount_base': Decimal('0'),
                    'total_base': Decimal('0'),
                },
            )
            aggregate['quantity'] += _to_decimal(item.get('quantity'))
            aggregate['subtotal_base'] += _to_decimal(item.get('subtotal_base') or item.get('subtotal'))
            aggregate['tax_amount_base'] += _to_decimal(item.get('tax_amount_base') or item.get('tax_amount'))
            aggregate['total_base'] += _to_decimal(item.get('total_base') or item.get('total'))

        rows = []
        for aggregate in aggregates.values():
            rows.append(
                {
                    'product_code': aggregate['product_code'],
                    'product_name': aggregate['product_name'],
                    'quantity': float(_quantize(aggregate['quantity'])),
                    'subtotal': float(_quantize(aggregate['subtotal_base'])),
                    'tax_amount': float(_quantize(aggregate['tax_amount_base'])),
                    'total': float(_quantize(aggregate['total_base'])),
                    'subtotal_base': float(_quantize(aggregate['subtotal_base'])),
                    'tax_amount_base': float(_quantize(aggregate['tax_amount_base'])),
                    'total_base': float(_quantize(aggregate['total_base'])),
                }
            )

        rows.sort(key=lambda item: item['total'], reverse=True)
        return rows

    def _build_methods_breakdown(self, payments: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """
        Resume montos por metodo de pago.
        """
        total_amount = sum((_to_decimal(payment.get('amount_base') or payment.get('amount')) for payment in payments), Decimal('0'))
        by_method: list[dict[str, Any]] = []

        for method in PaymentMethods.ALL:
            method_total = sum(
                (
                    _to_decimal(payment.get('amount_base') or payment.get('amount'))
                    for payment in payments
                    if payment.get('payment_method') == method
                ),
                Decimal('0'),
            )
            count = sum(1 for payment in payments if payment.get('payment_method') == method)

            if count == 0 and method_total == 0:
                continue

            percentage = Decimal('0')
            if total_amount > 0:
                percentage = (method_total / total_amount) * Decimal('100')

            by_method.append(
                {
                    'payment_method': method,
                    'label': PaymentMethods.LABELS.get(method, method.title()),
                    'count': count,
                    'total': float(_quantize(method_total)),
                    'percentage': float(_quantize(percentage)),
                }
            )

        return by_method

    def _build_sales_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte de ventas.
        """
        invoice_rows = self._build_invoice_rows(self._fetch_invoice_records(filters))
        summary_currency = self._resolve_summary_currency(invoice_rows=invoice_rows)
        summary = {
            'total_invoices': len(invoice_rows),
            'summary_currency': summary_currency,
            'total_billed': float(_quantize(sum((_to_decimal(row['total_base']) for row in invoice_rows), Decimal('0')))),
            'total_collected': float(
                _quantize(sum((_to_decimal(row['total_paid_base']) for row in invoice_rows), Decimal('0')))
            ),
            'total_pending': float(
                _quantize(sum((_to_decimal(row['pending_balance_base']) for row in invoice_rows), Decimal('0')))
            ),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount_base']) for row in invoice_rows), Decimal('0')))),
        }

        columns = [
            {'key': 'invoice_number', 'label': 'Invoice'},
            {'key': 'issue_date', 'label': 'Issue Date'},
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'branch_name', 'label': 'Branch'},
            {'key': 'status', 'label': 'Status'},
            {'key': 'currency', 'label': 'Currency'},
            {'key': 'gross_total', 'label': 'Gross Total'},
            {'key': 'retention_amount', 'label': 'Retention'},
            {'key': 'total', 'label': 'Total'},
            {'key': 'total_base', 'label': 'Total (Base)'},
            {'key': 'total_paid', 'label': 'Collected'},
            {'key': 'total_paid_base', 'label': 'Collected (Base)'},
            {'key': 'pending_balance', 'label': 'Pending'},
            {'key': 'pending_balance_base', 'label': 'Pending (Base)'},
        ]
        return {'columns': columns, 'rows': invoice_rows, 'summary': summary}

    def _build_income_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte de ingresos cobrados.
        """
        payment_rows = self._fetch_payment_rows(filters)
        total_collected = sum((_to_decimal(row['amount_base']) for row in payment_rows), Decimal('0'))
        summary_currency = self._resolve_summary_currency(payment_rows=payment_rows)

        summary = {
            'total_payments': len(payment_rows),
            'summary_currency': summary_currency,
            'total_collected': float(_quantize(total_collected)),
            'average_payment': float(
                _quantize(total_collected / Decimal(len(payment_rows))) if payment_rows else Decimal('0')
            ),
            'methods_breakdown': self._build_methods_breakdown(payment_rows),
        }

        columns = [
            {'key': 'payment_date', 'label': 'Payment Date'},
            {'key': 'invoice_number', 'label': 'Invoice'},
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'payment_method', 'label': 'Method'},
            {'key': 'payment_reference', 'label': 'Reference'},
            {'key': 'currency', 'label': 'Currency'},
            {'key': 'amount', 'label': 'Amount'},
            {'key': 'amount_base', 'label': 'Amount (Base)'},
        ]
        return {'columns': columns, 'rows': payment_rows, 'summary': summary}

    def _build_customer_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte agrupado por cliente.
        """
        invoice_rows = self._build_invoice_rows(self._fetch_invoice_records(filters))
        by_customer: dict[str, dict[str, Any]] = {}

        for row in invoice_rows:
            customer_key = str(row.get('customer_id_number') or row.get('customer_name') or 'unknown')
            aggregate = by_customer.setdefault(
                customer_key,
                {
                    'customer_name': row.get('customer_name') or 'Unknown Customer',
                    'customer_id_number': row.get('customer_id_number'),
                    'base_currency': row.get('base_currency') or row.get('currency') or 'RD$',
                    'total_invoices': 0,
                    'total_billed': Decimal('0'),
                    'total_collected': Decimal('0'),
                    'pending_balance': Decimal('0'),
                },
            )
            aggregate['total_invoices'] += 1
            aggregate['total_billed'] += _to_decimal(row.get('total_base'))
            aggregate['total_collected'] += _to_decimal(row.get('total_paid_base'))
            aggregate['pending_balance'] += _to_decimal(row.get('pending_balance_base'))

        rows = []
        for aggregate in by_customer.values():
            rows.append(
                {
                    'customer_name': aggregate['customer_name'],
                    'customer_id_number': aggregate['customer_id_number'],
                    'base_currency': aggregate['base_currency'],
                    'total_invoices': aggregate['total_invoices'],
                    'total_billed': float(_quantize(aggregate['total_billed'])),
                    'total_collected': float(_quantize(aggregate['total_collected'])),
                    'pending_balance': float(_quantize(aggregate['pending_balance'])),
                }
            )

        rows.sort(key=lambda item: item['total_billed'], reverse=True)
        summary = {
            'total_customers': len(rows),
            'summary_currency': self._resolve_summary_currency(invoice_rows=invoice_rows),
            'total_billed': float(_quantize(sum((_to_decimal(row['total_billed']) for row in rows), Decimal('0')))),
            'total_collected': float(
                _quantize(sum((_to_decimal(row['total_collected']) for row in rows), Decimal('0')))
            ),
            'total_pending': float(
                _quantize(sum((_to_decimal(row['pending_balance']) for row in rows), Decimal('0')))
            ),
        }

        columns = [
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'customer_id_number', 'label': 'ID Number'},
            {'key': 'total_invoices', 'label': 'Invoices'},
            {'key': 'total_billed', 'label': 'Billed (Base)'},
            {'key': 'total_collected', 'label': 'Collected (Base)'},
            {'key': 'pending_balance', 'label': 'Pending (Base)'},
        ]
        return {'columns': columns, 'rows': rows, 'summary': summary}

    def _build_product_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte por producto.
        """
        invoices = self._fetch_invoice_records(filters)
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        rows = self._fetch_product_rows(invoice_ids)
        summary_currency = self._resolve_summary_currency(invoice_rows=self._build_invoice_rows(invoices))
        summary = {
            'total_products': len(rows),
            'summary_currency': summary_currency,
            'total_quantity': float(_quantize(sum((_to_decimal(row['quantity']) for row in rows), Decimal('0')))),
            'total_revenue': float(_quantize(sum((_to_decimal(row['total_base']) for row in rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount_base']) for row in rows), Decimal('0')))),
        }

        columns = [
            {'key': 'product_code', 'label': 'Code'},
            {'key': 'product_name', 'label': 'Product'},
            {'key': 'quantity', 'label': 'Quantity'},
            {'key': 'subtotal_base', 'label': 'Subtotal (Base)'},
            {'key': 'tax_amount_base', 'label': 'Tax (Base)'},
            {'key': 'total_base', 'label': 'Revenue (Base)'},
        ]
        return {'columns': columns, 'rows': rows, 'summary': summary}

    def _build_tax_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte de ITBIS.
        """
        invoice_rows = self._build_invoice_rows(self._fetch_invoice_records(filters))
        rows = [
            {
                'invoice_number': row['invoice_number'],
                'issue_date': row['issue_date'],
                'customer_name': row['customer_name'],
                'currency': row['currency'],
                'taxable_subtotal': row['taxable_subtotal'],
                'exempt_subtotal': row['exempt_subtotal'],
                'tax_amount': row['tax_amount'],
                'retention_rate': row['retention_rate'],
                'retention_amount': row['retention_amount'],
                'gross_total': row['gross_total'],
                'total': row['total'],
                'taxable_subtotal_base': row['taxable_subtotal_base'],
                'exempt_subtotal_base': row['exempt_subtotal_base'],
                'tax_amount_base': row['tax_amount_base'],
                'retention_amount_base': row['retention_amount_base'],
                'gross_total_base': row['gross_total_base'],
                'total_base': row['total_base'],
            }
            for row in invoice_rows
        ]

        summary = {
            'summary_currency': self._resolve_summary_currency(invoice_rows=invoice_rows),
            'taxable_base': float(_quantize(sum((_to_decimal(row['taxable_subtotal_base']) for row in rows), Decimal('0')))),
            'exempt_total': float(_quantize(sum((_to_decimal(row['exempt_subtotal_base']) for row in rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount_base']) for row in rows), Decimal('0')))),
            'total_retained': float(
                _quantize(sum((_to_decimal(row['retention_amount_base']) for row in rows), Decimal('0')))
            ),
            'gross_total': float(_quantize(sum((_to_decimal(row['gross_total_base']) for row in rows), Decimal('0')))),
            'net_total': float(_quantize(sum((_to_decimal(row['total_base']) for row in rows), Decimal('0')))),
        }

        columns = [
            {'key': 'invoice_number', 'label': 'Invoice'},
            {'key': 'issue_date', 'label': 'Issue Date'},
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'currency', 'label': 'Currency'},
            {'key': 'taxable_subtotal', 'label': 'Taxable Base'},
            {'key': 'exempt_subtotal', 'label': 'Exempt Amount'},
            {'key': 'tax_amount', 'label': 'Tax'},
            {'key': 'retention_rate', 'label': 'Retention %'},
            {'key': 'retention_amount', 'label': 'Retention'},
            {'key': 'gross_total', 'label': 'Gross Total'},
            {'key': 'total', 'label': 'Total'},
            {'key': 'total_base', 'label': 'Total (Base)'},
        ]
        return {'columns': columns, 'rows': rows, 'summary': summary}

    def _build_607_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye una salida fiscal ligera estilo 607.
        """
        invoice_rows = self._build_invoice_rows(self._fetch_invoice_records(filters))
        rows = [
            {
                'issue_date': row['issue_date'],
                'invoice_number': row['invoice_number'],
                'customer_id_number': row['customer_id_number'],
                'customer_name': row['customer_name'],
                'subtotal': row['subtotal'],
                'tax_amount': row['tax_amount'],
                'total': row['total'],
                'status': row['status'],
            }
            for row in invoice_rows
        ]

        summary = {
            'total_documents': len(rows),
            'summary_currency': self._resolve_summary_currency(invoice_rows=invoice_rows),
            'taxable_base': float(_quantize(sum((_to_decimal(row['subtotal_base']) for row in invoice_rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount_base']) for row in invoice_rows), Decimal('0')))),
            'gross_total': float(_quantize(sum((_to_decimal(row['total_base']) for row in invoice_rows), Decimal('0')))),
        }

        columns = [
            {'key': 'issue_date', 'label': 'Issue Date'},
            {'key': 'invoice_number', 'label': 'Invoice'},
            {'key': 'customer_id_number', 'label': 'Customer ID'},
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'subtotal', 'label': 'Subtotal'},
            {'key': 'tax_amount', 'label': 'Tax'},
            {'key': 'total', 'label': 'Total'},
            {'key': 'status', 'label': 'Status'},
        ]
        return {'columns': columns, 'rows': rows, 'summary': summary}

    def _build_report_snapshot(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el snapshot completo segun el tipo solicitado.
        """
        builders = {
            ReportTypes.SALES: self._build_sales_report,
            ReportTypes.INCOME: self._build_income_report,
            ReportTypes.CUSTOMERS: self._build_customer_report,
            ReportTypes.PRODUCTS: self._build_product_report,
            ReportTypes.TAX: self._build_tax_report,
            ReportTypes.REPORT_607: self._build_607_report,
        }

        builder = builders.get(filters.report_type)
        if builder is None:
            raise ValueError('Unsupported report_type')

        return builder(filters)

    def _build_file_name(self, filters: ReportFilters) -> str:
        """
        Genera un nombre base de archivo legible.
        """
        today = datetime.utcnow().strftime('%Y%m%d')
        suffix = filters.report_type.replace(' ', '_')
        extension = 'xlsx' if filters.format == ReportFormats.EXCEL else filters.format
        return f'billify_{suffix}_{today}.{extension}'

    def _store_generated_report(
        self,
        user: dict[str, Any],
        filters: ReportFilters,
        snapshot: dict[str, Any],
    ) -> dict[str, Any]:
        """
        Persiste el snapshot cuando la tabla existe.
        """
        config = self.REPORT_CATALOG[filters.report_type]
        payload = {
            'company_id': filters.company_id,
            'report_type': filters.report_type,
            'report_name': config['label'],
            'format': filters.format,
            'period_start': filters.date_from,
            'period_end': filters.date_to,
            'filters': {
                'customer_id': filters.customer_id,
                'branch_id': filters.branch_id,
            },
            'summary': snapshot['summary'],
            'payload': {
                'columns': snapshot['columns'],
                'rows': snapshot['rows'],
            },
            'row_count': len(snapshot['rows']),
            'status': 'ready',
            'file_name': self._build_file_name(filters),
            'generated_by': user['id'],
        }

        try:
            created = self.report_model.create_report(payload)
            if created and created.get('id'):
                stored = self.report_model.get_by_id_with_relations(int(created['id']))
                if stored:
                    return stored
            return created or {**payload, 'id': None}
        except APIError as error:
            if _is_missing_relation(error, 'generated_reports'):
                return {
                    **payload,
                    'id': None,
                    'created_at': datetime.utcnow().isoformat(),
                    'persisted': False,
                }
            raise

    def list_reports(self, user: dict[str, Any], company_id: int, limit: int = 12) -> list[dict[str, Any]]:
        """
        Retorna historial de reportes por empresa.
        """
        self.access.ensure_report_access(user, company_id)
        try:
            return self.report_model.list_by_company(company_id, limit)
        except APIError as error:
            if _is_missing_relation(error, 'generated_reports'):
                return []
            raise

    def get_report(self, user: dict[str, Any], report_id: int) -> dict[str, Any]:
        """
        Retorna un reporte puntual.
        """
        report = self.report_model.get_by_id_with_relations(report_id)
        if not report:
            raise ValueError('Report not found')

        self.access.ensure_report_access(user, int(report['company_id']))
        return report

    def generate_report(self, user: dict[str, Any], raw_data: dict[str, Any] | None) -> dict[str, Any]:
        """
        Genera y registra un reporte.
        """
        if not raw_data:
            raise ValueError('Request body is required')

        filters = self.parse_filters(raw_data, require_report_type=True)
        self.access.ensure_generate_access(user, filters.company_id)

        config = self.REPORT_CATALOG.get(filters.report_type)
        if not config:
            raise ValueError('Unsupported report_type')
        if filters.format not in config['formats']:
            raise ValueError('This report_type does not support the selected format')

        snapshot = self._build_report_snapshot(filters)
        report = self._store_generated_report(user, filters, snapshot)

        return {
            'report': report,
            'summary': snapshot['summary'],
            'preview': snapshot['rows'][:12],
            'columns': snapshot['columns'],
        }

    def download_report(
        self,
        user: dict[str, Any],
        report_id: int,
        format_override: str | None = None,
    ) -> tuple[bytes, str, str]:
        """
        Genera un archivo descargable desde un reporte guardado.
        """
        report = self.get_report(user, report_id)
        format_name = format_override or report.get('format') or ReportFormats.PDF

        if format_name not in ReportFormats.ALL:
            raise ValueError('Unsupported format')

        return self.exporter.export(report, format_name)

    def get_stats(self, user: dict[str, Any], raw_filters: dict[str, Any]) -> dict[str, Any]:
        """
        Retorna estadisticas globales del modulo.
        """
        filters = self.parse_filters(raw_filters, require_report_type=False)
        self.access.ensure_report_access(user, filters.company_id)

        invoice_rows = self._build_invoice_rows(self._fetch_invoice_records(filters))
        payment_rows = self._fetch_payment_rows(filters)

        history = self.list_reports(user, filters.company_id, limit=50)
        current_month_prefix = datetime.utcnow().strftime('%Y-%m')
        reports_this_month = sum(
            1 for report in history if str(report.get('created_at') or '').startswith(current_month_prefix)
        )

        return {
            'total_reports_generated': len(history),
            'reports_this_month': reports_this_month,
            'summary_currency': self._resolve_summary_currency(
                invoice_rows=invoice_rows,
                payment_rows=payment_rows,
            ),
            'sales_total': float(_quantize(sum((_to_decimal(row['total_base']) for row in invoice_rows), Decimal('0')))),
            'total_collected': float(
                _quantize(sum((_to_decimal(row['amount_base']) for row in payment_rows), Decimal('0')))
            ),
            'outstanding_balance': float(
                _quantize(sum((_to_decimal(row['pending_balance_base']) for row in invoice_rows), Decimal('0')))
            ),
            'tax_total': float(
                _quantize(sum((_to_decimal(row['tax_amount_base']) for row in invoice_rows), Decimal('0')))
            ),
            'last_generated_at': history[0].get('created_at') if history else None,
        }
