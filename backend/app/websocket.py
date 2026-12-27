
import asyncio

from app.database import SessionLocal
from app import models


class ConnectionManager:

    def __init__(self):
        self.connections = {}
        self.locks = {}

    def get_lock(self, match_id):
        if match_id not in self.locks:
            self.locks[match_id] = asyncio.Lock()
        return self.locks[match_id]

    async def connect_with_replay(self, websocket, match_id, since):

        await websocket.accept()

        lock = self.get_lock(match_id)

        async with lock:
            db = SessionLocal()

            try:
                # Fetch every missed delivery in order
                balls = (
                    db.query(models.Ball)
                    .filter(
                        models.Ball.match_id == match_id,
                        models.Ball.seq > since
                    )
                    .order_by(models.Ball.seq.asc())
                    .all()
                )

                # Send missed deliveries before joining live feed
                for ball in balls:
                    await websocket.send_json(self.format_ball(ball))

                if match_id not in self.connections:
                    self.connections[match_id] = set()

                self.connections[match_id].add(websocket)

            finally:
                db.close()

    def disconnect(self, websocket, match_id):

        if match_id in self.connections:
            self.connections[match_id].discard(websocket)

            if not self.connections[match_id]:
                del self.connections[match_id]

    def format_ball(self, ball):

        return {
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

    async def broadcast(self, match_id, message):

        lock = self.get_lock(match_id)

        async with lock:
            clients = self.connections.get(match_id, set())

            disconnected = []

            for websocket in list(clients):
                try:
                    await websocket.send_json(message)
                except Exception:
                    disconnected.append(websocket)

            for websocket in disconnected:
                self.disconnect(websocket, match_id)


manager = ConnectionManager()
