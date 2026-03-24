"""
Official reports routes module.
"""

from __future__ import annotations

from io import BytesIO
from typing import Any

from flask import Blueprint, jsonify, request, send_file

from app.middleware.permissions_middleware import token_required
from app.services.ReportService import ReportService

reports_bp = Blueprint('reports', __name__)


class ReportController:
    """
    Controlador HTTP del modulo de reportes.
    """

    def __init__(self) -> None:
        self.service = ReportService()

    def get_catalog(self) -> list[dict[str, Any]]:
        return self.service.get_catalog()

    def list_reports(self, user: dict[str, Any], company_id: int, limit: int) -> list[dict[str, Any]]:
        return self.service.list_reports(user, company_id, limit)

    def get_report(self, user: dict[str, Any], report_id: int) -> dict[str, Any]:
        return self.service.get_report(user, report_id)

    def generate_report(self, user: dict[str, Any], payload: dict[str, Any] | None) -> dict[str, Any]:
        return self.service.generate_report(user, payload)

    def get_stats(self, user: dict[str, Any], query_args: dict[str, Any]) -> dict[str, Any]:
        return self.service.get_stats(user, query_args)

    def download_report(
        self,
        user: dict[str, Any],
        report_id: int,
        format_override: str | None,
    ) -> tuple[bytes, str, str]:
        return self.service.download_report(user, report_id, format_override)


@reports_bp.route('/reports/catalog', methods=['GET'])
@token_required
def get_catalog():
    """
    GET /api/reports/catalog
    """
    try:
        controller = ReportController()
        return jsonify({'success': True, 'data': controller.get_catalog()}), 200
    except Exception as error:
        print(f'Error get_catalog: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500


@reports_bp.route('/reports', methods=['GET'])
@token_required
def list_reports():
    """
    GET /api/reports?company_id=X
    """
    try:
        company_id = request.args.get('company_id', type=int)
        limit = request.args.get('limit', type=int) or 12
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = ReportController()
        reports = controller.list_reports(request.user, company_id, limit)
        return jsonify({'success': True, 'data': reports}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error list_reports: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@reports_bp.route('/reports/<int:report_id>', methods=['GET'])
@token_required
def get_report(report_id: int):
    """
    GET /api/reports/:id
    """
    try:
        controller = ReportController()
        report = controller.get_report(request.user, report_id)
        return jsonify({'success': True, 'data': report}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        print(f'Error get_report: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@reports_bp.route('/reports/generate', methods=['POST'])
@token_required
def generate_report():
    """
    POST /api/reports/generate
    """
    try:
        controller = ReportController()
        data = controller.generate_report(request.user, request.get_json(silent=True))
        return jsonify(
            {
                'success': True,
                'message': 'Report generated successfully',
                'data': data,
            }
        ), 201
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error generate_report: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@reports_bp.route('/reports/stats', methods=['GET'])
@token_required
def get_report_stats():
    """
    GET /api/reports/stats?company_id=X
    """
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = ReportController()
        stats = controller.get_stats(
            request.user,
            {
                'company_id': company_id,
                'date_from': request.args.get('date_from'),
                'date_to': request.args.get('date_to'),
                'customer_id': request.args.get('customer_id', type=int),
                'branch_id': request.args.get('branch_id', type=int),
            },
        )
        return jsonify({'success': True, 'data': stats}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error get_report_stats: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@reports_bp.route('/reports/<int:report_id>/download', methods=['GET'])
@token_required
def download_report(report_id: int):
    """
    GET /api/reports/:id/download
    """
    try:
        controller = ReportController()
        file_bytes, file_name, mime_type = controller.download_report(
            request.user,
            report_id,
            request.args.get('format'),
        )
        return send_file(
            BytesIO(file_bytes),
            mimetype=mime_type,
            as_attachment=True,
            download_name=file_name,
        )
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error download_report: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500
