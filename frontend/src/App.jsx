
import { useEffect, useState } from "react";
import Predictions from "./Predictions";

const API = "https://krikbuzz-live-n6z1.onrender.com";
const WS = "wss://krikbuzz-live-n6z1.onrender.com/ws?matchId=demo&since=";
function App() {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connection, setConnection] = useState("Connecting...");
  const [activeTab, setActiveTab] = useState("Live Score");

  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");

  // FAN CHAT STATES
  const [chatMessages, setChatMessages] = useState([]);
  const [chatToken, setChatToken] = useState("");
  const [chatText, setChatText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatSuccess, setChatSuccess] = useState("");

  // ASK MATCH STATES
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [askError, setAskError] = useState("");

  async function loadMatch() {
    try {
      const response = await fetch(`${API}/api/matches`);
      const data = await response.json();
      const demo = data.matches.find((item) => item.id === "demo");

      if (demo) {
        setMatch(demo);
      }
    } catch (error) {
      console.error("Could not load match:", error);
    }
  }

  async function loadBalls() {
    try {
      const response = await fetch(`${API}/api/matches/demo/balls?since=0`);
      const data = await response.json();
      setBalls(data.balls.slice(-12).reverse());
    } catch (error) {
      console.error("Could not load balls:", error);
    }
  }

  async function loadLeaderboard() {
    setLeaderboardLoading(true);
    setLeaderboardError("");

    try {
      const response = await fetch(`${API}/api/matches/demo/leaderboard`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load leaderboard.");
      }

      setLeaderboard(data.leaderboard || []);
    } catch (error) {
      setLeaderboardError(error.message);
    } finally {
      setLeaderboardLoading(false);
    }
  }

  // LOAD FAN CHAT
  async function loadChat() {
    setChatLoading(true);

    try {
      const response = await fetch(`${API}/api/matches/demo/chat`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load chat.");
      }

      setChatMessages(data.messages || []);
      setChatError("");
    } catch (error) {
      setChatError(error.message);
    } finally {
      setChatLoading(false);
    }
  }

  // SEND FAN CHAT MESSAGE
  async function sendChatMessage(event) {
    event.preventDefault();

    if (!chatToken.trim()) {
      setChatError("Please enter your login token.");
      return;
    }

    if (!chatText.trim()) {
      setChatError("Please enter a message.");
      return;
    }

    setChatSending(true);
    setChatError("");
    setChatSuccess("");

    try {
      const response = await fetch(`${API}/api/matches/demo/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${chatToken.trim()}`,
        },
        body: JSON.stringify({ text: chatText.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not send message.");
      }

      setChatText("");
      setChatSuccess("Message sent successfully!");
      await loadChat();
    } catch (error) {
      setChatError(error.message);
    } finally {
      setChatSending(false);
    }
  }

  // ASK MATCH API
  async function askMatch(event) {
    event.preventDefault();

    if (!question.trim()) {
      setAskError("Please enter a question.");
      return;
    }

    setAskLoading(true);
    setAskError("");
    setAnswer("");

    try {
      const response = await fetch(`${API}/api/matches/demo/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: question.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not get an answer.");
      }

      setAnswer(data.answer);
    } catch (error) {
      setAskError(error.message);
    } finally {
      setAskLoading(false);
    }
  }

  function askExample(text) {
    setQuestion(text);
    setAnswer("");
    setAskError("");
  }

  // LIVE MATCH AND AUTOMATIC STATUS UPDATES
  useEffect(() => {
    loadMatch();
    loadBalls();

    // Check match status every 3 seconds.
    const matchInterval = setInterval(loadMatch, 3000);

    const socket = new WebSocket(WS + "0");

    socket.onopen = () => setConnection("Live");
    socket.onclose = () => setConnection("Disconnected");
    socket.onerror = () => setConnection("Connection error");

    socket.onmessage = async (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "ball") {
        await loadMatch();
        await loadBalls();
      }
    };

    return () => {
      socket.close();
      clearInterval(matchInterval);
    };
  }, []);

  useEffect(() => {
    if (activeTab === "Leaderboard") {
      loadLeaderboard();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "Fan Chat") return;

    loadChat();

    const interval = setInterval(loadChat, 3000);
    return () => clearInterval(interval);
  }, [activeTab]);

  function getOvers(legalBalls) {
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  }

  const runRate =
    match && match.legal_balls > 0
      ? (match.runs / (match.legal_balls / 6)).toFixed(2)
      : "0.00";

  const tabs = [
    "Live Score",
    "Predictions",
    "Leaderboard",
    "Fan Chat",
    "Ask Match",
  ];

  return (
    <div className="app">
      <style>{`
        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: #080d18;
          color: white;
          font-family: Arial, sans-serif;
        }

        .app { min-height: 100vh; padding: 22px; }

        .header {
          max-width: 1050px;
          margin: auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 15px;
        }

        .logo { color: #40e0a0; font-size: 27px; font-weight: 800; }

        .status {
          color: #40e0a0;
          background: #102a23;
          border: 1px solid #23694f;
          padding: 8px 14px;
          border-radius: 20px;
          font-size: 13px;
        }

        .nav {
          max-width: 1050px;
          margin: 30px auto;
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          border-bottom: 1px solid #29364a;
          padding-bottom: 15px;
        }

        .nav button {
          background: #142033;
          color: #aab6c8;
          border: 1px solid #293b55;
          padding: 12px 17px;
          border-radius: 9px;
          cursor: pointer;
          font-size: 14px;
        }

        .nav button:hover { color: white; border-color: #40e0a0; }

        .nav button.active {
          background: #174b3b;
          color: #50e6a7;
          border-color: #40e0a0;
        }

        .container { max-width: 1050px; margin: auto; }

        .match-card {
          background: linear-gradient(135deg, #17243a, #101827);
          border: 1px solid #293b55;
          border-radius: 18px;
          padding: 30px;
        }

        .live-label {
          color: #ff6262;
          font-weight: bold;
          font-size: 13px;
        }

        .completed-label {
          color: #50e6a7;
          font-weight: bold;
          font-size: 13px;
        }

        .teams {
          display: flex;
          justify-content: space-around;
          align-items: center;
          gap: 15px;
          margin: 30px 0;
          text-align: center;
        }

        .team { font-size: 23px; font-weight: bold; }
        .vs { color: #8794a8; }

        .score {
          font-size: clamp(42px, 8vw, 65px);
          font-weight: 800;
          text-align: center;
          margin: 10px 0;
        }

        .overs { text-align: center; color: #aab6c8; }

        .stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin-top: 30px;
        }

        .stat {
          background: #0c1626;
          border-radius: 12px;
          padding: 17px;
          text-align: center;
        }

        .stat strong { display: block; font-size: 22px; margin-bottom: 7px; }
        .stat span { color: #9baac0; font-size: 13px; }

        .section-title { margin: 30px 0 15px; font-size: 21px; }

        .feed {
          background: #111c2d;
          border: 1px solid #293b55;
          border-radius: 15px;
          overflow: hidden;
        }

        .ball {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          padding: 16px 20px;
          border-bottom: 1px solid #29364a;
        }

        .ball-info { color: #aab6c8; font-size: 13px; margin-top: 5px; }

        .runs {
          background: #203b35;
          color: #50e6a7;
          padding: 9px 13px;
          border-radius: 8px;
          font-weight: bold;
        }

        .wicket { background: #48232b; color: #ff7474; }

        .empty, .leaderboard-message {
          padding: 25px;
          color: #aab6c8;
          text-align: center;
        }

        .leaderboard-card, .chat-card, .ask-card {
          background: #111c2d;
          border: 1px solid #293b55;
          border-radius: 18px;
          padding: 25px;
        }

        .leaderboard-card h2, .chat-card h2, .ask-card h2 {
          color: #50e6a7;
          margin-top: 0;
        }

        .leaderboard-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
        }

        .leaderboard-table th, .leaderboard-table td {
          padding: 16px 12px;
          text-align: left;
          border-bottom: 1px solid #293b55;
        }

        .leaderboard-table th { color: #50e6a7; font-size: 13px; }
        .leaderboard-table td { color: #e2e8f0; }
        .leaderboard-rank, .leaderboard-points {
          color: #50e6a7 !important;
          font-weight: bold;
        }

        .leaderboard-error, .chat-error, .ask-error { color: #ff7474; }

        .refresh-button, .chat-send, .ask-button {
          background: #174b3b;
          color: #50e6a7;
          border: 1px solid #40e0a0;
          border-radius: 9px;
          padding: 12px 18px;
          cursor: pointer;
          font-weight: bold;
        }

        .refresh-button { margin-top: 15px; }

        .chat-description, .ask-description {
          color: #aab6c8;
          font-size: 14px;
          margin-bottom: 22px;
        }

        .chat-label, .ask-label {
          display: block;
          color: #aab6c8;
          font-size: 13px;
          margin-bottom: 8px;
        }

        .chat-input, .ask-input {
          width: 100%;
          background: #0c1626;
          color: white;
          border: 1px solid #293b55;
          border-radius: 9px;
          padding: 13px;
          outline: none;
          font-size: 14px;
          margin-bottom: 15px;
        }

        .chat-input:focus, .ask-input:focus {
          border-color: #40e0a0;
        }

        .chat-form { display: flex; gap: 10px; }
        .chat-form .chat-input { flex: 1; margin-bottom: 0; }

        .chat-send:disabled, .ask-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .chat-messages, .ask-answer {
          margin-top: 25px;
          background: #0c1626;
          border: 1px solid #293b55;
          border-radius: 12px;
          padding: 15px;
        }

        .chat-messages { max-height: 400px; overflow-y: auto; }

        .chat-message {
          padding: 13px 5px;
          border-bottom: 1px solid #293b55;
        }

        .chat-message:last-child { border-bottom: none; }
        .chat-name { color: #50e6a7; font-size: 14px; font-weight: bold; }
        .chat-time { color: #77869c; font-size: 11px; margin-left: 10px; }

        .chat-message-text {
          color: #e2e8f0;
          margin-top: 7px;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .chat-error, .chat-success, .ask-error {
          margin-top: 12px;
          font-size: 13px;
        }

        .chat-success { color: #50e6a7; }
        .chat-refresh { color: #aab6c8; font-size: 12px; margin-top: 12px; }

        .ask-examples {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          margin: 15px 0;
        }

        .ask-example {
          background: #142033;
          color: #aab6c8;
          border: 1px solid #293b55;
          border-radius: 20px;
          padding: 9px 13px;
          cursor: pointer;
          font-size: 13px;
        }

        .ask-example:hover { border-color: #40e0a0; color: #50e6a7; }

        .ask-answer h3 { color: #50e6a7; margin-top: 0; }
        .ask-answer p { color: #e2e8f0; line-height: 1.6; }

        @media (max-width: 600px) {
          .app { padding: 15px; }
          .match-card { padding: 20px 14px; }
          .team { font-size: 18px; }
          .stats { gap: 7px; }
          .stat { padding: 13px 5px; }
          .stat strong { font-size: 18px; }
          .stat span { font-size: 11px; }
          .nav { gap: 7px; }
          .nav button { padding: 10px; font-size: 12px; }
          .leaderboard-card, .chat-card, .ask-card { padding: 17px; }
          .leaderboard-table th, .leaderboard-table td {
            padding: 12px 6px;
            font-size: 12px;
          }
          .chat-form { flex-direction: column; }
          .chat-send { width: 100%; }
        }
      `}</style>

      <header className="header">
        <div className="logo">🏏 Krikbuzz Live</div>
        <div className="status">● {connection}</div>
      </header>

      <nav className="nav" aria-label="Main navigation">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      <main className="container">
        {activeTab === "Live Score" ? (
          <>
            <section className="match-card">
              {match ? (
                <>
                  <div className={
                    match.status === "completed"
                      ? "completed-label"
                      : "live-label"
                  }>
                    {match.status === "completed"
                      ? "● MATCH COMPLETED"
                      : "● LIVE MATCH"}
                  </div>

                  <div className="teams">
                    <div className="team">{match.team1}</div>
                    <div className="vs">VS</div>
                    <div className="team">{match.team2}</div>
                  </div>

                  <div className="score">
                    {match.runs}/{match.wickets}
                  </div>

                  <div className="overs">
                    Overs: {getOvers(match.legal_balls)}
                  </div>

                  {match.status === "completed" && (
                    <div className="empty">
                      This innings has ended.
                    </div>
                  )}

                  <div className="stats">
                    <div className="stat">
                      <strong>{runRate}</strong>
                      <span>Run Rate</span>
                    </div>

                    <div className="stat">
                      <strong>{match.legal_balls}</strong>
                      <span>Legal Balls</span>
                    </div>

                    <div className="stat">
                      <strong>{match.innings}</strong>
                      <span>Innings</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="empty">Loading match...</div>
              )}
            </section>

            <h2 className="section-title">
              🏏 Ball-by-Ball Commentary
            </h2>

            <section className="feed">
              {balls.length === 0 ? (
                <div className="empty">
                  Waiting for deliveries...
                </div>
              ) : (
                balls.map((ball) => (
                  <div className="ball" key={ball.seq}>
                    <div>
                      <strong>
                        Over {ball.over}.{ball.ball}
                      </strong>
                      <div className="ball-info">
                        {ball.batsman} · {ball.bowler}
                      </div>
                      <div className="ball-info">
                        {ball.commentary}
                      </div>
                    </div>

                    <div className={`runs ${ball.wicket ? "wicket" : ""}`}>
                      {ball.wicket ? "WICKET" : `+${ball.total_runs}`}
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        ) : activeTab === "Predictions" ? (
          <Predictions match={match} />
        ) : activeTab === "Leaderboard" ? (
          <section className="leaderboard-card">
            <h2>🏆 Match Leaderboard</h2>
            <p>
              See how fans are performing in their predictions.
            </p>

            {leaderboardLoading ? (
              <div className="leaderboard-message">
                Loading leaderboard...
              </div>
            ) : leaderboardError ? (
              <div className="leaderboard-message leaderboard-error">
                {leaderboardError}
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="leaderboard-message">
                No predictions submitted yet. Be the first to participate!
              </div>
            ) : (
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Player</th>
                    <th>Predictions</th>
                    <th>Points</th>
                  </tr>
                </thead>

                <tbody>
                  {leaderboard.map((player) => (
                    <tr key={player.user_id}>
                      <td className="leaderboard-rank">
                        #{player.rank}
                      </td>
                      <td>{player.name}</td>
                      <td>{player.predictions}</td>
                      <td className="leaderboard-points">
                        {player.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <button
              className="refresh-button"
              onClick={loadLeaderboard}
              disabled={leaderboardLoading}
            >
              {leaderboardLoading
                ? "Refreshing..."
                : "↻ Refresh Leaderboard"}
            </button>
          </section>
        ) : activeTab === "Fan Chat" ? (
          <section className="chat-card">
            <h2>💬 Fan Chat</h2>

            <p className="chat-description">
              Chat with other fans and share your thoughts about the live match!
            </p>

            <label className="chat-label" htmlFor="chatToken">
              Login Access Token
            </label>

            <input
              id="chatToken"
              className="chat-input"
              type="password"
              placeholder="Paste your login access token here"
              value={chatToken}
              onChange={(event) => setChatToken(event.target.value)}
            />

            <form className="chat-form" onSubmit={sendChatMessage}>
              <input
                className="chat-input"
                type="text"
                placeholder="Type your message..."
                value={chatText}
                maxLength={500}
                onChange={(event) => setChatText(event.target.value)}
              />

              <button
                className="chat-send"
                type="submit"
                disabled={chatSending}
              >
                {chatSending ? "Sending..." : "Send"}
              </button>
            </form>

            {chatError && (
              <div className="chat-error">{chatError}</div>
            )}

            {chatSuccess && (
              <div className="chat-success">{chatSuccess}</div>
            )}

            <div className="chat-refresh">
              Messages refresh automatically every 3 seconds.
            </div>

            <div className="chat-messages">
              <h3>Recent Messages</h3>

              {chatLoading && chatMessages.length === 0 ? (
                <div className="empty">Loading messages...</div>
              ) : chatMessages.length === 0 ? (
                <div className="empty">
                  No messages yet. Start the conversation!
                </div>
              ) : (
                chatMessages.map((message) => (
                  <div className="chat-message" key={message.id}>
                    <span className="chat-name">
                      {message.name}
                    </span>

                    <span className="chat-time">
                      {new Date(message.created_at).toLocaleTimeString()}
                    </span>

                    <div className="chat-message-text">
                      {message.text}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        ) : activeTab === "Ask Match" ? (
          <section className="ask-card">
            <h2>🤖 Ask Match</h2>

            <p className="ask-description">
              Ask questions about the live match and get answers using match data.
            </p>

            <form onSubmit={askMatch}>
              <label className="ask-label" htmlFor="matchQuestion">
                Enter your question
              </label>

              <input
                id="matchQuestion"
                className="ask-input"
                type="text"
                placeholder="Example: What is the current score?"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />

              <button
                className="ask-button"
                type="submit"
                disabled={askLoading}
              >
                {askLoading ? "Getting answer..." : "Ask Question"}
              </button>
            </form>

            <div className="ask-examples">
              <button
                type="button"
                className="ask-example"
                onClick={() => askExample("What is the current score?")}
              >
                Current score
              </button>

              <button
                type="button"
                className="ask-example"
                onClick={() => askExample("How many wickets have fallen?")}
              >
                Wickets
              </button>

              <button
                type="button"
                className="ask-example"
                onClick={() => askExample("What is the current run rate?")}
              >
                Run rate
              </button>

              <button
                type="button"
                className="ask-example"
                onClick={() => askExample("Who is the current bowler?")}
              >
                Current bowler
              </button>

              <button
                type="button"
                className="ask-example"
                onClick={() => askExample("How many runs were scored in the last over?")}
              >
                Last over
              </button>
            </div>

            {askError && (
              <div className="ask-error">{askError}</div>
            )}

            {answer && (
              <div className="ask-answer">
                <h3>🏏 Match Answer</h3>
                <p>{answer}</p>
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}

export default App;
