
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy.orm import Session
from jose import jwt, JWTError

from app.database import get_db
from app import models
from app.websocket import manager

router = APIRouter(prefix="/api/matches", tags=["Fan Chat"])

SECRET_KEY = "krikbuzz-live-secret-key-change-later"
ALGORITHM = "HS256"

security = HTTPBearer()


class ChatRequest(BaseModel):
    text: str


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    token = credentials.credentials

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    user = db.query(models.User).filter(
        models.User.id == user_id
    ).first()

    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    return user


def moderate_message(text):
    blocked_words = [
        "abuseword1",
        "abuseword2"
    ]

    message = text.lower()

    for word in blocked_words:
        if word in message:
            return False

    return True


@router.post("/{match_id}/chat")
async def send_message(
    match_id: str,
    data: ChatRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    text = data.text.strip()

    if not text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    if len(text) > 500:
        raise HTTPException(status_code=400, detail="Message is too long")

    match = db.query(models.Match).filter(
        models.Match.id == match_id
    ).first()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    # Check the user's recent message count.
    cutoff = datetime.utcnow() - timedelta(seconds=10)

    recent_count = db.query(models.Chat).filter(
        models.Chat.user_id == user.id,
        models.Chat.match_id == match_id,
        models.Chat.created_at >= cutoff
    ).count()

    if recent_count >= 5:
        raise HTTPException(
            status_code=429,
            detail="Message limit reached. Try again after 10 seconds."
        )

    # Basic rule-based moderation.
    if not moderate_message(text):
        raise HTTPException(
            status_code=422,
            detail="Your message was blocked by moderation."
        )

    chat = models.Chat(
        user_id=user.id,
        match_id=match_id,
        text=text
    )

    db.add(chat)
    db.commit()
    db.refresh(chat)

    message = {
        "type": "chat",
        "id": chat.id,
        "user_id": user.id,
        "name": user.name,
        "text": chat.text,
        "created_at": chat.created_at.isoformat()
    }

    await manager.broadcast(match_id, message)

    return {
        "message": "Chat message sent successfully",
        "chat": message
    }


@router.get("/{match_id}/chat")
def get_messages(
    match_id: str,
    db: Session = Depends(get_db)
):
    match = db.query(models.Match).filter(
        models.Match.id == match_id
    ).first()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    chats = (
        db.query(models.Chat, models.User.name)
        .join(models.User, models.Chat.user_id == models.User.id)
        .filter(models.Chat.match_id == match_id)
        .order_by(models.Chat.id.desc())
        .limit(100)
        .all()
    )

    return {
        "match_id": match_id,
        "messages": [
            {
                "id": chat.id,
                "user_id": chat.user_id,
                "name": name,
                "text": chat.text,
                "created_at": chat.created_at.isoformat()
            }
            for chat, name in reversed(chats)
        ]
    }
