"""
Modelo de Cliente (Customer)
Encapsula el acceso a datos de la tabla 'customers' (antes 'clientes').
"""

from app.models.BaseModel import BaseModel


class Customer(BaseModel):
    """
    Modelo para la tabla customers.
    Columnas migradas:
      - empresa_id         → company_id
      - tipo_identificacion → id_type
      - identificacion     → id_number
      - nombre             → name
      - nombre_comercial   → trade_name
      - tipo_cliente       → customer_type
      - direccion          → address
      - telefono           → phone
      - ciudad             → city
      - provincia          → province
      - codigo_postal      → zip_code
      - pais               → country
      - aplica_itbis       → has_tax
      - limite_credito     → credit_limit
      - dias_credito       → credit_days
      - notas              → notes
      - is_active          (igual)
    """

    TABLE_NAME = 'customers'

    ALLOWED_CREATE = [
        'company_id', 'id_type', 'id_number', 'customer_type',
        'name', 'trade_name', 'email', 'phone', 'celular',
        'address', 'city', 'province', 'zip_code', 'country',
        'has_tax', 'retention_rate', 'preferred_currency',
        'credit_limit', 'credit_days', 'notes', 'created_by'
    ]

    ALLOWED_UPDATE = [
        'id_type', 'id_number', 'customer_type', 'name', 'trade_name',
        'email', 'phone', 'celular', 'address', 'city', 'province',
        'zip_code', 'country', 'has_tax', 'retention_rate',
        'preferred_currency', 'credit_limit', 'credit_days', 'notes', 'is_active'
    ]

    def get_by_company(self, company_id, search=None, customer_type=None):
        """
        Retorna clientes activos de una empresa con filtros opcionales.
        name (antes nombre), id_number (antes identificacion).
        """
        query = self._table() \
            .select('*') \
            .eq('company_id', company_id) \
            .eq('is_active', True)

        if search:
            # name e id_number (nuevos nombres)
            query = query.or_(f'name.ilike.%{search}%,id_number.ilike.%{search}%')

        if customer_type:
            # customer_type (antes tipo_cliente)
            query = query.eq('customer_type', customer_type)

        result = query.order('name').execute()
        return result.data or []

    def id_number_exists(self, company_id, id_number, exclude_id=None):
        """
        Verifica si ya existe un cliente con ese número de identificación.
        id_number (antes identificacion).
        """
        query = self._table() \
            .select('id') \
            .eq('company_id', company_id) \
            .eq('id_number', id_number)
        if exclude_id:
            query = query.neq('id', exclude_id)
        result = query.execute()
        return bool(result.data)

    def create_customer(self, data: dict, user_id: str):
        """Crea un nuevo cliente con todos sus campos."""
        customer_data = self._filter_allowed_fields(data, self.ALLOWED_CREATE)
        customer_data['created_by'] = user_id
        # Valores por defecto
        customer_data.setdefault('customer_type', 'persona')
        customer_data.setdefault('has_tax', True)
        customer_data.setdefault('retention_rate', 0.00)
        customer_data.setdefault('credit_limit', 0.00)
        customer_data.setdefault('credit_days', 0)
        customer_data.setdefault('country', 'República Dominicana')
        return self.create(customer_data)

    def update_customer(self, customer_id, data: dict):
        """Actualiza solo los campos permitidos de un cliente."""
        update_data = self._filter_allowed_fields(data, self.ALLOWED_UPDATE)
        if not update_data:
            raise ValueError('No valid fields to update')
        return self.update(customer_id, update_data)

    def deactivate(self, customer_id):
        """Desactiva un cliente (soft delete)."""
        return self.soft_delete(customer_id)

    def get_stats(self, company_id):
        """Retorna estadísticas de clientes de una empresa."""
        result = self._table() \
            .select('id, customer_type') \
            .eq('company_id', company_id) \
            .eq('is_active', True) \
            .execute()

        data = result.data or []
        total = len(data)
        # customer_type (antes tipo_cliente): 'persona' o 'empresa'
        individuals = sum(1 for c in data if c.get('customer_type') == 'persona')
        companies = total - individuals

        return {
            'total': total,
            'individuals': individuals,
            'companies': companies
        }

    def get_with_balance(self, company_id):
        """
        Retorna clientes con balance pendiente (para cuentas por cobrar).
        Requiere unirse con invoices (antes facturas).
        """
        result = self._table() \
            .select('id, name, id_number, email, phone') \
            .eq('company_id', company_id) \
            .eq('is_active', True) \
            .execute()
        return result.data or []
