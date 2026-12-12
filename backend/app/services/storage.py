from pathlib import Path
import shutil
import uuid
from fastapi import UploadFile

from app.config import settings


class LocalStorageService:
    """Local file storage abstraction prepared for S3 / Cloudflare R2 migration."""

    def __init__(self) -> None:
        self.base_path = settings.storage_path
        self.uploads_dir = self.base_path / "uploads"
        self.processed_dir = self.base_path / "processed"

    async def save_upload(self, file: UploadFile, session_id: str) -> Path:
        ext = Path(file.filename or "swing.mp4").suffix or ".mp4"
        target = self.uploads_dir / f"{session_id}_{uuid.uuid4().hex[:8]}{ext}"
        with target.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        return target

    def session_processed_dir(self, session_id: str) -> Path:
        d = self.processed_dir / session_id
        d.mkdir(parents=True, exist_ok=True)
        return d

    def public_media_url(self, file_path: Path) -> str:
        rel = file_path.relative_to(self.base_path)
        return f"/media/{rel.as_posix()}"


storage_service = LocalStorageService()
