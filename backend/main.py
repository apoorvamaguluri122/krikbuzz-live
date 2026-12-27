
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from starlette.websockets import WebSocketDisconnect

from app.database import engine, Base, SessionLocal
from app import models
from app.services.simulator import start_simulator
from app.websocket import manager

# Import API routers
from app.routes.auth_routes import router as auth_router
from app.routes.prediction_routes import router as prediction_router
from app.routes.chat_routes import router as chat_router
from app.routes.ask_routes import router as ask_router


# Create database tables
Base.metadata.create_all(bind=engine)


# Create demo match if it does not exist
db = SessionLocal()

try:
    demo_match = db.query(models.Match).filter(
        models.Match.id == "demo"
    ).first()

    if not demo_match:
        demo_match = models.Match(
            id="demo",
            team1="India",
            team2="Australia",
            status="live",
            runs=0,
            wickets=0,
            legal_balls=0,
            innings=1
        )

        db.add(demo_match)
        db.commit()

finally:
    db.close()


# Background simulator
@asynccontextmanager
async def lifespan(app: FastAPI):
    simulator_task = asyncio.create_task(start_simulator())

    print("Krikbuzz Live Simulator Started!")

    yield

    simulator_task.cancel()

    try:
        await simulator_task
    except asyncio.CancelledError:
        print("Simulator Stopped!")


# Create FastAPI application
app = FastAPI(
    title="Krikbuzz Live API",
    description="Real-time Cricket Match Centre",
    version="1.0.0",
    lifespan=lifespan
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routers
app.include_router(auth_router)
app.include_router(prediction_router)
app.include_router(chat_router)
app.include_router(ask_router)


@app.get("/")
def home():
    return {"message": "Welcome to Krikbuzz Live!"}


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/matches")
def get_matches():
    db = SessionLocal()

    try:
        matches = db.query(models.Match).all()

        return {
            "matches": [
                {
                    "id": match.id,
                    "team1": match.team1,
                    "team2": match.team2,
                    "status": match.status,
                    "runs": match.runs,
                    "wickets": match.wickets,
                    "legal_balls": match.legal_balls,
                    "innings": match.innings
                }
                for match in matches
            ]
        }

    finally:
        db.close()


@app.get("/api/matches/{match_id}/balls")
def get_match_balls(match_id: str, since: int = 0):
    db = SessionLocal()

    try:
        match = db.query(models.Match).filter(
            models.Match.id == match_id
        ).first()

        if not match:
            raise HTTPException(
                status_code=404,
                detail="Match not found"
            )

        balls = db.query(models.Ball).filter(
            models.Ball.match_id == match_id,
            models.Ball.seq > since
        ).order_by(models.Ball.seq.asc()).all()

        return {
            "balls": [
                {
                    "seq": ball.seq,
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
                for ball in balls
            ]
        }

    finally:
        db.close()


@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    matchId: str,
    since: int = 0
):
    db = SessionLocal()

    try:
        match = db.query(models.Match).filter(
            models.Match.id == matchId
        ).first()

        if not match or since < 0:
            await websocket.close(code=1008)
            return

    finally:
        db.close()

    try:
        await manager.connect_with_replay(
            websocket,
            matchId,
            since
        )

        print(f"Fan connected to match: {matchId}")

        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        manager.disconnect(websocket, matchId)
        print(f"Fan disconnected from match: {matchId}")

    except Exception as error:
        manager.disconnect(websocket, matchId)
        print("WebSocket error:", error)
