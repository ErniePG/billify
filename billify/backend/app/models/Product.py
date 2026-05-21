"""
Modelo de Producto (Product)
Encapsula el acceso a datos de la tabla 'products' (antes 'productos').
"""

from app.models.BaseModel import BaseModel


class Product(BaseModel):
    """
    Modelo para la tabla products.
    Columnas migradas:
      - empresa_id        → company_id
      - codigo            → code
      - nombre            → name
      - descripcion       → description
      - categoria_id      → category_id
      - tipo              → type
      - precio            → price
      - costo             → cost
      - itbis             → has_tax
      - tasa_itbis        → tax_rate
      - unidad_medida     → unit_of_measure
      - stock_minimo      → min_stock
      - controla_stock    → track_stock
      - imagen_url        → image_url
      - imagenes_adicionales → additional_images
      - is_active         (igual)
      - stock             (igual)
    """

    TABLE_NAME = 'products'

    ALLOWED_CREATE = [
        'company_id', 'code', 'name', 'description', 'category_id',
        'type', 'price', 'cost', 'has_tax', 'tax_rate',
        'unit_of_measure', 'stock', 'min_stock', 'track_stock',
        'image_url', 'additional_images', 'created_by'
    ]

    ALLOWED_UPDATE = [
        'name', 'description', 'category_id', 'type',
        'price', 'cost', 'has_tax', 'tax_rate',
        'unit_of_measure', 'stock', 'min_stock', 'track_stock',
        'image_url', 'additional_images', 'is_active'
    ]

    def get_by_company(self, company_id, search=None, product_type=None, category_id=None):
        """
        Retorna productos activos de una empresa con filtros opcionales.
        Incluye categoría (categories.name, antes categorias.nombre).
        """
        query = self._table() \
            .select('*, categories(id, name)') \
            .eq('company_id', company_id) \
            .eq('is_active', True)

        if search:
            # code / name (antes codigo / nombre)
            query = query.or_(f'code.ilike.%{search}%,name.ilike.%{search}%')

        if product_type:
            # type (antes tipo)
            query = query.eq('type', product_type)

        if category_id:
            # category_id (antes categoria_id)
            query = query.eq('category_id', category_id)

        result = query.order('created_at', desc=True).execute()
        return result.data or []

    def code_exists(self, company_id, code):
        """
        Verifica si ya existe un producto con ese código en la empresa.
        code (antes codigo).
        """
        result = self._table() \
            .select('id') \
            .eq('company_id', company_id) \
            .eq('code', code) \
            .execute()
        return bool(result.data)

    def create_product(self, data: dict, user_id: str):
        """Crea un nuevo producto con todos sus campos."""
        product_data = self._filter_allowed_fields(data, self.ALLOWED_CREATE)
        product_data['created_by'] = user_id
        # Valores por defecto
        product_data.setdefault('type', 'producto')
        product_data.setdefault('has_tax', True)
        product_data.setdefault('tax_rate', 18.00)
        product_data.setdefault('unit_of_measure', 'unidad')
        product_data.setdefault('stock', 0)
        product_data.setdefault('min_stock', 0)
        product_data.setdefault('track_stock', False)
        return self.create(product_data)

    def update_product(self, product_id, data: dict):
        """Actualiza solo los campos permitidos de un producto."""
        update_data = self._filter_allowed_fields(data, self.ALLOWED_UPDATE)
        if not update_data:
            raise ValueError('No valid fields to update')
        return self.update(product_id, update_data)

    def deactivate(self, product_id):
        """Desactiva un producto (soft delete)."""
        return self.soft_delete(product_id)

    def update_stock(self, product_id, quantity_delta):
        """
        Actualiza el stock sumando o restando una cantidad.
        quantity_delta positivo = agregar stock
        quantity_delta negativo = descontar stock
        """
        product = self.find_by_id(product_id)
        if not product:
            raise ValueError(f'Product {product_id} not found')

        new_stock = product['stock'] + quantity_delta
        if new_stock < 0:
            raise ValueError(
                f'Insufficient stock for "{product["name"]}". '
                f'Current: {product["stock"]}, Requested delta: {quantity_delta}'
            )

        return self.update(product_id, {'stock': new_stock})

    def get_low_stock(self, company_id):
        """
        Retorna productos con stock por debajo del mínimo.
        Compara stock con min_stock (antes stock_minimo).
        track_stock (antes controla_stock) debe ser True.
        """
        result = self._table() \
            .select('id, code, name, stock, min_stock') \
            .eq('company_id', company_id) \
            .eq('is_active', True) \
            .eq('track_stock', True) \
            .execute()

        return [
            p for p in (result.data or [])
            if p.get('stock', 0) <= p.get('min_stock', 0)
        ]

    def get_stats(self, company_id):
        """Retorna estadísticas del catálogo de una empresa."""
        result = self._table() \
            .select('id, price, stock, type, track_stock') \
            .eq('company_id', company_id) \
            .eq('is_active', True) \
            .execute()

        data = result.data or []
        total = len(data)
        services = sum(1 for p in data if p['type'] == 'servicio')
        physical = total - services

        # Valor inventario: price × stock para productos con track_stock
        inventory_value = sum(
            float(p.get('price', 0)) * int(p.get('stock', 0))
            for p in data
            if p.get('type') == 'producto' and p.get('track_stock')
        )

        # Stock bajo: stock <= min_stock
        low_stock = sum(
            1 for p in data
            if p.get('type') == 'producto'
            and p.get('track_stock')
            and float(p.get('min_stock') or 0) > 0
            and float(p.get('stock') or 0) <= float(p.get('min_stock') or 0)
        )

        return {
            'total_products': total,
            'physical_products': physical,
            'services': services,
            'inventory_value': float(inventory_value),
            'low_stock': low_stock
        }

    def get_all_categories(self):
        """Retorna todas las categorías activas (tabla categories)."""
        result = self.supabase.table('categories') \
            .select('*') \
            .eq('is_active', True) \
            .order('name') \
            .execute()
        return result.data or []
