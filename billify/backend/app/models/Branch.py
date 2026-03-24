"""
Modelo de Sucursal (Branch)
Encapsula el acceso a datos de la tabla 'branches' (antes 'sucursales').
"""

from app.models.BaseModel import BaseModel


class Branch(BaseModel):
    """
    Modelo para la tabla branches.
    Columnas migradas:
      - empresa_id    → company_id
      - nombre        → name
      - codigo        → code
      - direccion     → address
      - telefono      → phone
      - serie_ncf     → ncf_series
      - almacen       → warehouse
      - is_principal  → is_main
      - is_active     (igual)
    """

    TABLE_NAME = 'branches'

    ALLOWED_UPDATE = [
        'name', 'code', 'address', 'phone', 'email',
        'ncf_series', 'warehouse', 'is_main', 'is_active'
    ]

    def get_by_company(self, company_id):
        """
        Retorna todas las sucursales de una empresa.
        Incluye el nombre de la empresa (relación con companies).
        """
        result = self._table() \
            .select('*, companies(legal_name)') \
            .eq('company_id', company_id) \
            .order('is_main', desc=True) \
            .order('name') \
            .execute()

        # Aplanar la relación companies
        branches = []
        for b in (result.data or []):
            branch = dict(b)
            if branch.get('companies'):
                branch['company_name'] = branch['companies']['legal_name']
                del branch['companies']
            branches.append(branch)

        return branches

    def get_active_by_company(self, company_id):
        """Retorna solo las sucursales activas de una empresa."""
        result = self._table() \
            .select('*') \
            .eq('company_id', company_id) \
            .eq('is_active', True) \
            .order('is_main', desc=True) \
            .execute()
        return result.data or []

    def get_main_branch(self, company_id):
        """
        Retorna la sucursal principal de una empresa.
        is_main (antes is_principal).
        """
        result = self._table() \
            .select('*') \
            .eq('company_id', company_id) \
            .eq('is_main', True) \
            .single() \
            .execute()
        return result.data

    def code_exists(self, company_id, code, exclude_id=None):
        """Verifica si ya existe un código en la empresa."""
        query = self._table() \
            .select('id') \
            .eq('company_id', company_id) \
            .eq('code', code)
        if exclude_id:
            query = query.neq('id', exclude_id)
        result = query.execute()
        return bool(result.data)

    def ncf_series_exists(self, company_id, ncf_series, exclude_id=None):
        """Verifica si ya existe una serie NCF en la empresa."""
        query = self._table() \
            .select('id') \
            .eq('company_id', company_id) \
            .eq('ncf_series', ncf_series)
        if exclude_id:
            query = query.neq('id', exclude_id)
        result = query.execute()
        return bool(result.data)

    def create_branch(self, data: dict):
        """Crea una nueva sucursal con los campos correctos."""
        branch_data = {
            'company_id': data['company_id'],
            'name': data['name'],
            'code': data.get('code'),
            'address': data.get('address'),
            'phone': data.get('phone'),
            'email': data.get('email'),
            'ncf_series': data.get('ncf_series'),
            'warehouse': data.get('warehouse'),
            'is_main': data.get('is_main', False),
            'is_active': data.get('is_active', True)
        }
        return self.create(branch_data)

    def update_branch(self, branch_id, data: dict):
        """Actualiza solo los campos permitidos de una sucursal."""
        update_data = self._filter_allowed_fields(data, self.ALLOWED_UPDATE)
        if not update_data:
            raise ValueError('No valid fields to update')
        return self.update(branch_id, update_data)

    def deactivate(self, branch_id):
        """Desactiva una sucursal (soft delete)."""
        return self.soft_delete(branch_id)

    def get_stats(self, company_id):
        """Retorna estadísticas de sucursales de una empresa."""
        branches = self.get_by_company(company_id)
        return {
            'total': len(branches),
            'active': sum(1 for b in branches if b.get('is_active')),
            'main': sum(1 for b in branches if b.get('is_main'))
        }