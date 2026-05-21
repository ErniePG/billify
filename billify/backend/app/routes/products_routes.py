"""
Rutas para gestión de Productos/Servicios (Products)
Refactorizado a inglés — arquitectura POO
"""

from flask import Blueprint, request, jsonify
import os
import re
import unicodedata
import uuid
from postgrest.exceptions import APIError
from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import token_required
from app.utils.company_permissions import CompanyPermissionService
from app.utils.safe_logging import log_exception
from app.utils.validators import MAX_MONEY_VALUE, validate_money, validate_price, validate_tax_rate

products_bp = Blueprint('products', __name__)
ALLOWED_ITBIS_RATES = {16.0, 18.0}
DEFAULT_UNITS = [
    {'id': -1, 'company_id': None, 'code': 'unidad', 'name': 'Unidad', 'description': 'Unidad individual', 'is_active': True},
    {'id': -2, 'company_id': None, 'code': 'caja', 'name': 'Caja', 'description': 'Caja o empaque', 'is_active': True},
    {'id': -3, 'company_id': None, 'code': 'kg', 'name': 'Kilogramo', 'description': 'Peso en kilogramos', 'is_active': True},
    {'id': -4, 'company_id': None, 'code': 'lb', 'name': 'Libra', 'description': 'Peso en libras', 'is_active': True},
    {'id': -5, 'company_id': None, 'code': 'metro', 'name': 'Metro', 'description': 'Longitud en metros', 'is_active': True},
    {'id': -6, 'company_id': None, 'code': 'litro', 'name': 'Litro', 'description': 'Volumen en litros', 'is_active': True},
    {'id': -7, 'company_id': None, 'code': 'hora', 'name': 'Hora', 'description': 'Tiempo facturado por hora', 'is_active': True},
    {'id': -8, 'company_id': None, 'code': 'servicio', 'name': 'Servicio', 'description': 'Servicio prestado', 'is_active': True},
]


def _is_missing_product_units_table(error):
    message = str(error).lower()
    return 'product_units' in message and ('does not exist' in message or 'schema cache' in message or 'relation' in message)


def _slugify_unit_code(value):
    normalized = unicodedata.normalize('NFKD', str(value or '').strip())
    ascii_value = normalized.encode('ascii', 'ignore').decode('ascii')
    slug = re.sub(r'[^a-z0-9]+', '_', ascii_value.lower()).strip('_')
    return (slug or 'unidad')[:50]


def _validate_allowed_tax_rate(value):
    try:
        numeric_value = float(value)
    except (TypeError, ValueError):
        return False

    return numeric_value in ALLOWED_ITBIS_RATES


# ============================================================
# MODELO: ProductModel
# Maneja el acceso a datos de la tabla 'products'
# ============================================================

