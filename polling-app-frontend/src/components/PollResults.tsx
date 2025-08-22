// src/components/PollResults.tsx
import React from "react";

interface PollOption {
  id: string;
  text: string;
  votes_cache: number;
}

interface PollResultsProps {
  options: PollOption[];
  totalVotes: number;
  insight?: string;
}

const PollResults: React.FC<PollResultsProps> = ({ options, totalVotes, insight }) => {
  return (
    <div style={{ marginTop: 20 }}>
      <h3>Results ({totalVotes} votes)</h3>
      {options.map((opt) => {
        const pct = totalVotes ? (opt.votes_cache / totalVotes) * 100 : 0;

        return (
          <div key={opt.id} style={{ marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{opt.text}</span>
              <span>{opt.votes_cache} votes ({pct.toFixed(1)}%)</span>
            </div>
            <div
              style={{
                height: 20,
                background: "#e0e0e0",
                borderRadius: 10,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: "#4caf50",
                  transition: "width 0.5s ease",
                }}
              />
            </div>
          </div>
        );
      })}
      {insight && (
        <p style={{ marginTop: 10, fontWeight: "bold" }}>Insight: {insight}</p>
      )}
    </div>
  );
};

export default PollResults;
