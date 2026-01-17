import { useState } from "react";
import api from "./api";

export default function CreateRfp({ onCreated }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [result, setResult] = useState(null);

  const submit = async () => {
    setError("");
    setSuccess("");
    setResult(null);

    if (!text.trim()) {
      setError("Please describe your procurement needs");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/rfp", { text });
      setSuccess("RFP created successfully!");
      setText("");
      setResult(res.data);
      setTimeout(() => {
        onCreated();
        setSuccess("");
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to create RFP");
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const exampleText = "I need to procure laptops and monitors for our new office. Budget is $50,000 total. Need delivery within 30 days. We need 20 laptops with 16GB RAM and 15 monitors 27-inch. Payment terms should be net 30, and we need at least 1 year warranty.";

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">📝 Create New RFP</h2>
      </div>

      {error && <div className="error-message">❌ {error}</div>}
      {success && <div className="success-message">✅ {success}</div>}

      <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="form-group">
          <label htmlFor="text">Describe Your Procurement Needs</label>
          <textarea
            id="text"
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="E.g., I need to procure 20 laptops with 16GB RAM and 15 monitors 27-inch for our office..."
            disabled={loading}
          />
          <small>
            Our AI will analyze your description and create a structured RFP. Be specific about quantities, specifications, budget, and timeline.
          </small>
        </div>

        <button type="button" className="btn btn-secondary" onClick={() => setText(exampleText)}>
          📋 Load Example
        </button>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? "Creating RFP..." : "Create RFP"}
        </button>
      </form>

      {result && (
        <div className="success-message" style={{ marginTop: "1rem" }}>
          <h3>Created RFP: {result.title}</h3>
          <details>
            <summary>View Structured Data</summary>
            <pre className="json-display" style={{ marginTop: "0.5rem" }}>
              {JSON.stringify(result.structuredRfp, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}
