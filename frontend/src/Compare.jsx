import { useEffect, useState } from "react";
import api from "./api";

export default function Compare({ rfpId }) {
  const [proposals, setProposals] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    const refreshInterval = setInterval(() => {
      if (autoRefresh) {
        fetchComparison();
      }
    }, 5000); // Refresh every 5 seconds

    fetchComparison();

    return () => clearInterval(refreshInterval);
  }, [rfpId, autoRefresh]);

  const fetchComparison = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get(`/rfp/${rfpId}/compare`);
      setProposals(res.data.proposals || []);
      setComparison(res.data.comparison || []);
      setRecommendation(res.data.recommendation || null);
    } catch (err) {
      setError("Failed to fetch proposals");
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const checkEmailsManually = async () => {
    try {
      await api.post("/rfp/check-emails");
      setTimeout(() => fetchComparison(), 1000);
    } catch (err) {
      console.error("Error checking emails:", err);
    }
  };

  return (
    <div className="card" style={{ marginTop: "1rem", borderLeft: "4px solid #10b981" }}>
      <div className="card-header">
        <h3 className="card-title">📊 Proposal Comparison</h3>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.9rem" }}>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh
          </label>
          <button className="btn btn-secondary" onClick={checkEmailsManually} style={{ fontSize: "0.85rem" }}>
            Check Emails
          </button>
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}

      {loading && proposals.length === 0 ? (
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading proposals...</p>
        </div>
      ) : proposals.length === 0 ? (
        <p className="info-message">
          📭 No proposals received yet. Send RFPs to vendors and wait for responses. 
          The system will automatically check for incoming emails every 5 seconds.
        </p>
      ) : (
        <>
          <div>
            <h4 style={{ marginBottom: "1rem", color: "#333" }}>
              {proposals.length} Proposal{proposals.length !== 1 ? 's' : ''} Received
            </h4>

            <div className="grid">
              {proposals.map((proposal, idx) => (
                <div key={proposal.id} className="card" style={{ background: "#f9f9f9" }}>
                  <h3>{proposal.vendorName}</h3>
                  <p style={{ color: "#666", marginBottom: "1rem" }}>
                    📧 {proposal.vendorEmail}
                  </p>

                  {proposal.parsedData && (
                    <div style={{ fontSize: "0.9rem", color: "#333" }}>
                      {proposal.parsedData.proposedPrice && (
                        <p>
                          <strong>💰 Price:</strong> {proposal.parsedData.proposedPrice}{" "}
                          {proposal.parsedData.currency || ""}
                        </p>
                      )}
                      {proposal.parsedData.deliveryDate && (
                        <p>
                          <strong>📅 Delivery:</strong> {proposal.parsedData.deliveryDate}
                        </p>
                      )}
                      {proposal.parsedData.paymentTerms && (
                        <p>
                          <strong>💳 Payment Terms:</strong> {proposal.parsedData.paymentTerms}
                        </p>
                      )}
                      {proposal.parsedData.warranty && (
                        <p>
                          <strong>🛡️ Warranty:</strong> {proposal.parsedData.warranty}
                        </p>
                      )}
                      {proposal.parsedData.completeness && (
                        <p>
                          <strong>✅ Completeness:</strong> {proposal.parsedData.completeness}%
                        </p>
                      )}
                    </div>
                  )}

                  {comparison && comparison[idx] && (
                    <div style={{ marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #ddd" }}>
                      <div className="score-display">
                        <span>Score:</span>
                        <div className="score-bar">
                          <div
                            className="score-bar-fill"
                            style={{ width: `${comparison[idx].overallScore}%` }}
                          ></div>
                        </div>
                        <span>{comparison[idx].overallScore}/100</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {recommendation && (
              <div className="recommendation-box">
                <h3>🎯 AI Recommendation</h3>
                <p>
                  <strong>Recommended Vendor:</strong> {recommendation.recommendedVendorName}
                </p>
                <p style={{ marginTop: "0.5rem" }}>
                  <strong>Reasoning:</strong>
                </p>
                <p>{recommendation.reasoning}</p>

                {recommendation.alternativeOptions && recommendation.alternativeOptions.length > 0 && (
                  <>
                    <p style={{ marginTop: "0.5rem" }}>
                      <strong>Alternative Options:</strong>
                    </p>
                    <ul>
                      {recommendation.alternativeOptions.map((option, idx) => (
                        <li key={idx}>{option}</li>
                      ))}
                    </ul>
                  </>
                )}

                {recommendation.keyConsiderations && recommendation.keyConsiderations.length > 0 && (
                  <>
                    <p style={{ marginTop: "0.5rem" }}>
                      <strong>Key Considerations:</strong>
                    </p>
                    <ul>
                      {recommendation.keyConsiderations.map((consideration, idx) => (
                        <li key={idx}>{consideration}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            {comparison && comparison.length > 0 && (
              <details style={{ marginTop: "1rem" }}>
                <summary style={{ cursor: "pointer", fontWeight: "600", color: "#667eea" }}>
                  📋 View Detailed Comparison Scores
                </summary>
                <pre className="json-display" style={{ marginTop: "0.5rem" }}>
                  {JSON.stringify(comparison, null, 2)}
                </pre>
              </details>
            )}
          </div>
        </>
      )}
    </div>
  );
}
