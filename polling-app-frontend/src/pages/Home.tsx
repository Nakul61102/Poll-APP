import React from "react";
import PollCreate from "../components/PollCreate";
import "../../styles/Home.css";

const Home: React.FC = () => {
  return (
    <div className="home-container">
      <h1 className="home-title">Welcome to QuickPoll</h1>
      <p className="home-subtitle">Create and share polls instantly</p>
      <PollCreate />
    </div>
  );
};

export default Home;
