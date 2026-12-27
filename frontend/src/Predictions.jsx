
import { useState } from "react";

const API = "https://krikbuzz-live-n6z1.onrender.com";

function Predictions({ match }) {
  const [selected, setSelected] = useState("");
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const options = [
    { value: "0-5", label: "0–5 Runs", emoji: "🏏" },
    { value: "6-10", label: "6–10 Runs", emoji: "🔥" },
    { value: "11+", label: "11+ Runs", emoji: "🚀" },
  ];

  const upcomingOver = match
    ? Math.floor(match.legal_balls / 6) + 1
    : null;

  async function submitPrediction() {
    if (!selected) {
      setMessage("Please select a run prediction.");
      return;
    }

    if (!token.trim()) {
      setMessage("Please enter your login token.");
      return;
    }

    if (!match) {
      setMessage("Match information is still loading.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const cleanToken = token.trim().replace(/^Bearer\s+/i, "");

      const matchResponse = await fetch(`${API}/api/matches`);
      const matchData = await matchResponse.json();

      if (!matchResponse.ok) {
        throw new Error("Could not get the latest match information.");
      }

      const latestMatch = matchData.matches.find(
        (item) => item.id === "demo"
      );

      if (!latestMatch) {
        throw new Error("Demo match not found.");
      }

      const nextOver = Math.floor(latestMatch.legal_balls / 6) + 1;

      const response = await fetch(
        `${API}/api/matches/demo/predictions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cleanToken}`,
          },
          body: JSON.stringify({
            innings: latestMatch.innings,
            over: nextOver,
            bucket: selected,
          }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        throw new Error(
          "Your login session is invalid. Please login again and paste a fresh token."
        );
      }

      if (response.status === 409) {
        throw new Error(
          "You have already submitted a prediction for this over."
        );
      }

      if (!response.ok) {
        throw new Error(result.detail || "Prediction submission failed.");
      }

      setSubmitted(true);
      setMessage(
        `Prediction submitted successfully for over ${result.prediction.over}!`
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="prediction-page">
      <style>{`
        .prediction-page {
          background: #111c2d;
          border: 1px solid #293b55;
          border-radius: 18px;
          padding: 28px;
          color: white;
        }
        .prediction-page h2 {
          margin-top: 0;
          font-size: 24px;
        }
        .prediction-subtitle {
          color: #aab6c8;
          margin-bottom: 20px;
        }
        .prediction-over {
          background: #0c1626;
          padding: 15px;
          border-radius: 10px;
          margin-bottom: 20px;
          color: #50e6a7;
        }
        .prediction-token {
          width: 100%;
          box-sizing: border-box;
          padding: 13px;
          margin-bottom: 20px;
          border: 1px solid #293b55;
          border-radius: 9px;
          background: #0c1626;
          color: white;
          font-size: 14px;
        }
        .prediction-options {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 15px;
        }
        .prediction-option {
          background: #17243a;
          border: 2px solid #293b55;
          border-radius: 13px;
          padding: 22px 10px;
          color: white;
          cursor: pointer;
          font-size: 16px;
        }
        .prediction-option:hover {
          border-color: #40e0a0;
        }
        .prediction-option.selected {
          border-color: #40e0a0;
          background: #174b3b;
          color: #50e6a7;
        }
        .prediction-emoji {
          display: block;
          font-size: 30px;
          margin-bottom: 12px;
        }
        .prediction-submit {
          margin-top: 25px;
          width: 100%;
          padding: 14px;
          border: none;
          border-radius: 10px;
          background: #40e0a0;
          color: #07140f;
          font-weight: bold;
          font-size: 16px;
          cursor: pointer;
        }
        .prediction-submit:disabled {
          background: #536477;
          color: #d0d7e0;
          cursor: not-allowed;
        }
        .prediction-message {
          margin-top: 18px;
          padding: 14px;
          border-radius: 10px;
          background: #102a23;
          color: #50e6a7;
          overflow-wrap: anywhere;
        }
        .prediction-error {
          background: #48232b;
          color: #ffaaaa;
        }
        @media (max-width: 600px) {
          .prediction-options {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <h2>🎯 Over Prediction</h2>

      <p className="prediction-subtitle">
        Predict the total runs in the upcoming over.
      </p>

      <div className="prediction-over">
        {upcomingOver !== null
          ? `Upcoming over: ${upcomingOver}`
          : "Loading match information..."}
      </div>

      <input
        className="prediction-token"
        type="password"
        placeholder="Paste your login token here"
        value={token}
        onChange={(event) => setToken(event.target.value)}
        aria-label="Login token"
      />

      <div className="prediction-options">
        {options.map((option) => (
          <button
            key={option.value}
            className={`prediction-option ${
              selected === option.value ? "selected" : ""
            }`}
            onClick={() => {
              setSelected(option.value);
              setSubmitted(false);
              setMessage("");
            }}
            disabled={loading || submitted}
          >
            <span className="prediction-emoji">{option.emoji}</span>
            {option.label}
          </button>
        ))}
      </div>

      <button
        className="prediction-submit"
        onClick={submitPrediction}
        disabled={!selected || loading || submitted}
      >
        {loading
          ? "Submitting..."
          : submitted
          ? "Prediction Submitted ✓"
          : "Submit Prediction"}
      </button>

      {message && (
        <div
          className={`prediction-message ${
            !submitted ? "prediction-error" : ""
          }`}
          role="status"
        >
          {message}
        </div>
      )}
    </div>
  );
}

export default Predictions;
