// src/components/PollView.tsx
import React from "react";
import { usePoll } from "../hooks/usePoll";
import PollResults from "./PollResults";

// Types
export interface PollOption {
  id: string;
  text: string;
  votes_cache: number;
  ordinal: number;
}

export interface Poll {
  id: string;
  question: string;
  expires_at: string;
  hide_results_until_vote: boolean;
  total_votes_cache: number;
  isExpired: boolean;
  insight?: string;
  options: PollOption[];
}

interface PollViewProps {
  pollId: string;
}

const PollView: React.FC<PollViewProps> = ({ pollId }) => {
  const { poll, vote, hasVoted, loading, error } = usePoll(pollId);

  // Show loading state
  if (loading) return <p>Loading...</p>;
  
  // Show error state
  if (error) return <p>Error: {error}</p>;
  
  // Show if poll is not found
  if (!poll) return <p>Poll not found.</p>;
  
  // Show if poll has expired
  if (poll.isExpired) return <p>This poll has expired.</p>;

  return (
    <div style={{ maxWidth: 600, margin: "0 auto" }}>
      <h2>{poll.question}</h2>

      <ul style={{ listStyle: "none", padding: 0 }}>
        {poll.options && poll.options.length > 0 ? (
          poll.options.map((opt: PollOption) => (
            <li key={opt.id} style={{ marginBottom: 10 }}>
              <button
                onClick={() => vote(opt.id)}
                disabled={hasVoted || poll.isExpired}
                style={{
                  padding: "8px 16px",
                  cursor: hasVoted || poll.isExpired ? "not-allowed" : "pointer",
                  width: "100%",
                  textAlign: "left",
                  border: "1px solid #ccc",
                  borderRadius: "4px",
                  backgroundColor: hasVoted ? "#f0f0f0" : "#fff",
                  color: hasVoted ? "#999" : "#000",
                }}
              >
                {opt.text}
              </button>
              {hasVoted &&
                localStorage.getItem(`voted_${pollId}`) === opt.id && (
                  <span style={{ marginLeft: 10, color: "green" }}>
                    ← Your choice
                  </span>
                )}
            </li>
          ))
        ) : (
          <p>No options available for this poll.</p>
        )}
      </ul>

      {/* Show results only if voted or results are visible */}
      {(hasVoted || !poll.hide_results_until_vote) && poll.options && poll.options.length > 0 && (
        <PollResults
          options={poll.options}
          totalVotes={poll.total_votes_cache}
          insight={poll.insight}
        />
      )}

      {!hasVoted && poll.hide_results_until_vote && (
        <p>Results are hidden until you vote.</p>
      )}
    </div>
  );
};

export default PollView;