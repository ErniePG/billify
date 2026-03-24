"""
Modelo Base (BaseModel)
Clase padre que provee funcionalidad común a todos los modelos.
Maneja la conexión a Supabase y operaciones CRUD genéricas.
"""

import os
from supabase import create_client


class BaseModel:
    """
    Clase base para todos los modelos de Billify.
    Proporciona conexión a Supabase y operaciones básicas reutilizables.
    Todos los modelos heredan de esta clase.
    """

    # Nombre de la tabla en Supabase — debe ser definido por cada subclase
    TABLE_NAME = None

    def __init__(self):
        # Inicializar cliente de Supabase
        self.supabase = self._get_client()

    def _get_client(self):
        """Crea y retorna el cliente de Supabase."""
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_KEY")
        if not url or not key:
            raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
        return create_client(url, key)

    def _table(self):
        """Retorna la referencia a la tabla de este modelo."""
        if not self.TABLE_NAME:
            raise NotImplementedError("TABLE_NAME must be defined in subclass")
        return self.supabase.table(self.TABLE_NAME)

    # --------------------------------------------------------
    # Operaciones CRUD genéricas
    # --------------------------------------------------------

    def find_by_id(self, record_id):
        """
        Busca un registro por su ID primario.
        Retorna el registro o None si no existe.
        """
        result = self._table() \
            .select('*') \
            .eq('id', record_id) \
            .single() \
            .execute()
        return result.data

    def find_all(self, filters=None, order_by='created_at', desc=True):
        """
        Retorna todos los registros con filtros opcionales.

        Args:
            filters: dict de columna → valor para filtrar
            order_by: columna para ordenar
            desc: True para descendente
        """
        query = self._table().select('*')

        if filters:
            for column, value in filters.items():
                query = query.eq(column, value)

        result = query.order(order_by, desc=desc).execute()
        return result.data or []

    def create(self, data: dict):
        """
        Inserta un nuevo registro.
        Retorna el registro creado.
        """
        result = self._table().insert(data).execute()
        return result.data[0] if result.data else None

    def update(self, record_id, data: dict):
        """
        Actualiza un registro por su ID.
        Retorna el registro actualizado.
        """
        result = self._table() \
            .update(data) \
            .eq('id', record_id) \
            .execute()
        return result.data[0] if result.data else None

    def soft_delete(self, record_id):
        """
        Desactiva un registro (soft delete).
        Pone is_active = False en lugar de eliminar.
        """
        result = self._table() \
            .update({'is_active': False}) \
            .eq('id', record_id) \
            .execute()
        return bool(result.data)

    def hard_delete(self, record_id):
        """
        Elimina un registro permanentemente.
        Usar con cuidado — preferir soft_delete.
        """
        result = self._table() \
            .delete() \
            .eq('id', record_id) \
            .execute()
        return bool(result.data)

    def exists(self, record_id):
        """Verifica si un registro existe por su ID."""
        result = self._table() \
            .select('id') \
            .eq('id', record_id) \
            .execute()
        return bool(result.data)

    def count(self, filters=None):
        """Cuenta registros con filtros opcionales."""
        query = self._table().select('id')
        if filters:
            for column, value in filters.items():
                query = query.eq(column, value)
        result = query.execute()
        return len(result.data) if result.data else 0

    def _filter_allowed_fields(self, data: dict, allowed: list) -> dict:
        """
        Filtra un dict dejando solo los campos permitidos.
        Útil para evitar que lleguen campos no deseados al update.
        """
        return {k: v for k, v in data.items() if k in allowed}