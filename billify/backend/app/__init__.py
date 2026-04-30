from flask import Flask
from flask_cors import CORS

from app.core import bcrypt, config_by_name, db, jwt, mail, migrate


def create_app(config_name='default'):
    """Application factory pattern."""

    app = Flask(__name__)

    app.config.from_object(config_by_name[config_name])

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    mail.init_app(app)
    bcrypt.init_app(app)

    CORS(
        app,
        origins=app.config['CORS_ORIGINS'],
        supports_credentials=True,
        allow_headers=['Authorization', 'Content-Type'],
        methods=['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    )

    from app.routes import register_routes

    register_routes(app)

    @app.errorhandler(404)
    def not_found(error):
        return {'message': 'Resource not found'}, 404

    @app.errorhandler(500)
    def internal_error(error):
        db.session.rollback()
        return {'message': 'Internal server error'}, 500

    @app.route('/health')
    def health():
        return {'status': 'healthy', 'version': '1.0.0'}, 200

    return app
