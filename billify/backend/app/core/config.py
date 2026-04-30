import os
from datetime import timedelta

from dotenv import load_dotenv

try:
    from decouple import AutoConfig
except ImportError:
    AutoConfig = None


BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ENV_FILE = os.path.join(BASE_DIR, '.env')
load_dotenv(ENV_FILE)

_MISSING = object()
_TRUE_VALUES = {'1', 'true', 'yes', 'on'}
_FALSE_VALUES = {'0', 'false', 'no', 'off'}


def _fallback_config(key, default=_MISSING, cast=str):
    value = os.getenv(key)
    if value in (None, ''):
        if default is _MISSING:
            raise ValueError(f'Missing required environment variable: {key}')
        value = default

    if cast is None or value is None:
        return value
    if cast is bool:
        if isinstance(value, bool):
            return value

        normalized = str(value).strip().lower()
        if normalized in _TRUE_VALUES:
            return True
        if normalized in _FALSE_VALUES:
            return False
        raise ValueError(f'Invalid boolean value for {key}: {value}')

    return cast(value)


config = AutoConfig(search_path=BASE_DIR) if AutoConfig else _fallback_config


class Config:
    """Base configuration."""

    SECRET_KEY = config('SECRET_KEY', default='dev-secret-key-change-in-production')
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    SQLALCHEMY_DATABASE_URI = config('DATABASE_URL')

    JWT_SECRET_KEY = config('JWT_SECRET_KEY', default='jwt-secret-key-change-in-production')
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=int(config('JWT_ACCESS_TOKEN_EXPIRES', default=1)))

    CORS_ORIGINS = [origin.strip() for origin in str(config('CORS_ORIGINS', default='http://localhost:3000')).split(',') if origin.strip()]

    SUPABASE_URL = config('SUPABASE_URL', default='')
    SUPABASE_KEY = config('SUPABASE_KEY', default='')

    MAIL_SERVER = config('MAIL_SERVER', default='smtp.gmail.com')
    MAIL_PORT = config('MAIL_PORT', default=587, cast=int)
    MAIL_USE_TLS = config('MAIL_USE_TLS', default=True, cast=bool)
    MAIL_USE_SSL = config('MAIL_USE_SSL', default=False, cast=bool)
    MAIL_USERNAME = config('MAIL_USERNAME', default='')
    MAIL_PASSWORD = config('MAIL_PASSWORD', default='')
    MAIL_DEFAULT_SENDER = config('MAIL_DEFAULT_SENDER', default='noreply@billify.com')
    EMAIL_FROM_NAME = config('EMAIL_FROM_NAME', default='Billify')

    CELERY_BROKER_URL = config('CELERY_BROKER_URL', default='redis://localhost:6379/0')
    CELERY_RESULT_BACKEND = config('CELERY_RESULT_BACKEND', default='redis://localhost:6379/0')

    MAX_CONTENT_LENGTH = 16 * 1024 * 1024
    UPLOAD_FOLDER = config('UPLOAD_FOLDER', default='uploads')

    DGII_API_URL = config('DGII_API_URL', default='')
    DGII_API_KEY = config('DGII_API_KEY', default='')


class DevelopmentConfig(Config):
    """Development configuration."""

    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    """Production configuration."""

    DEBUG = False
    TESTING = False


class TestingConfig(Config):
    """Testing configuration."""

    DEBUG = True
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'


config_by_name = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig,
}
