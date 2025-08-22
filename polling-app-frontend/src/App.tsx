import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import PollView from "./components/PollView";
import PollCreate from "./components/PollCreate";

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<PollCreate />} />
        <Route path="/p/:pollId" element={<PollViewWrapper />} />
      </Routes>
    </Router>
  );
};

// Wrapper to extract pollId param and pass to PollView
import { useParams } from "react-router-dom";
const PollViewWrapper: React.FC = () => {
  const { pollId } = useParams<{ pollId: string }>();
  if (!pollId) return <p>Poll ID missing</p>;
  return <PollView pollId={pollId} />;
};

export default App;
