from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


class BatchSessionModel(Base):
    __tablename__ = "sessions"

    id = Column(String, primary_key=True, index=True)
    date_label = Column(String, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    club_type = Column(String, nullable=False)
    view_mode = Column(String, nullable=False)
    shot_count = Column(Integer, nullable=False)
    consistency_pct = Column(Integer, nullable=False)
    avg_carry_yards = Column(Float, nullable=False)
    carry_delta_label = Column(String, nullable=False, default="+0y")
    median_keyframe_url = Column(String, nullable=False)
    plane_angle_deg = Column(Float, nullable=False)
    median_metrics_json = Column(JSON, nullable=False)
    coach_json = Column(JSON, nullable=False)
    raw_video_path = Column(String, nullable=True)

    swings = relationship("SwingModel", back_populates="session", cascade="all, delete-orphan")
    messages = relationship("ChatMessageModel", back_populates="session", cascade="all, delete-orphan")


class SwingModel(Base):
    __tablename__ = "swings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String, ForeignKey("sessions.id"), nullable=False, index=True)
    shot_index = Column(Integer, nullable=False)
    metrics_json = Column(JSON, nullable=False)

    session = relationship("BatchSessionModel", back_populates="swings")


class ChatMessageModel(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(String, ForeignKey("sessions.id"), nullable=False, index=True)
    role = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    session = relationship("BatchSessionModel", back_populates="messages")
