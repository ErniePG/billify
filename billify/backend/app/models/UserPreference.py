"""
User preference model.
"""

from __future__ import annotations

from typing import Any

from app.models.BaseModel import BaseModel


class UserPreference(BaseModel):
    """
    Modelo oficial para la tabla user_preferences.
    """

    TABLE_NAME = 'user_preferences'

    ALLOWED_FIELDS = [
        'theme',
        'density',
        'language',
        'date_format',
        'sidebar_collapsed',
        'reduce_motion',
        'show_dashboard_totals',
        'email_notifications',
        'invoice_notifications',
        'payment_notifications',
        'report_notifications',
        'marketing_notifications',
    ]

    def get_by_user_id(self, user_id: str) -> dict[str, Any] | None:
        """
        Obtiene las preferencias de un usuario.
        """
        result = (
            self._table()
            .select('*')
            .eq('user_id', user_id)
            .limit(1)
            .execute()
        )
        return result.data[0] if result.data else None

    def upsert_preferences(self, user_id: str, data: dict[str, Any]) -> dict[str, Any] | None:
        """
        Inserta o actualiza preferencias del usuario.
        """
        payload = {'user_id': user_id, **self._filter_allowed_fields(data, self.ALLOWED_FIELDS)}
        result = self._table().upsert(payload, on_conflict='user_id').execute()
        return result.data[0] if result.data else self.get_by_user_id(user_id)
