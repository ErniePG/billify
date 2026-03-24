from importlib import import_module

from flask import Flask

ROUTE_MODULES = (
    ('auth', 'auth_bp'),
    ('companies', 'companies_bp'),
    ('branches', 'branches_bp'),
    ('customers', 'customers_bp'),
    ('products', 'products_bp'),
    ('users', 'users_bp'),
    ('invoices', 'invoices_bp'),
)


def register_routes(app: Flask):
    """Register all application blueprints from the canonical API package."""

    for module_name, blueprint_name in ROUTE_MODULES:
        try:
            module = import_module(f'app.api.routes.{module_name}')
            blueprint = getattr(module, blueprint_name)
            app.register_blueprint(blueprint, url_prefix='/api')
            print(f'[routes] registered {module_name}')
        except ImportError as error:
            print(f'[routes] could not import {module_name}: {error}')

    print('[routes] registration completed')
