
# 🏏 Krikbuzz Live

### Real-Time Cricket Match Centre

Krikbuzz Live is a web-based cricket match centre that provides live match updates, ball-by-ball information, over predictions, a leaderboard, fan chat, and match-related question answering.

## 🚀 Features

- Live cricket scoreboard
- Real-time ball-by-ball updates using WebSockets
- Automatic match simulation
- User registration and login
- JWT-based authentication
- Over run predictions
- Prediction scoring system
- Fan leaderboard
- Fan chat
- Ask Match feature
- SQLite database integration

## 🛠️ Tech Stack

**Frontend**
- React.js
- Vite
- JavaScript
- CSS

**Backend**
- Python
- FastAPI
- SQLAlchemy
- SQLite
- WebSockets
- JWT Authentication

## 📁 Project Structure

```text
krikbuzz-live/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── database.py
│   │   ├── models.py
│   │   └── websocket.py
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## ⚙️ How to Run

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd krikbuzz-live
```

### 2. Start the backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

Backend API:
http://localhost:8000

API documentation:
http://localhost:8000/docs

### 3. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend:
http://localhost:5173

## 🎯 Project Objective

To provide cricket fans with an interactive platform for following live match updates, participating in predictions, competing on leaderboards, and discussing matches.

## 📌 Project Status

Core features are implemented. Some advanced features and integrations are still under development.

## 👩‍💻 Developed As

A web development project using React and FastAPI.
