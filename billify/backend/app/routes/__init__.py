from importlib import import_module

from flask import Flask

ROUTE_MODULES = (
    ('auth_routes', 'auth_bp'),
    ('companies_routes', 'companies_bp'),
    ('branches_routes', 'branches_bp'),
    ('customers_routes', 'customers_bp'),
    ('products_routes', 'products_bp'),
    ('users_routes', 'users_bp'),
    ('invoices_routes', 'invoices_bp'),
    ('payment_routes', 'payments_bp'),
    ('reports_routes', 'reports_bp'),
    ('settings_routes', 'settings_bp'),
    ('dashboard_routes', 'dashboard_bp'),
)


def register_routes(app: Flask):
    """Register all application blueprints from the official routes package."""

    for module_name, blueprint_name in ROUTE_MODULES:
        try:
            module = import_module(f'app.routes.{module_name}')
            blueprint = getattr(module, blueprint_name)
            app.register_blueprint(blueprint, url_prefix='/api')
            print(f'[routes] registered {module_name}')
        except ImportError as error:
            print(f'[routes] could not import {module_name}: {error}')

    print('[routes] registration completed')
