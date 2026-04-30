"""Helpers to load company and Billify brand images into ReportLab flowables."""

from __future__ import annotations

import io
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

from reportlab.platypus import Image

APP_DIR = Path(__file__).resolve().parent.parent
PROJECT_DIR = APP_DIR.parent.parent
BRANDING_DIR = APP_DIR / 'assets' / 'branding'
FRONTEND_BRANDING_DIR = PROJECT_DIR / 'frontend' / 'public' / 'branding'
LEGACY_FRONTEND_PUBLIC_DIR = PROJECT_DIR / 'frontend' / 'public'


def default_billify_logo_candidates() -> list[str | Path]:
    candidates: list[str | Path] = []
    for filename in ('billify-logo.png', 'billify-logo.jpg', 'billify-logo.jpeg'):
        candidates.extend([
            FRONTEND_BRANDING_DIR / filename,
            BRANDING_DIR / filename,
            LEGACY_FRONTEND_PUBLIC_DIR / filename,
        ])
    return candidates


def _load_image_bytes(source: str | Path | None) -> bytes | None:
    if not source:
        return None

    try:
        if isinstance(source, Path):
            return source.read_bytes() if source.exists() else None

        source_text = str(source)
        parsed = urlparse(source_text)
        if parsed.scheme in {'http', 'https'}:
            with urlopen(source_text, timeout=5) as response:
                return response.read()

        path = Path(source_text)
        return path.read_bytes() if path.exists() else None
    except Exception:
        return None


def build_reportlab_image(source: str | Path | None, *, max_width: float, max_height: float, h_align: str = 'LEFT'):
    image_bytes = _load_image_bytes(source)
    if not image_bytes:
        return None

    stream = io.BytesIO(image_bytes)
    source_text = str(source or 'image')
    stream.name = Path(urlparse(source_text).path).name or 'image'

    try:
        image = Image(stream)
    except Exception:
        return None

    if not getattr(image, 'imageWidth', 0) or not getattr(image, 'imageHeight', 0):
        return None

    scale = min(max_width / image.imageWidth, max_height / image.imageHeight)
    image.drawWidth = image.imageWidth * scale
    image.drawHeight = image.imageHeight * scale
    image.hAlign = h_align
    return image


def build_first_available_reportlab_image(
    sources: list[str | Path],
    *,
    max_width: float,
    max_height: float,
    h_align: str = 'LEFT',
):
    for source in sources:
        image = build_reportlab_image(source, max_width=max_width, max_height=max_height, h_align=h_align)
        if image:
            return image
    return None
