"""Console-safe logging helpers for Windows terminals with limited encodings."""

from __future__ import annotations

import sys
import traceback
from typing import Any


def _to_console_text(value: Any) -> str:
    text = str(value)
    return text.encode('ascii', errors='backslashreplace').decode('ascii')


def safe_print(*parts: Any) -> None:
    message = ' '.join(_to_console_text(part) for part in parts if part is not None)
    stream = getattr(sys, 'stderr', None) or getattr(sys, 'stdout', None)
    if stream is None:
        return

    try:
        stream.write(f'{message}\n')
        stream.flush()
    except Exception:
        return


def log_exception(context: str, error: Exception, *, include_traceback: bool = False) -> None:
    safe_print(f'{context}: {error}')
    if not include_traceback:
        return

    formatted = traceback.format_exc().rstrip()
    if not formatted or formatted == 'NoneType: None':
        return

    for line in formatted.splitlines():
        safe_print(line)