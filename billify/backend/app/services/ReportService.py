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

from postgrest.exceptions import APIError
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.supabase import get_supabase_client
from app.models.GeneratedReport import GeneratedReport
from app.models.Payment import Payment
from app.utils.constants import CompanyRoles, InvoiceStatus, PaymentMethods, ReportFormats, ReportTypes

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

    def get_membership(self, user_id: str, company_id: int) -> dict[str, Any] | None:
        """
        Retorna la membresia del usuario en una empresa.
        """
        result = (
            self.supabase.table('company_users')
            .select('id, company_role, is_owner')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def ensure_company_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso de lectura.
        """
        if user.get('is_super_admin'):
            return None

        membership = self.get_membership(str(user['id']), company_id)
        if not membership:
            raise PermissionError('You do not have access to this company')

        return membership

    def ensure_generate_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso suficiente para generar reportes.
        """
        membership = self.ensure_company_access(user, company_id)

        if user.get('is_super_admin'):
            return membership

        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.REPORT_ROLES:
            raise PermissionError('You do not have permission to generate reports')

        return membership

    def ensure_report_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso suficiente para consultar o descargar reportes.
        """
        membership = self.ensure_company_access(user, company_id)

        if user.get('is_super_admin'):
            return membership

        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.REPORT_ROLES:
            raise PermissionError('You do not have permission to access reports')

        return membership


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
        'issue_date': 'Fecha de emisión',
        'due_date': 'Fecha de vencimiento',
        'customer_name': 'Cliente',
        'customer_id_number': 'Identificación',
        'branch_name': 'Sucursal',
        'status': 'Estado',
        'subtotal': 'Subtotal',
        'tax_amount': 'ITBIS',
        'total': 'Total',
        'total_paid': 'Cobrado',
        'pending_balance': 'Pendiente',
        'payment_date': 'Fecha de pago',
        'payment_method': 'Método',
        'payment_reference': 'Referencia',
        'amount': 'Monto',
        'product_code': 'Código',
        'product_name': 'Producto',
        'quantity': 'Cantidad',
    }
    SUMMARY_LABELS = {
        'total_invoices': 'Total de facturas',
        'total_billed': 'Total facturado',
        'total_collected': 'Total cobrado',
        'total_pending': 'Total pendiente',
        'total_tax': 'ITBIS total',
        'total_payments': 'Total de pagos',
        'average_payment': 'Pago promedio',
        'methods_breakdown': 'Desglose por método',
        'total_customers': 'Total de clientes',
        'pending_balance': 'Balance pendiente',
        'total_products': 'Total de productos',
        'total_quantity': 'Cantidad total',
        'total_revenue': 'Ingresos totales',
        'taxable_base': 'Base imponible',
        'gross_total': 'Monto bruto',
        'total_documents': 'Total de documentos',
        'count': 'Cantidad',
        'label': 'Descripción',
        'percentage': 'Porcentaje',
        'payment_method': 'Método de pago',
    }
    FORMAT_LABELS = {
        ReportFormats.PDF: 'PDF',
        ReportFormats.EXCEL: 'Excel (.xlsx)',
        ReportFormats.CSV: 'CSV',
        ReportFormats.TXT: 'TXT',
    }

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
            header_cell.alignment = Alignment(horizontal='center', vertical='center')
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
                cell.alignment = Alignment(vertical='top')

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
            sheet.column_dimensions[column_letter].width = min(max_length + 2, 32)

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
            pagesize=letter,
            leftMargin=0.7 * inch,
            rightMargin=0.7 * inch,
            topMargin=0.7 * inch,
            bottomMargin=0.7 * inch,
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

        story: list[Any] = [
            Paragraph(self._display_report_name(report), title_style),
            Paragraph(
                f"Tipo: {self._display_report_name(report)} | Formato: {self._format_label(report.get('format'))}",
                meta_style,
            ),
            Paragraph(
                f"Generado: {self._value_as_text(report.get('created_at'))}",
                meta_style,
            ),
            Spacer(1, 0.15 * inch),
        ]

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
            table_rows = [self._display_column_labels(columns)]
            for row in rows:
                table_rows.append([self._value_as_text(row.get(column['key'])) for column in columns])

            column_count = max(len(columns), 1)
            available_width = 7.0 * inch
            col_width = available_width / column_count
            table = Table(table_rows, colWidths=[col_width] * column_count, repeatRows=1)
            table.setStyle(
                TableStyle(
                    [
                        ('BACKGROUND', (0, 0), (-1, 0), self.PDF_PRIMARY),
                        ('TEXTCOLOR', (0, 0), (-1, 0), self.PDF_DARK),
                        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                        ('FONTSIZE', (0, 0), (-1, -1), 8),
                        ('GRID', (0, 0), (-1, -1), 0.35, self.PDF_BORDER),
                        ('BACKGROUND', (0, 1), (-1, -1), colors.white),
                        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, self.PDF_LIGHT]),
                        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                        ('PADDING', (0, 0), (-1, -1), 5),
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
            'label': 'Sales Report',
            'description': 'Detailed invoice-level sales analysis.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': True,
        },
        ReportTypes.INCOME: {
            'label': 'Income Report',
            'description': 'Collected payments grouped by period and payment method.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': False,
        },
        ReportTypes.CUSTOMERS: {
            'label': 'Customer Report',
            'description': 'Sales, collections and pending balances per customer.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': False,
        },
        ReportTypes.PRODUCTS: {
            'label': 'Product Report',
            'description': 'Revenue, tax and quantity sold by product.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': False,
            'supports_branch_filter': True,
        },
        ReportTypes.TAX: {
            'label': 'Tax Report',
            'description': 'Taxable base and ITBIS totals by invoice.',
            'formats': [ReportFormats.PDF, ReportFormats.EXCEL, ReportFormats.CSV],
            'supports_customer_filter': True,
            'supports_branch_filter': True,
        },
        ReportTypes.REPORT_607: {
            'label': 'Fiscal 607 Report',
            'description': 'Fiscal sales extract ready for monthly review.',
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
        self.exporter = ReportExportService()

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

    def _fetch_invoice_records(self, filters: ReportFilters) -> list[dict[str, Any]]:
        """
        Obtiene facturas base para varios reportes.
        """
        query = (
            self.supabase.table('invoices')
            .select(
                '''
                id, company_id, customer_id, branch_id, invoice_number, issue_date, due_date,
                subtotal, tax_amount, total, discount_amount, status,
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

        rows: list[dict[str, Any]] = []
        for invoice in invoices:
            invoice_total = _quantize(invoice.get('total'))
            total_paid = _quantize(payment_totals.get(int(invoice['id']), Decimal('0')))
            pending_balance = max(invoice_total - total_paid, Decimal('0'))
            customer = invoice.get('customers') or {}
            branch = invoice.get('branches') or {}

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
                    'subtotal': float(_quantize(invoice.get('subtotal'))),
                    'discount_amount': float(_quantize(invoice.get('discount_amount'))),
                    'tax_amount': float(_quantize(invoice.get('tax_amount'))),
                    'total': float(invoice_total),
                    'total_paid': float(total_paid),
                    'pending_balance': float(pending_balance),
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
                id, invoice_id, customer_id, amount, payment_method, payment_reference,
                payment_date, status, created_at,
                customers:customer_id(id, name, id_number),
                invoices:invoice_id(id, invoice_number, branch_id, issue_date, due_date)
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
            rows.append(
                {
                    'id': int(payment['id']),
                    'payment_date': payment.get('payment_date'),
                    'invoice_number': invoice.get('invoice_number'),
                    'customer_name': customer.get('name'),
                    'customer_id_number': customer.get('id_number'),
                    'payment_method': payment.get('payment_method'),
                    'payment_reference': payment.get('payment_reference'),
                    'amount': float(amount),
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
                subtotal, tax_amount, total, invoice_id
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
                    'subtotal': Decimal('0'),
                    'tax_amount': Decimal('0'),
                    'total': Decimal('0'),
                },
            )
            aggregate['quantity'] += _to_decimal(item.get('quantity'))
            aggregate['subtotal'] += _to_decimal(item.get('subtotal'))
            aggregate['tax_amount'] += _to_decimal(item.get('tax_amount'))
            aggregate['total'] += _to_decimal(item.get('total'))

        rows = []
        for aggregate in aggregates.values():
            rows.append(
                {
                    'product_code': aggregate['product_code'],
                    'product_name': aggregate['product_name'],
                    'quantity': float(_quantize(aggregate['quantity'])),
                    'subtotal': float(_quantize(aggregate['subtotal'])),
                    'tax_amount': float(_quantize(aggregate['tax_amount'])),
                    'total': float(_quantize(aggregate['total'])),
                }
            )

        rows.sort(key=lambda item: item['total'], reverse=True)
        return rows

    def _build_methods_breakdown(self, payments: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """
        Resume montos por metodo de pago.
        """
        total_amount = sum((_to_decimal(payment.get('amount')) for payment in payments), Decimal('0'))
        by_method: list[dict[str, Any]] = []

        for method in PaymentMethods.ALL:
            method_total = sum(
                (_to_decimal(payment.get('amount')) for payment in payments if payment.get('payment_method') == method),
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
        summary = {
            'total_invoices': len(invoice_rows),
            'total_billed': float(_quantize(sum((_to_decimal(row['total']) for row in invoice_rows), Decimal('0')))),
            'total_collected': float(_quantize(sum((_to_decimal(row['total_paid']) for row in invoice_rows), Decimal('0')))),
            'total_pending': float(_quantize(sum((_to_decimal(row['pending_balance']) for row in invoice_rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount']) for row in invoice_rows), Decimal('0')))),
        }

        columns = [
            {'key': 'invoice_number', 'label': 'Invoice'},
            {'key': 'issue_date', 'label': 'Issue Date'},
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'branch_name', 'label': 'Branch'},
            {'key': 'status', 'label': 'Status'},
            {'key': 'subtotal', 'label': 'Subtotal'},
            {'key': 'tax_amount', 'label': 'Tax'},
            {'key': 'total', 'label': 'Total'},
            {'key': 'total_paid', 'label': 'Collected'},
            {'key': 'pending_balance', 'label': 'Pending'},
        ]
        return {'columns': columns, 'rows': invoice_rows, 'summary': summary}

    def _build_income_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte de ingresos cobrados.
        """
        payment_rows = self._fetch_payment_rows(filters)
        total_collected = sum((_to_decimal(row['amount']) for row in payment_rows), Decimal('0'))

        summary = {
            'total_payments': len(payment_rows),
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
            {'key': 'amount', 'label': 'Amount'},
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
                    'total_invoices': 0,
                    'total_billed': Decimal('0'),
                    'total_collected': Decimal('0'),
                    'pending_balance': Decimal('0'),
                },
            )
            aggregate['total_invoices'] += 1
            aggregate['total_billed'] += _to_decimal(row.get('total'))
            aggregate['total_collected'] += _to_decimal(row.get('total_paid'))
            aggregate['pending_balance'] += _to_decimal(row.get('pending_balance'))

        rows = []
        for aggregate in by_customer.values():
            rows.append(
                {
                    'customer_name': aggregate['customer_name'],
                    'customer_id_number': aggregate['customer_id_number'],
                    'total_invoices': aggregate['total_invoices'],
                    'total_billed': float(_quantize(aggregate['total_billed'])),
                    'total_collected': float(_quantize(aggregate['total_collected'])),
                    'pending_balance': float(_quantize(aggregate['pending_balance'])),
                }
            )

        rows.sort(key=lambda item: item['total_billed'], reverse=True)
        summary = {
            'total_customers': len(rows),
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
            {'key': 'total_billed', 'label': 'Billed'},
            {'key': 'total_collected', 'label': 'Collected'},
            {'key': 'pending_balance', 'label': 'Pending'},
        ]
        return {'columns': columns, 'rows': rows, 'summary': summary}

    def _build_product_report(self, filters: ReportFilters) -> dict[str, Any]:
        """
        Construye el reporte por producto.
        """
        invoices = self._fetch_invoice_records(filters)
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        rows = self._fetch_product_rows(invoice_ids)
        summary = {
            'total_products': len(rows),
            'total_quantity': float(_quantize(sum((_to_decimal(row['quantity']) for row in rows), Decimal('0')))),
            'total_revenue': float(_quantize(sum((_to_decimal(row['total']) for row in rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount']) for row in rows), Decimal('0')))),
        }

        columns = [
            {'key': 'product_code', 'label': 'Code'},
            {'key': 'product_name', 'label': 'Product'},
            {'key': 'quantity', 'label': 'Quantity'},
            {'key': 'subtotal', 'label': 'Subtotal'},
            {'key': 'tax_amount', 'label': 'Tax'},
            {'key': 'total', 'label': 'Revenue'},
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
                'subtotal': row['subtotal'],
                'tax_amount': row['tax_amount'],
                'total': row['total'],
            }
            for row in invoice_rows
        ]

        summary = {
            'taxable_base': float(_quantize(sum((_to_decimal(row['subtotal']) for row in rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount']) for row in rows), Decimal('0')))),
            'gross_total': float(_quantize(sum((_to_decimal(row['total']) for row in rows), Decimal('0')))),
        }

        columns = [
            {'key': 'invoice_number', 'label': 'Invoice'},
            {'key': 'issue_date', 'label': 'Issue Date'},
            {'key': 'customer_name', 'label': 'Customer'},
            {'key': 'subtotal', 'label': 'Taxable Base'},
            {'key': 'tax_amount', 'label': 'Tax'},
            {'key': 'total', 'label': 'Total'},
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
            'taxable_base': float(_quantize(sum((_to_decimal(row['subtotal']) for row in rows), Decimal('0')))),
            'total_tax': float(_quantize(sum((_to_decimal(row['tax_amount']) for row in rows), Decimal('0')))),
            'gross_total': float(_quantize(sum((_to_decimal(row['total']) for row in rows), Decimal('0')))),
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
            'sales_total': float(_quantize(sum((_to_decimal(row['total']) for row in invoice_rows), Decimal('0')))),
            'total_collected': float(
                _quantize(sum((_to_decimal(row['amount']) for row in payment_rows), Decimal('0')))
            ),
            'outstanding_balance': float(
                _quantize(sum((_to_decimal(row['pending_balance']) for row in invoice_rows), Decimal('0')))
            ),
            'tax_total': float(
                _quantize(sum((_to_decimal(row['tax_amount']) for row in invoice_rows), Decimal('0')))
            ),
            'last_generated_at': history[0].get('created_at') if history else None,
        }