class ProductModel:
    """Modelo para operaciones CRUD sobre la tabla products."""

    def __init__(self):
        self.supabase = self._get_client()

    def _get_client(self):
        return get_supabase_client()

    def get_by_company(self, company_id, search=None, product_type=None, category_id=None, branch_id=None):
        """Retorna productos de una empresa con filtros opcionales."""
        query = self.supabase.table('products') \
            .select('*, categories(id, name), branches:branch_id(id, name, code, is_main)') \
            .eq('company_id', company_id) \
            .eq('is_active', True)

        if search:
            query = query.or_(f'code.ilike.%{search}%,name.ilike.%{search}%')

        if product_type:
            query = query.eq('type', product_type)

        if category_id:
            query = query.eq('category_id', category_id)

        if branch_id:
            query = query.eq('branch_id', branch_id)

        result = query.order('created_at', desc=True).execute()
        return result.data or []

    def get_by_id(self, product_id):
        """Retorna un producto por su ID."""
        result = self.supabase.table('products') \
            .select('*, categories(id, name), branches:branch_id(id, name, code, is_main)') \
            .eq('id', product_id) \
            .single() \
            .execute()
        return result.data

    def code_exists(self, company_id, branch_id, code, exclude_product_id=None):
        """Verifica si ya existe un producto con ese código en la empresa."""
        result = self.supabase.table('products') \
            .select('id') \
            .eq('company_id', company_id) \
            .eq('branch_id', branch_id) \
            .eq('code', code) \
            .execute()
        if not result.data:
            return False

        if exclude_product_id is None:
            return True

        return any(int(product['id']) != int(exclude_product_id) for product in result.data)

    def create(self, data):
        """Crea un nuevo producto."""
        result = self.supabase.table('products') \
            .insert(data) \
            .execute()
        return result.data[0] if result.data else None

    def update(self, product_id, data):
        """Actualiza un producto existente."""
        allowed = [
            'branch_id', 'code', 'name', 'description', 'category_id', 'type',
            'price', 'cost', 'has_tax', 'tax_rate',
            'unit_of_measure', 'stock', 'min_stock', 'track_stock',
            'image_url', 'additional_images', 'is_active'
        ]
        update_data = {k: v for k, v in data.items() if k in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        result = self.supabase.table('products') \
            .update(update_data) \
            .eq('id', product_id) \
            .execute()
        return result.data[0] if result.data else None

    def deactivate(self, product_id):
        """Desactiva un producto (soft delete)."""
        result = self.supabase.table('products') \
            .update({'is_active': False}) \
            .eq('id', product_id) \
            .execute()
        return bool(result.data)

    def get_stats(self, company_id, branch_id=None):
        """Retorna estadísticas de productos de una empresa."""
        result = self.supabase.table('products') \
            .select('id, branch_id, price, cost, stock, min_stock, track_stock, type') \
            .eq('company_id', company_id) \
            .eq('is_active', True) \
            .execute()

        data = result.data or []
        if branch_id:
            data = [product for product in data if int(product.get('branch_id') or 0) == int(branch_id)]
        total = len(data)
        services = sum(1 for p in data if p['type'] == 'servicio')
        physical = total - services

        # Valor total del inventario (precio * stock de productos físicos)
        inventory_value = sum(
            p.get('price', 0) * p.get('stock', 0)
            for p in data if p.get('type') == 'producto'
        )

        # Productos con stock bajo (menos de 10 unidades)
        low_stock = sum(
            1 for p in data
            if (
                p.get('type') == 'producto'
                and p.get('track_stock')
                and float(p.get('min_stock') or 0) > 0
                and float(p.get('stock') or 0) <= float(p.get('min_stock') or 0)
            )
        )

        return {
            'total_products': total,
            'physical_products': physical,
            'services': services,
            'inventory_value': float(inventory_value),
            'low_stock': low_stock
        }

    def get_all_categories(self):
        """Retorna todas las categorías globales activas."""
        result = self.supabase.table('categories') \
            .select('*') \
            .is_('company_id', 'null') \
            .eq('is_active', True) \
            .order('name') \
            .execute()
        return result.data or []

    def get_categories_for_company(self, company_id):
        """Retorna categorías globales y categorías propias de la empresa."""
        result = self.supabase.table('categories') \
            .select('*') \
            .eq('is_active', True) \
            .or_(f'company_id.is.null,company_id.eq.{company_id}') \
            .order('name') \
            .execute()
        return result.data or []

    def get_category_by_id(self, category_id):
        """Retorna una categoría por ID."""
        result = self.supabase.table('categories') \
            .select('*') \
            .eq('id', category_id) \
            .single() \
            .execute()
        return result.data

    def create_category(self, data):
        """Crea una categoría de empresa."""
        result = self.supabase.table('categories') \
            .insert(data) \
            .execute()
        return result.data[0] if result.data else None

    def update_category(self, category_id, data):
        """Actualiza una categoría de empresa."""
        allowed = ['name', 'description', 'is_active']
        update_data = {key: value for key, value in data.items() if key in allowed}
        if not update_data:
            raise ValueError('No valid fields to update')

        result = self.supabase.table('categories') \
            .update(update_data) \
            .eq('id', category_id) \
            .execute()
        return result.data[0] if result.data else None

    def category_name_exists(self, company_id, name, exclude_category_id=None):
        """Valida duplicados contra categorías globales y propias de la empresa."""
        normalized_name = str(name or '').strip().lower()
        if not normalized_name:
            return False

        categories = self.get_categories_for_company(company_id)
        for category in categories:
            if exclude_category_id is not None and int(category['id']) == int(exclude_category_id):
                continue
            if str(category.get('name') or '').strip().lower() == normalized_name:
                return True

        return False

    def get_units_for_company(self, company_id):
        """Retorna unidades globales y unidades propias de la empresa."""
        try:
            result = self.supabase.table('product_units') \
                .select('*') \
                .eq('is_active', True) \
                .or_(f'company_id.is.null,company_id.eq.{company_id}') \
                .order('name') \
                .execute()
            return result.data or []
        except APIError as error:
            if _is_missing_product_units_table(error):
                return DEFAULT_UNITS
            raise

    def get_unit_by_id(self, unit_id):
        """Retorna una unidad por ID."""
        result = self.supabase.table('product_units') \
            .select('*') \
            .eq('id', unit_id) \
            .single() \
            .execute()
        return result.data

    def create_unit(self, data):
        """Crea una unidad de medida de empresa."""
        result = self.supabase.table('product_units') \
            .insert(data) \
            .execute()
        return result.data[0] if result.data else None

    def update_unit(self, unit_id, data):
        """Actualiza una unidad de medida de empresa."""
        allowed = ['name', 'description', 'is_active']
        update_data = {key: value for key, value in data.items() if key in allowed}
        if not update_data:
            raise ValueError('No valid fields to update')

        result = self.supabase.table('product_units') \
            .update(update_data) \
            .eq('id', unit_id) \
            .execute()
        return result.data[0] if result.data else None

    def unit_name_exists(self, company_id, name, exclude_unit_id=None):
        """Valida duplicados contra unidades globales y propias de la empresa."""
        normalized_name = str(name or '').strip().lower()
        if not normalized_name:
            return False

        units = self.get_units_for_company(company_id)
        for unit in units:
            if exclude_unit_id is not None and int(unit['id']) == int(exclude_unit_id):
                continue
            if str(unit.get('name') or '').strip().lower() == normalized_name:
                return True

        return False

    def unit_code_exists(self, company_id, code):
        """Valida duplicados de código contra unidades globales y propias."""
        normalized_code = str(code or '').strip().lower()
        if not normalized_code:
            return False

        units = self.get_units_for_company(company_id)
        return any(str(unit.get('code') or '').strip().lower() == normalized_code for unit in units)


# ============================================================
# SERVICIO: ProductImageService
# Maneja la subida de imágenes a Supabase Storage
# ============================================================

class ProductImageService:
    """Servicio para gestión de imágenes de productos."""

    ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
    BUCKET_NAME = 'productos'  # Nombre del bucket en Supabase Storage

    def __init__(self):
        self.supabase = self._get_client()

    def _get_client(self):
        return get_supabase_client()

    def validate_file(self, filename):
        """Valida que la extensión del archivo sea permitida."""
        if '.' not in filename:
            return False, 'File has no extension'
        ext = filename.rsplit('.', 1)[1].lower()
        if ext not in self.ALLOWED_EXTENSIONS:
            return False, f'Extension not allowed. Use: {", ".join(self.ALLOWED_EXTENSIONS)}'
        return True, ext

    def upload(self, file):
        """
        Sube una imagen al bucket de productos.
        Retorna la URL pública del archivo.
        """
        is_valid, result = self.validate_file(file.filename)
        if not is_valid:
            raise ValueError(result)

        ext = result
        filename = f"{uuid.uuid4()}.{ext}"
        file_bytes = file.read()

        self.supabase.storage.from_(self.BUCKET_NAME).upload(
            filename,
            file_bytes,
            {'content-type': file.content_type}
        )

        public_url = self.supabase.storage \
            .from_(self.BUCKET_NAME) \
            .get_public_url(filename)

        return public_url, filename


# ============================================================
# CONTROLADOR: ProductController
# Lógica de negocio para el módulo de productos
# ============================================================

class ProductController:
    """Controlador que orquesta las operaciones del módulo de productos."""

    def __init__(self):
        self.model = ProductModel()
        self.image_service = ProductImageService()
        self.supabase = self._get_client()
        self.permissions = CompanyPermissionService(self.supabase)

    def _get_client(self):
        return get_supabase_client()

    def _ensure_read_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'view_products',
            'You do not have access to products in this company',
        )

    def _ensure_write_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_products',
            'You do not have permission to manage products in this company',
        )

    def _ensure_branch_belongs_to_company(self, company_id, branch_id):
        result = self.supabase.table('branches') \
            .select('id, name, code, is_main') \
            .eq('id', branch_id) \
            .eq('company_id', company_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Branch not found or does not belong to this company')

        return result.data

    def list_products(self, user, company_id, search=None, product_type=None, category_id=None, branch_id=None):
        """Lista productos de una empresa con verificación de acceso."""
        self._ensure_read_access(user, company_id)
        if branch_id:
            self._ensure_branch_belongs_to_company(company_id, branch_id)
        return self.model.get_by_company(company_id, search, product_type, category_id, branch_id)

    def get_product(self, user, product_id):
        """Obtiene un producto verificando acceso."""
        product = self.model.get_by_id(product_id)
        if not product:
            raise ValueError('Product not found')

        self._ensure_read_access(user, product['company_id'])

        return product

    def create_product(self, user, data):
        """Crea un producto con validaciones."""
        required = ['company_id', 'branch_id', 'code', 'name', 'price']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        company_id = data['company_id']
        branch_id = int(data['branch_id'])

        self._ensure_write_access(user, company_id)
        self._ensure_branch_belongs_to_company(company_id, branch_id)

        if not validate_price(data['price']):
            raise ValueError(f'Price must be between 0 and {MAX_MONEY_VALUE}')

        if not validate_money(data.get('cost', 0)):
            raise ValueError(f'Cost must be between 0 and {MAX_MONEY_VALUE}')

        if float(data.get('cost') or 0) > float(data.get('price') or 0):
            raise ValueError('Cost cannot be greater than price')

        if float(data.get('stock') or 0) < 0 or float(data.get('min_stock') or 0) < 0:
            raise ValueError('Stock values cannot be negative')

        tax_rate = data.get('tax_rate', 18.00)
        if data.get('has_tax', True) and (not validate_tax_rate(tax_rate) or not _validate_allowed_tax_rate(tax_rate)):
            raise ValueError('Tax rate must be 16 or 18')

        # Verificar código único en la empresa
        if self.model.code_exists(company_id, branch_id, data['code']):
            raise ValueError('A product with this code already exists')

        product_data = {
            'company_id': company_id,
            'branch_id': branch_id,
            'code': data['code'],
            'name': data['name'],
            'description': data.get('description', ''),
            'category_id': data.get('category_id'),
            'type': data.get('type', 'producto'),
            'price': data['price'],
            'cost': data.get('cost', 0),
            'has_tax': data.get('has_tax', True),
            'tax_rate': tax_rate if data.get('has_tax', True) else 18.00,
            'unit_of_measure': data.get('unit_of_measure', 'unidad'),
            'stock': data.get('stock', 0),
            'min_stock': data.get('min_stock', 0),
            'track_stock': data.get('track_stock', False),
            'image_url': data.get('image_url'),
            'created_by': user['id']
        }

        return self.model.create(product_data)

    def update_product(self, user, product_id, data):
        """Actualiza un producto con validaciones."""
        product = self.model.get_by_id(product_id)
        if not product:
            raise ValueError('Product not found')

        self._ensure_write_access(user, product['company_id'])
        target_branch_id = int(data.get('branch_id', product.get('branch_id')))
        next_code = str(data.get('code') or product.get('code') or '').strip()
        self._ensure_branch_belongs_to_company(product['company_id'], target_branch_id)
        if self.model.code_exists(
            product['company_id'],
            target_branch_id,
            next_code,
            exclude_product_id=product_id,
        ):
            raise ValueError('A product with this code already exists in the selected branch')

        if 'price' in data and not validate_price(data.get('price')):
            raise ValueError(f'Price must be between 0 and {MAX_MONEY_VALUE}')

        if 'cost' in data and not validate_money(data.get('cost', 0)):
            raise ValueError(f'Cost must be between 0 and {MAX_MONEY_VALUE}')

        next_price = data.get('price', product.get('price', 0))
        next_cost = data.get('cost', product.get('cost', 0))
        if float(next_cost or 0) > float(next_price or 0):
            raise ValueError('Cost cannot be greater than price')

        next_stock = data.get('stock', product.get('stock', 0))
        next_min_stock = data.get('min_stock', product.get('min_stock', 0))
        if float(next_stock or 0) < 0 or float(next_min_stock or 0) < 0:
            raise ValueError('Stock values cannot be negative')

        next_has_tax = data.get('has_tax', product.get('has_tax', True))
        next_tax_rate = data.get('tax_rate', product.get('tax_rate', 18.00))
        if next_has_tax and (not validate_tax_rate(next_tax_rate) or not _validate_allowed_tax_rate(next_tax_rate)):
            raise ValueError('Tax rate must be 16 or 18')

        return self.model.update(product_id, data)

    def delete_product(self, user, product_id):
        """Desactiva un producto."""
        product = self.model.get_by_id(product_id)
        if not product:
            raise ValueError('Product not found')

        self._ensure_write_access(user, product['company_id'])

        self.model.deactivate(product_id)

    def upload_image(self, file):
        """Sube una imagen de producto y retorna la URL."""
        return self.image_service.upload(file)

    def get_stats(self, user, company_id, branch_id=None):
        """Obtiene estadisticas con acceso de lectura."""
        self._ensure_read_access(user, company_id)
        if branch_id:
            self._ensure_branch_belongs_to_company(company_id, branch_id)
        return self.model.get_stats(company_id, branch_id)

    def list_categories(self, user, company_id=None):
        """Lista categorías globales o categorías disponibles para una empresa."""
        if company_id:
            self._ensure_read_access(user, company_id)
            return self.model.get_categories_for_company(company_id)

        return self.model.get_all_categories()

    def create_category(self, user, data):
        """Crea una categoría propia de la empresa."""
        company_id = data.get('company_id')
        name = str(data.get('name') or '').strip()
        description = str(data.get('description') or '').strip()

        if not company_id:
            raise ValueError('company_id is required')
        if not name:
            raise ValueError('Category name is required')

        self._ensure_write_access(user, company_id)
        if self.model.category_name_exists(company_id, name):
            raise ValueError('A category with this name already exists')

        return self.model.create_category({
            'company_id': company_id,
            'name': name,
            'description': description,
            'is_active': True,
        })

    def update_category(self, user, category_id, data):
        """Actualiza una categoría propia de la empresa."""
        category = self.model.get_category_by_id(category_id)
        if not category or not category.get('is_active', True):
            raise ValueError('Category not found')
        if not category.get('company_id'):
            raise ValueError('Default categories cannot be edited')

        company_id = category['company_id']
        self._ensure_write_access(user, company_id)

        name = str(data.get('name', category.get('name') or '') or '').strip()
        description = str(data.get('description', category.get('description') or '') or '').strip()
        if not name:
            raise ValueError('Category name is required')
        if self.model.category_name_exists(company_id, name, exclude_category_id=category_id):
            raise ValueError('A category with this name already exists')

        return self.model.update_category(category_id, {
            'name': name,
            'description': description,
        })

    def delete_category(self, user, category_id):
        """Desactiva una categoría propia de la empresa."""
        category = self.model.get_category_by_id(category_id)
        if not category or not category.get('is_active', True):
            raise ValueError('Category not found')
        if not category.get('company_id'):
            raise ValueError('Default categories cannot be deleted')

        self._ensure_write_access(user, category['company_id'])
        return self.model.update_category(category_id, {'is_active': False})

    def list_units(self, user, company_id):
        """Lista unidades globales y unidades disponibles para una empresa."""
        self._ensure_read_access(user, company_id)
        return self.model.get_units_for_company(company_id)

    def create_unit(self, user, data):
        """Crea una unidad de medida propia de la empresa."""
        company_id = data.get('company_id')
        name = str(data.get('name') or '').strip()
        description = str(data.get('description') or '').strip()
        code = _slugify_unit_code(name)

        if not company_id:
            raise ValueError('company_id is required')
        if not name:
            raise ValueError('Unit name is required')

        self._ensure_write_access(user, company_id)
        if self.model.unit_name_exists(company_id, name) or self.model.unit_code_exists(company_id, code):
            raise ValueError('A unit with this name already exists')

        return self.model.create_unit({
            'company_id': company_id,
            'code': code,
            'name': name,
            'description': description,
            'is_active': True,
        })

    def update_unit(self, user, unit_id, data):
        """Actualiza una unidad de medida propia de la empresa."""
        unit = self.model.get_unit_by_id(unit_id)
        if not unit or not unit.get('is_active', True):
            raise ValueError('Unit not found')
        if not unit.get('company_id'):
            raise ValueError('Default units cannot be edited')

        company_id = unit['company_id']
        self._ensure_write_access(user, company_id)

        name = str(data.get('name', unit.get('name') or '') or '').strip()
        description = str(data.get('description', unit.get('description') or '') or '').strip()
        if not name:
            raise ValueError('Unit name is required')
        if self.model.unit_name_exists(company_id, name, exclude_unit_id=unit_id):
            raise ValueError('A unit with this name already exists')

        return self.model.update_unit(unit_id, {
            'name': name,
            'description': description,
        })

    def delete_unit(self, user, unit_id):
        """Desactiva una unidad de medida propia de la empresa."""
        unit = self.model.get_unit_by_id(unit_id)
        if not unit or not unit.get('is_active', True):
            raise ValueError('Unit not found')
        if not unit.get('company_id'):
            raise ValueError('Default units cannot be deleted')

        self._ensure_write_access(user, unit['company_id'])
        return self.model.update_unit(unit_id, {'is_active': False})


# ============================================================
# RUTAS HTTP
# ============================================================

@products_bp.route('/products', methods=['GET'])
@token_required
def list_products():
    """GET /api/products?company_id=X — Lista productos de una empresa."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = ProductController()
        products = controller.list_products(
            request.user,
            company_id,
            search=request.args.get('search'),
            product_type=request.args.get('type'),
            category_id=request.args.get('category_id', type=int),
            branch_id=request.args.get('branch_id', type=int)
        )
        return jsonify({'success': True, 'data': products}), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        log_exception('Error list_products', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/products/<int:product_id>', methods=['GET'])
@token_required
def get_product(product_id):
    """GET /api/products/:id — Obtiene un producto específico."""
    try:
        controller = ProductController()
        product = controller.get_product(request.user, product_id)
        return jsonify({'success': True, 'data': product}), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        log_exception('Error get_product', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/products', methods=['POST'])
@token_required
def create_product():
    """POST /api/products — Crea un nuevo producto."""
    try:
        controller = ProductController()
        data = request.get_json()
        product = controller.create_product(request.user, data)
        return jsonify({
            'success': True,
            'message': 'Product created successfully',
            'data': product
        }), 201
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        status = 409 if 'already exists' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        log_exception('Error create_product', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/products/<int:product_id>', methods=['PUT'])
@token_required
def update_product(product_id):
    """PUT /api/products/:id — Actualiza un producto."""
    try:
        controller = ProductController()
        data = request.get_json()
        product = controller.update_product(request.user, product_id, data)
        return jsonify({
            'success': True,
            'message': 'Product updated successfully',
            'data': product
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        log_exception('Error update_product', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/products/<int:product_id>', methods=['DELETE'])
@token_required
def delete_product(product_id):
    """DELETE /api/products/:id — Desactiva un producto."""
    try:
        controller = ProductController()
        controller.delete_product(request.user, product_id)
        return jsonify({
            'success': True,
            'message': 'Product deactivated successfully'
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        log_exception('Error delete_product', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/products/upload-image', methods=['POST'])
@token_required
def upload_image():
    """POST /api/products/upload-image — Sube imagen de producto."""
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file provided'}), 400

        file = request.files['file']
        if file.filename == '':
            return jsonify({'success': False, 'error': 'No file selected'}), 400

        controller = ProductController()
        public_url, filename = controller.upload_image(file)

        return jsonify({
            'success': True,
            'message': 'Image uploaded successfully',
            'data': {'filename': filename, 'url': public_url}
        }), 200
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        log_exception('Error upload_image', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/categories', methods=['GET'])
@token_required
def list_categories():
    """GET /api/categories?company_id=X — Lista categorías activas."""
    try:
        controller = ProductController()
        categories = controller.list_categories(
            request.user,
            company_id=request.args.get('company_id', type=int),
        )
        return jsonify({'success': True, 'data': categories}), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        log_exception('Error list_categories', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/categories', methods=['POST'])
@token_required
def create_category():
    """POST /api/categories — Crea una categoría de empresa."""
    try:
        controller = ProductController()
        category = controller.create_category(request.user, request.get_json() or {})
        return jsonify({
            'success': True,
            'message': 'Category created successfully',
            'data': category,
        }), 201
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        status = 409 if 'already exists' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        log_exception('Error create_category', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/categories/<int:category_id>', methods=['PUT'])
@token_required
def update_category(category_id):
    """PUT /api/categories/:id — Actualiza una categoría de empresa."""
    try:
        controller = ProductController()
        category = controller.update_category(request.user, category_id, request.get_json() or {})
        return jsonify({
            'success': True,
            'message': 'Category updated successfully',
            'data': category,
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        status = 409 if 'already exists' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        log_exception('Error update_category', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/categories/<int:category_id>', methods=['DELETE'])
@token_required
def delete_category(category_id):
    """DELETE /api/categories/:id — Desactiva una categoría de empresa."""
    try:
        controller = ProductController()
        controller.delete_category(request.user, category_id)
        return jsonify({
            'success': True,
            'message': 'Category deactivated successfully',
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        log_exception('Error delete_category', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/product-units', methods=['GET'])
@token_required
def list_units():
    """GET /api/product-units?company_id=X — Lista unidades de medida activas."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = ProductController()
        units = controller.list_units(request.user, company_id)
        return jsonify({'success': True, 'data': units}), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        log_exception('Error list_units', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/product-units', methods=['POST'])
@token_required
def create_unit():
    """POST /api/product-units — Crea una unidad de medida de empresa."""
    try:
        controller = ProductController()
        unit = controller.create_unit(request.user, request.get_json() or {})
        return jsonify({
            'success': True,
            'message': 'Unit created successfully',
            'data': unit,
        }), 201
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        status = 409 if 'already exists' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        log_exception('Error create_unit', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/product-units/<int:unit_id>', methods=['PUT'])
@token_required
def update_unit(unit_id):
    """PUT /api/product-units/:id — Actualiza una unidad de medida de empresa."""
    try:
        controller = ProductController()
        unit = controller.update_unit(request.user, unit_id, request.get_json() or {})
        return jsonify({
            'success': True,
            'message': 'Unit updated successfully',
            'data': unit,
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        status = 409 if 'already exists' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        log_exception('Error update_unit', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/product-units/<int:unit_id>', methods=['DELETE'])
@token_required
def delete_unit(unit_id):
    """DELETE /api/product-units/:id — Desactiva una unidad de medida de empresa."""
    try:
        controller = ProductController()
        controller.delete_unit(request.user, unit_id)
        return jsonify({
            'success': True,
            'message': 'Unit deactivated successfully',
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        log_exception('Error delete_unit', e)
        return jsonify({'success': False, 'error': str(e)}), 500


@products_bp.route('/products/stats', methods=['GET'])
@token_required
def stats_products():
    """GET /api/products/stats?company_id=X — Estadísticas de productos."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = ProductController()
        stats = controller.get_stats(
            request.user,
            company_id,
            branch_id=request.args.get('branch_id', type=int)
        )
        return jsonify({'success': True, 'data': stats}), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        log_exception('Error stats_products', e)
        return jsonify({'success': False, 'error': str(e)}), 500

