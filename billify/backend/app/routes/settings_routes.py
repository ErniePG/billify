"""
Official settings routes module.
"""

from __future__ import annotations

from io import BytesIO
from typing import Any

from flask import Blueprint, jsonify, request, send_file

from app.middleware.permissions_middleware import token_required
from app.services.SettingsService import SettingsService

settings_bp = Blueprint('settings', __name__)


class SettingsController:
    """
    Controlador HTTP para el modulo de configuracion.
    """

    def __init__(self) -> None:
        self.service = SettingsService()

    def get_preferences(self, user: dict[str, Any], company_id: int | None) -> dict[str, Any]:
        return self.service.get_preferences(user, company_id)

    def update_preferences(self, user: dict[str, Any], payload: dict[str, Any] | None) -> dict[str, Any]:
        return self.service.update_preferences(user, payload)

    def export_company_backup(self, user: dict[str, Any], company_id: int) -> tuple[bytes, str]:
        return self.service.export_company_backup(user, company_id)


@settings_bp.route('/settings/preferences', methods=['GET'])
@token_required
def get_preferences():
    """
    GET /api/settings/preferences
    """
    try:
        company_id = request.args.get('company_id', type=int)
        controller = SettingsController()
        data = controller.get_preferences(request.user, company_id)
        return jsonify({'success': True, 'data': data}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error get_preferences: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@settings_bp.route('/settings/preferences', methods=['PUT'])
@token_required
def update_preferences():
    """
    PUT /api/settings/preferences
    """
    try:
        controller = SettingsController()
        data = controller.update_preferences(request.user, request.get_json(silent=True))
        return jsonify(
            {
                'success': True,
                'message': 'Settings updated successfully',
                'data': data,
            }
        ), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error update_preferences: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@settings_bp.route('/settings/company-backup', methods=['GET'])
@token_required
def download_company_backup():
    """
    GET /api/settings/company-backup?company_id=X
    """
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = SettingsController()
        file_bytes, file_name = controller.export_company_backup(request.user, company_id)
        return send_file(
            BytesIO(file_bytes),
            mimetype='application/json',
            as_attachment=True,
            download_name=file_name,
        )
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error download_company_backup: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500
