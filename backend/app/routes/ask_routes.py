
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app import models


router = APIRouter(prefix="/api/matches", tags=["Ask Match"])


class AskRequest(BaseModel):
    question: str


@router.post("/{match_id}/ask")
def ask_match(
    match_id: str,
    data: AskRequest,
    db: Session = Depends(get_db)
):
    question = data.question.strip().lower()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Please enter a question."
        )

    match = db.query(models.Match).filter(
        models.Match.id == match_id
    ).first()

    if not match:
        raise HTTPException(
            status_code=404,
            detail="Match not found."
        )

    latest_ball = db.query(models.Ball).filter(
        models.Ball.match_id == match_id
    ).order_by(
        models.Ball.seq.desc()
    ).first()

    overs = match.legal_balls // 6
    balls = match.legal_balls % 6

    run_rate = (
        match.runs / (match.legal_balls / 6)
        if match.legal_balls > 0
        else 0
    )

    answer = None

    # Last over runs - check before general over questions
    if "last over" in question:
        if latest_ball:
            last_over = latest_ball.over

            last_over_runs = db.query(
                func.sum(models.Ball.total_runs)
            ).filter(
                models.Ball.match_id == match_id,
                models.Ball.innings == match.innings,
                models.Ball.over == last_over
            ).scalar() or 0

            answer = (
                f"{last_over_runs} runs were scored in the "
                f"latest recorded over."
            )
        else:
            answer = "No balls have been recorded yet."

    # Current batsman
    elif "batsman" in question or "who is batting" in question:
        if latest_ball:
            answer = (
                f"The latest recorded batsman is "
                f"{latest_ball.batsman}."
            )
        else:
            answer = "No ball has been recorded yet."

    # Current bowler
    elif "bowler" in question or "who is bowling" in question:
        if latest_ball:
            answer = (
                f"The latest recorded bowler is "
                f"{latest_ball.bowler}."
            )
        else:
            answer = "No ball has been recorded yet."

    # Batting team
    elif "batting team" in question:
        answer = f"{match.team1} are batting."

    # Run rate
    elif "run rate" in question or "rr" in question:
        answer = f"The current run rate is {run_rate:.2f}."

    # Wickets
    elif "wicket" in question:
        answer = f"{match.wickets} wickets have fallen."

    # Current score
    elif any(word in question for word in [
        "score", "runs", "how many runs"
    ]):
        answer = (
            f"{match.team1} have scored {match.runs}/{match.wickets} "
            f"against {match.team2}."
        )

    # Overs and balls
    elif "over" in question or "ball" in question:
        answer = (
            f"The match is currently at {overs}.{balls} overs."
        )

    # Unsupported question
    if answer is None:
        answer = (
            "Sorry, I can only answer questions about the "
            "current score, runs, wickets, overs, run rate, "
            "batsman, bowler, and last over."
        )

    return {
        "question": data.question,
        "answer": answer
    }
