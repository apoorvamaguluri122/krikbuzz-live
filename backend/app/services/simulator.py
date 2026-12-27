
import asyncio
import random

from sqlalchemy import func

from app.database import SessionLocal
from app import models
from app.websocket import manager


MAX_OVERS = 20
MAX_WICKETS = 10


def calculate_prediction_points(predicted_bucket, actual_bucket):
    buckets = ["0-5", "6-10", "11+"]

    if predicted_bucket == actual_bucket:
        return 10

    predicted_index = buckets.index(predicted_bucket)
    actual_index = buckets.index(actual_bucket)

    if abs(predicted_index - actual_index) == 1:
        return 3

    return 0


def get_run_bucket(total_runs):
    if total_runs <= 5:
        return "0-5"
    elif total_runs <= 10:
        return "6-10"
    else:
        return "11+"


def score_completed_over(db, match, completed_over):
    simulator_over = completed_over - 1

    actual_runs = (
        db.query(func.sum(models.Ball.total_runs))
        .filter(
            models.Ball.match_id == match.id,
            models.Ball.innings == match.innings,
            models.Ball.over == simulator_over
        )
        .scalar()
    ) or 0

    actual_bucket = get_run_bucket(actual_runs)

    predictions = db.query(models.Prediction).filter(
        models.Prediction.match_id == match.id,
        models.Prediction.innings == match.innings,
        models.Prediction.over == completed_over
    ).all()

    for prediction in predictions:
        prediction.points = calculate_prediction_points(
            prediction.bucket,
            actual_bucket
        )

    db.commit()

    print(
        f"Over {completed_over} completed. "
        f"Runs: {actual_runs}. "
        f"Bucket: {actual_bucket}"
    )


def simulate_ball(db, match):
    last_ball = (
        db.query(models.Ball)
        .filter(models.Ball.match_id == match.id)
        .order_by(models.Ball.seq.desc())
        .first()
    )

    seq = last_ball.seq + 1 if last_ball else 1

    outcome = random.choices(
        ["dot", "1", "2", "3", "4", "6", "wicket", "wide", "noball"],
        weights=[30, 25, 12, 3, 12, 5, 5, 6, 2]
    )[0]

    runs = 0
    extras = 0
    wicket = False
    legal = True

    if outcome == "dot":
        runs = 0
    elif outcome in ["1", "2", "3", "4", "6"]:
        runs = int(outcome)
    elif outcome == "wicket":
        wicket = True
    elif outcome == "wide":
        extras = 1
        legal = False
    elif outcome == "noball":
        extras = 1
        legal = False

    total_runs = runs + extras

    over_number = match.legal_balls // 6
    ball_number = (match.legal_balls % 6) + 1

    ball = models.Ball(
        match_id=match.id,
        seq=seq,
        innings=match.innings,
        over=over_number,
        ball=ball_number,
        batsman="Virat Kohli",
        bowler="Pat Cummins",
        runs=runs,
        extras=extras,
        total_runs=total_runs,
        wicket=wicket,
        commentary="Commentary generating..."
    )

    db.add(ball)

    match.runs += total_runs

    if wicket:
        match.wickets += 1

    if legal:
        match.legal_balls += 1

    db.commit()
    db.refresh(ball)

    if legal and match.legal_balls % 6 == 0:
        completed_over = match.legal_balls // 6
        score_completed_over(db, match, completed_over)

    return ball


async def start_simulator():
    while True:
        db = SessionLocal()

        try:
            match = db.query(models.Match).filter(
                models.Match.id == "demo"
            ).first()

            if match and match.status == "live":

                # Check whether the innings has ended.
                if (
                    match.legal_balls >= MAX_OVERS * 6
                    or match.wickets >= MAX_WICKETS
                ):
                    match.status = "completed"
                    db.commit()

                    print("Innings completed. Simulator stopped.")

                else:
                    ball = simulate_ball(db, match)

                    message = {
                        "type": "ball",
                        "seq": ball.seq,
                        "match_id": ball.match_id,
                        "innings": ball.innings,
                        "over": ball.over,
                        "ball": ball.ball,
                        "batsman": ball.batsman,
                        "bowler": ball.bowler,
                        "runs": ball.runs,
                        "extras": ball.extras,
                        "total_runs": ball.total_runs,
                        "wicket": ball.wicket,
                        "commentary": ball.commentary
                    }

                    await manager.broadcast(match.id, message)

                    print(
                        f"Broadcast Ball #{ball.seq}: "
                        f"{ball.total_runs} runs"
                    )

        except Exception as error:
            db.rollback()
            print("Simulator error:", error)

        finally:
            db.close()

        await asyncio.sleep(3)
