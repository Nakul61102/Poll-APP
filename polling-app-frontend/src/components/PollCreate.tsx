import React, { useState } from "react";
import axios from "axios";
import QRCodeDisplay from "./QRCodeDisplay";
import "../../styles/PollCreate.css"; // Add external CSS
const API_URL = import.meta.env.VITE_API_URL;

const PollCreate: React.FC = () => {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [hideResults, setHideResults] = useState(false);
  const [shareURL, setShareURL] = useState("");

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const addOption = () => {
    if (options.length < 4) setOptions([...options, ""]);
  };

  const removeOption = (index: number) => {
    if (options.length > 2) {
      const newOptions = options.filter((_, i) => i !== index);
      setOptions(newOptions);
    }
  };

  const handleSubmit = async () => {
    try {
      const payload = { question, options, hideResultsUntilVote: hideResults };
      const res = await axios.post(`${API_URL}/polls`, payload);
      setShareURL(res.data.shareURL);
    } catch (err: any) {
      alert(err.response?.data?.error || "Failed to create poll");
    }
  };

  return (
    <div className="poll-container">
      <h2 className="poll-title">Create a Poll</h2>

      {/* Question */}
      <div className="form-group">
        <label>Question (max 120 chars):</label>
        <input
          type="text"
          value={question}
          maxLength={120}
          className="text-input"
          placeholder="Enter your question"
          onChange={(e) => setQuestion(e.target.value)}
        />
      </div>

      {/* Options */}
      <div className="form-group">
        <label>Options (2–4):</label>
        {options.map((opt, idx) => (
          <div key={idx} className="option-row">
            <input
              type="text"
              value={opt}
              className="text-input"
              placeholder={`Option ${idx + 1}`}
              onChange={(e) => handleOptionChange(idx, e.target.value)}
            />
            {options.length > 2 && (
              <button className="remove-btn" onClick={() => removeOption(idx)}>
                ✖
              </button>
            )}
          </div>
        ))}
        {options.length < 4 && (
          <button className="add-btn" onClick={addOption}>
            + Add Option
          </button>
        )}
      </div>

      {/* Checkbox */}
      <div className="form-group checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={hideResults}
            onChange={() => setHideResults(!hideResults)}
          />
          Hide results until voted
        </label>
      </div>

      {/* Submit */}
      <button className="submit-btn" onClick={handleSubmit}>
        Create Poll
      </button>

      {/* Share Links */}
      {shareURL && (
        <div className="share-section">
          <p>
            Shareable URL:{" "}
            <a href={shareURL} target="_blank" rel="noopener noreferrer">
              {shareURL}
            </a>
          </p>
          <p>
            Rich preview URL:{" "}
            <a
              href={`${API_URL}/p/${shareURL.split("/").pop()}/share`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Graph Preview
            </a>
          </p>
          <QRCodeDisplay url={shareURL} />
        </div>
      )}
    </div>
  );
};

export default PollCreate;
