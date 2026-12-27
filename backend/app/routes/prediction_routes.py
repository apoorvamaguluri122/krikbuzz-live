
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from jose import jwt, JWTError
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.database import get_db
from app import models

router = APIRouter(prefix="/api/matches", tags=["Predictions"])

SECRET_KEY = "krikbuzz-live-secret-key-change-later"
ALGORITHM = "HS256"

security = HTTPBearer()


class PredictionRequest(BaseModel):
    innings: int
    over: int
    bucket: str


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


@router.post("/{match_id}/predictions")
def submit_prediction(
    match_id: str,
    data: PredictionRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    if data.bucket not in ["0-5", "6-10", "11+"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid prediction bucket"
        )

    if data.innings < 1 or data.over < 1:
        raise HTTPException(
            status_code=400,
            detail="Invalid innings or over"
        )

    match = db.query(models.Match).filter(
        models.Match.id == match_id
    ).first()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    if match.status != "live":
        raise HTTPException(status_code=400, detail="Match is not live")

    if data.innings != match.innings:
        raise HTTPException(status_code=400, detail="Invalid innings")

    # The requested over must be the next upcoming over.
    upcoming_over = (match.legal_balls // 6) + 1

    if data.over != upcoming_over:
        raise HTTPException(
            status_code=409,
            detail=f"Over changed. The current upcoming over is {upcoming_over}."
        )

    existing = db.query(models.Prediction).filter(
        models.Prediction.user_id == user.id,
        models.Prediction.match_id == match_id,
        models.Prediction.innings == data.innings,
        models.Prediction.over == data.over
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="You have already predicted for this over"
        )

    prediction = models.Prediction(
        user_id=user.id,
        match_id=match_id,
        innings=data.innings,
        over=data.over,
        bucket=data.bucket,
        points=0
    )

    db.add(prediction)

    try:
        db.commit()
        db.refresh(prediction)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="You have already predicted for this over"
        )

    return {
        "message": f"Prediction submitted successfully for over {prediction.over}",
        "prediction": {
            "id": prediction.id,
            "innings": prediction.innings,
            "over": prediction.over,
            "bucket": prediction.bucket,
            "points": prediction.points
        }
    }


@router.get("/{match_id}/leaderboard")
def get_leaderboard(
    match_id: str,
    db: Session = Depends(get_db)
):
    match = db.query(models.Match).filter(
        models.Match.id == match_id
    ).first()

    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    results = (
        db.query(
            models.User.id,
            models.User.name,
            models.Prediction.points
        )
        .join(
            models.Prediction,
            models.User.id == models.Prediction.user_id
        )
        .filter(models.Prediction.match_id == match_id)
        .all()
    )

    scores = {}

    for result in results:
        if result.id not in scores:
            scores[result.id] = {
                "user_id": result.id,
                "name": result.name,
                "points": 0,
                "predictions": 0
            }

        scores[result.id]["points"] += result.points or 0
        scores[result.id]["predictions"] += 1

    leaderboard = sorted(
        scores.values(),
        key=lambda item: (-item["points"], item["name"].lower())
    )

    for index, player in enumerate(leaderboard, start=1):
        player["rank"] = index

    return {
        "match_id": match_id,
        "leaderboard": leaderboard
    }
