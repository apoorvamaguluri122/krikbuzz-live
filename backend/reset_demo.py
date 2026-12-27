
from app.database import SessionLocal
from app import models

db = SessionLocal()

try:
    match = db.query(models.Match).filter(
        models.Match.id == "demo"
    ).first()

    if not match:
        print("Demo match not found.")
    else:
        # Delete old predictions
        db.query(models.Prediction).filter(
            models.Prediction.match_id == "demo"
        ).delete(synchronize_session=False)

        # Delete old ball records
        db.query(models.Ball).filter(
            models.Ball.match_id == "demo"
        ).delete(synchronize_session=False)

        # Reset match details
        match.runs = 0
        match.wickets = 0
        match.legal_balls = 0
        match.innings = 1
        match.status = "live"

        db.commit()

        print("Demo match reset successfully!")
        print("Score: 0/0")
        print("Overs: 0.0")
        print("Status: live")

except Exception as error:
    db.rollback()
    print("Reset failed:", error)

finally:
    db.close()
