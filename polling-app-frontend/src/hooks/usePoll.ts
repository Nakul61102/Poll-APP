// src/hooks/usePoll.ts
import { useState, useEffect } from "react";
import axios from "axios";
const API_URL = import.meta.env.VITE_API_URL;

export const usePoll = (pollId: string) => {
  const [poll, setPoll] = useState<any>(null);
  const [hasVoted, setHasVoted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Generate or load vote token
  useEffect(() => {
    let token = localStorage.getItem(`vote_token_${pollId}`);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(`vote_token_${pollId}`, token);
    }
  }, [pollId]);

  // Check if already voted
  useEffect(() => {
    const optionId = localStorage.getItem(`voted_${pollId}`);
    if (optionId) setHasVoted(true);
  }, [pollId]);

  // Fetch poll data
  const fetchPoll = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await axios.get(`${API_URL}/polls/${pollId}`);
      setPoll(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || "Failed to fetch poll");
      console.error("Error fetching poll:", err);
    } finally {
      setLoading(false);
    }
  };

  // SSE connection
  useEffect(() => {
    fetchPoll();
    const evtSource = new EventSource(`${API_URL}/polls/${pollId}/stream`);

    evtSource.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setPoll((prev: any) =>
          prev ? { ...prev, options: data.options, total_votes_cache: data.totalVotes } : prev
        );
      } catch (parseError) {
        console.error("Error parsing SSE data:", parseError);
      }
    };

    evtSource.onerror = (err) => {
      console.error("SSE connection error:", err);
    };

    return () => evtSource.close();
  }, [pollId]);

  const vote = async (optionId: string) => {
    if (hasVoted) return;

    const voteToken = localStorage.getItem(`vote_token_${pollId}`);
    try {
      await axios.post(
        `${API_URL}/polls/${pollId}/vote`,
        { optionId },
        { headers: { "idempotency-key": voteToken || crypto.randomUUID() } }
      );
      localStorage.setItem(`voted_${pollId}`, optionId);
      setHasVoted(true);
      
      // Refresh poll data to get updated results
      fetchPoll();
    } catch (err: any) {
      if (err.response?.data?.error === "already_voted") {
        setHasVoted(true);
        alert("You have already voted on this poll!");
      } else {
        setError("Failed to vote. Please try again.");
        console.error("Vote error:", err);
      }
    }
  };

  return { poll, vote, hasVoted, fetchPoll, loading, error };
};