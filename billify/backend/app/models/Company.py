"""
Modelo de Empresa (Company)
Encapsula el acceso a datos de la tabla 'companies' (antes 'empresas').
"""

from app.models.BaseModel import BaseModel


class Company(BaseModel):
    """
    Modelo para la tabla companies.
    Columnas migradas:
      - razon_social  → legal_name
      - nombre_comercial → trade_name
      - direccion     → address
      - telefono      → phone
      - regimen_fiscal → tax_regime
      - logo_url      (igual)
      - is_active     (igual)
      - rnc           (igual)
    """

    TABLE_NAME = 'companies'

    # Campos permitidos para crear/actualizar
    ALLOWED_CREATE = [
        'rnc', 'legal_name', 'trade_name', 'address',
        'phone', 'email', 'tax_regime', 'logo_url', 'created_by'
    ]

    ALLOWED_UPDATE = [
        'legal_name', 'trade_name', 'address',
        'phone', 'email', 'logo_url', 'tax_regime'
    ]

    def get_all_active(self):
        """Retorna todas las empresas activas (para super admin)."""
        result = self._table() \
            .select('*') \
            .eq('is_active', True) \
            .order('created_at', desc=True) \
            .execute()
        return result.data or []

    def get_by_user(self, user_id):
        """
        Retorna las empresas donde el usuario es miembro.
        Consulta la tabla company_users (antes empresa_usuarios).
        """
        # Obtener membresías del usuario
        memberships = self.supabase.table('company_users') \
            .select('company_id, company_role, is_owner') \
            .eq('user_id', user_id) \
            .execute()

        if not memberships.data:
            return []

        company_ids = [m['company_id'] for m in memberships.data]

        # Obtener las empresas de esas membresías
        result = self._table() \
            .select('*') \
            .in_('id', company_ids) \
            .eq('is_active', True) \
            .order('created_at', desc=True) \
            .execute()

        companies = result.data or []

        # Adjuntar el rol del usuario en cada empresa
        for company in companies:
            membership = next(
                (m for m in memberships.data if m['company_id'] == company['id']),
                None
            )
            if membership:
                company['my_role'] = membership['company_role']  # company_role (antes rol_empresa)
                company['is_owner'] = membership['is_owner']

        return companies

    def get_by_id_with_access(self, company_id, user_id, is_super_admin=False):
        """
        Obtiene una empresa verificando acceso del usuario.
        Retorna None si el usuario no tiene acceso.
        """
        if not is_super_admin:
            access = self.supabase.table('company_users') \
                .select('company_role') \
                .eq('user_id', user_id) \
                .eq('company_id', company_id) \
                .execute()
            if not access.data:
                return None

        return self.find_by_id(company_id)

    def rnc_exists(self, rnc):
        """Verifica si ya existe una empresa con ese RNC."""
        result = self._table() \
            .select('id') \
            .eq('rnc', rnc) \
            .execute()
        return bool(result.data)

    def create_with_owner(self, user_id, data):
        """
        Crea una empresa y asigna al usuario como OWNER.
        Usa la función SQL create_company_with_owner.
        """
        result = self.supabase.rpc('create_company_with_owner', {
            'p_user_id': user_id,
            'p_rnc': data['rnc'],
            'p_legal_name': data['legal_name'],
            'p_trade_name': data.get('trade_name', data['legal_name']),
            'p_address': data.get('address', ''),
            'p_phone': data.get('phone', ''),
            'p_email': data.get('email', ''),
            'p_tax_regime': data['tax_regime']
        }).execute()

        if not result.data or not result.data[0]['success']:
            error_msg = result.data[0]['message'] if result.data else 'Error creating company'
            raise Exception(error_msg)

        company_id = result.data[0]['company_id']
        return self.find_by_id(company_id)

    def update_company(self, company_id, data):
        """Actualiza solo los campos permitidos de una empresa."""
        update_data = self._filter_allowed_fields(data, self.ALLOWED_UPDATE)
        if not update_data:
            raise ValueError('No valid fields to update')
        return self.update(company_id, update_data)

    def deactivate(self, company_id):
        """Desactiva una empresa (soft delete)."""
        return self.soft_delete(company_id)

    def is_member(self, user_id, company_id):
        """Verifica si el usuario es miembro de la empresa."""
        result = self.supabase.table('company_users') \
            .select('id') \
            .eq('user_id', user_id) \
            .eq('company_id', company_id) \
            .execute()
        return bool(result.data)

    def is_owner(self, user_id, company_id):
        """Verifica si el usuario es owner de la empresa."""
        result = self.supabase.table('company_users') \
            .select('is_owner') \
            .eq('user_id', user_id) \
            .eq('company_id', company_id) \
            .execute()
        return bool(result.data) and result.data[0]['is_owner']