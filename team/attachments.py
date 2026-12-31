"""The allowed attachment envelope for uploads and recovery checks."""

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
