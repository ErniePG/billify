"""
Generated report model for reporting history.
"""

from __future__ import annotations

from typing import Any

from app.models.BaseModel import BaseModel


class GeneratedReport(BaseModel):
    """
    Modelo oficial para la tabla generated_reports.
    """

    TABLE_NAME = 'generated_reports'

    ALLOWED_CREATE = [
        'company_id',
        'report_type',
        'report_name',
        'format',
        'period_start',
        'period_end',
        'filters',
        'summary',
        'payload',
        'row_count',
        'status',
        'file_name',
        'file_url',
        'generated_by',
    ]

    def list_by_company(self, company_id: int, limit: int = 20) -> list[dict[str, Any]]:
        """
        Retorna el historial de reportes de una empresa.
        """
        result = (
            self._table()
            .select(
                '''
                *,
                users:generated_by(first_name, last_name, email)
                '''
            )
            .eq('company_id', company_id)
            .order('created_at', desc=True)
            .limit(limit)
            .execute()
        )
        return result.data or []

    def get_by_id_with_relations(self, report_id: int) -> dict[str, Any] | None:
        """
        Obtiene un reporte puntual con datos del usuario generador.
        """
        result = (
            self._table()
            .select(
                '''
                *,
                users:generated_by(first_name, last_name, email)
                '''
            )
            .eq('id', report_id)
            .limit(1)
            .execute()
        )
        return result.data[0] if result.data else None

    def create_report(self, data: dict[str, Any]) -> dict[str, Any] | None:
        """
        Crea un reporte filtrando campos permitidos.
        """
        report_data = self._filter_allowed_fields(data, self.ALLOWED_CREATE)
        return self.create(report_data)
