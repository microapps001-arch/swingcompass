from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import BatchSessionModel, ChatMessageModel
from app.schemas.analysis import CoachChatRequest, CoachChatResponse
from app.services.deepseek_coach import chat_with_coach

router = APIRouter(prefix="/api/coach", tags=["coach"])


@router.post("/chat", response_model=CoachChatResponse)
async def coach_chat(payload: CoachChatRequest, db: Session = Depends(get_db)):
    reply = await chat_with_coach(
        metrics=payload.metrics,
        question=payload.question,
        language=payload.language,
    )

    session_exists = (
        db.query(BatchSessionModel.id).filter(BatchSessionModel.id == payload.session_id).first()
        is not None
    )
    if session_exists:
        db.add(ChatMessageModel(session_id=payload.session_id, role="user", content=payload.question))
        db.add(ChatMessageModel(session_id=payload.session_id, role="assistant", content=reply))
        db.commit()

    return CoachChatResponse(reply=reply)
