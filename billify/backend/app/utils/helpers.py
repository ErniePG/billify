"""
Funciones Auxiliares (Helpers)
Utilidades generales reutilizables en todo el proyecto.
"""

import os
import uuid
from datetime import datetime


def get_request_ip(request):
    """
    Obtiene la IP del request, manejando proxies.
    Para almacenar en invoice_audit.ip_address.
    """
    forwarded_for = request.headers.get('X-Forwarded-For')
    if forwarded_for:
        return forwarded_for.split(',')[0].strip()
    return request.remote_addr or ''


def get_user_agent(request):
    """Obtiene el user agent del request."""
    return request.headers.get('User-Agent', '')


def generate_unique_filename(original_filename: str) -> str:
    """
    Genera un nombre de archivo único para subir a Supabase Storage.
    
    Args:
        original_filename: Nombre original del archivo
    Returns:
        str: Nombre único con UUID
    """
    ext = original_filename.rsplit('.', 1)[1].lower() if '.' in original_filename else ''
    timestamp = int(datetime.now().timestamp())
    unique_id = uuid.uuid4().hex[:8]
    return f"{timestamp}_{unique_id}.{ext}" if ext else f"{timestamp}_{unique_id}"


def allowed_image_extension(filename: str) -> bool:
    """
    Verifica que la extensión de un archivo sea una imagen permitida.
    Para subidas a los buckets de Supabase Storage.
    """
    allowed = {'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'}
    if '.' not in filename:
        return False
    ext = filename.rsplit('.', 1)[1].lower()
    return ext in allowed


def paginate_query(query, page=1, per_page=20):
    """
    Aplica paginación a una query de Supabase.
    
    Args:
        query: Query de Supabase
        page: Número de página (desde 1)
        per_page: Registros por página
    Returns:
        Query con paginación aplicada
    """
    offset = (page - 1) * per_page
    return query.range(offset, offset + per_page - 1)


def sanitize_string(value: str, max_length: int = 255) -> str:
    """
    Limpia y trunca un string para almacenar en BD.
    
    Args:
        value: String a limpiar
        max_length: Longitud máxima
    Returns:
        String limpio
    """
    if not value:
        return ''
    return str(value).strip()[:max_length]


def safe_float(value, default=0.0) -> float:
    """Convierte un valor a float de forma segura."""
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def safe_int(value, default=0) -> int:
    """Convierte un valor a int de forma segura."""
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def build_success_response(data, message='', status_code=200):
    """
    Construye una respuesta de éxito estándar.
    Formato consistente para todos los endpoints de la API.
    """
    response = {'success': True, 'data': data}
    if message:
        response['message'] = message
    return response, status_code


def build_error_response(error_message, status_code=400):
    """
    Construye una respuesta de error estándar.
    Formato consistente para todos los endpoints de la API.
    """
    return {'success': False, 'error': error_message}, status_code