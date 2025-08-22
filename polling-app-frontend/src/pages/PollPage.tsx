// src/components/PollView.tsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { Helmet } from "react-helmet-async";

interface PollViewProps {
  pollId: string;
}

const PollView: React.FC<PollViewProps> = ({ pollId }) => {
  const [poll, setPoll] = useState<any>(null);

  useEffect(() => {
    axios.get(`/polls/${pollId}`).then((res) => setPoll(res.data));
  }, [pollId]);

  if (!poll) return <div>Loading...</div>;

  return (
    <div>
      {/* Open Graph tags */}
      <Helmet>
        <meta property="og:title" content={poll.question} />
        <meta property="og:description" content="Vote now on this poll!" />
        <meta property="og:url" content={window.location.href} />
        <meta property="og:image" content="/favicon.ico" />
      </Helmet>

      {/* Poll content */}
      <h1>{poll.question}</h1>
      <ul>
        {poll.options.map((opt: any, index: number) => (
          <li key={index}>{opt.text}</li>
        ))}
      </ul>
    </div>
  );
};

export default PollView;
