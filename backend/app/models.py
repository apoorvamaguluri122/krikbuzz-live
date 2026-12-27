
from sqlalchemy import (
    Column, Integer, String, Boolean, ForeignKey,
    Float, DateTime, Text, UniqueConstraint
)
from sqlalchemy.sql import func

from app.database import Base


# USER TABLE
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password = Column(String, nullable=False)
    role = Column(String, default="fan")


# MATCH TABLE
class Match(Base):
    __tablename__ = "matches"

    id = Column(String, primary_key=True, index=True)
    team1 = Column(String, nullable=False)
    team2 = Column(String, nullable=False)
    status = Column(String, default="live")
    runs = Column(Integer, default=0)
    wickets = Column(Integer, default=0)
    legal_balls = Column(Integer, default=0)
    innings = Column(Integer, default=1)


# BALL TABLE
class Ball(Base):
    __tablename__ = "balls"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(String, ForeignKey("matches.id"))
    seq = Column(Integer, index=True, nullable=False)
    innings = Column(Integer, nullable=False)
    over = Column(Integer, nullable=False)
    ball = Column(Integer, nullable=False)
    batsman = Column(String)
    bowler = Column(String)
    runs = Column(Integer, default=0)
    extras = Column(Integer, default=0)
    total_runs = Column(Integer, default=0)
    wicket = Column(Boolean, default=False)
    commentary = Column(Text)

    __table_args__ = (
        UniqueConstraint("match_id", "seq"),
    )


# PREDICTION TABLE
class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    match_id = Column(String, ForeignKey("matches.id"))
    innings = Column(Integer)
    over = Column(Integer)
    bucket = Column(String)
    points = Column(Integer, default=0)

    __table_args__ = (
        UniqueConstraint(
            "user_id", "match_id", "innings", "over"
        ),
    )


# CHAT TABLE
class Chat(Base):
    __tablename__ = "chats"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    match_id = Column(String, ForeignKey("matches.id"))
    text = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
