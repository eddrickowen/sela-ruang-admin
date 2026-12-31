"""The allowed attachment envelope for uploads and recovery checks."""

from io import BytesIO
from threading import BoundedSemaphore

from PIL import Image, ImageOps

MAX_ATTACHMENT = 3 * 1024**2


def media_type(content):
    if not content or len(content) > MAX_ATTACHMENT:
        return None
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if content.startswith(b"%PDF-"):
        return "application/pdf"
    if content.startswith(b"RIFF") and content[8:12] == b"WEBP":
        return "image/webp"
    return None


# Limit concurrent preview decoding while keeping the original file available.
_PREVIEW_SLOTS = BoundedSemaphore(3)


def thumbnail(content):
    if media_type(content) not in ("image/png", "image/jpeg", "image/webp"):
        return None
    try:
        with (
            _PREVIEW_SLOTS,
            Image.open(BytesIO(content), formats=("PNG", "JPEG", "WEBP")) as image,
        ):
            if image.width * image.height > 16_000_000:
                return None
            image.thumbnail((420, 320))
            rendered = ImageOps.exif_transpose(image).convert("RGB")
            rendered.info.clear()
            preview = BytesIO()
            rendered.save(preview, format="PNG")
            return preview.getvalue()
    except (OSError, ValueError, Image.DecompressionBombError):
        return None
