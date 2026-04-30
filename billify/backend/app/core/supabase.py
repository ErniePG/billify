import os
from threading import Lock

import httpx
from supabase import create_client
from supabase.lib.client_options import SyncClientOptions

_client_lock = Lock()
_supabase_client = None


def _build_httpx_client():
    timeout = httpx.Timeout(connect=20.0, read=40.0, write=40.0, pool=20.0)
    limits = httpx.Limits(max_connections=20, max_keepalive_connections=10)
    return httpx.Client(timeout=timeout, limits=limits)


def get_supabase_client():
    """Return a shared Supabase client with connection pooling."""

    global _supabase_client

    if _supabase_client is not None:
        return _supabase_client

    with _client_lock:
        if _supabase_client is not None:
            return _supabase_client

        url = os.getenv('SUPABASE_URL')
        key = os.getenv('SUPABASE_KEY')
        if not url or not key:
            raise ValueError('SUPABASE_URL and SUPABASE_KEY must be set')

        options = SyncClientOptions(
            auto_refresh_token=False,
            persist_session=False,
            httpx_client=_build_httpx_client(),
            postgrest_client_timeout=30,
            storage_client_timeout=30,
            function_client_timeout=20,
        )
        _supabase_client = create_client(url, key, options=options)
        return _supabase_client


def reset_supabase_client():
    """Drop the shared client so the next request recreates it."""

    global _supabase_client

    with _client_lock:
        _supabase_client = None
