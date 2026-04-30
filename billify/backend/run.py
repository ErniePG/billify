from app import create_app
from app.core.config import config
import os

# Determine environment
env = config('FLASK_ENV', default='development')
app = create_app(env)

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = config('DEBUG', default=True, cast=bool)
    app.run(host='0.0.0.0', port=port, debug=debug)
