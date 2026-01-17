import { useEffect, useState } from "react";
import api from "./api";

export default function RfpList({ onSelect, refreshKey }) {
  const [rfps, setRfps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    fetchRfps();
  }, [refreshKey]);

  const fetchRfps = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/rfp");
      setRfps(res.data || []);
    } catch (err) {
      setError("Failed to load RFPs");
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (rfp) => {
    setSelectedId(rfp.id);
    onSelect(rfp);
  };

  if (loading) {
    return (
      <div className="card">
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading RFPs...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="error-message">{error}</div>
        <button className="btn btn-primary" onClick={fetchRfps}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-header">
        <h2 className="card-title">📋 Your RFPs</h2>
        <span>{rfps.length} RFP{rfps.length !== 1 ? 's' : ''}</span>
      </div>

      {rfps.length === 0 ? (
        <p className="info-message">No RFPs yet. Create one to get started!</p>
      ) : (
        <div className="list">
          {rfps.map(rfp => (
            <div 
              key={rfp.id} 
              className={`list-item ${selectedId === rfp.id ? 'selected' : ''}`}
              onClick={() => handleSelect(rfp)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3>{rfp.title || 'Untitled RFP'}</h3>
                  <p>ID: {rfp.id.substring(0, 8)}...</p>
                  <p>Created: {new Date(rfp.createdAt).toLocaleDateString()}</p>
                </div>
                <span className={`card-badge badge-${rfp.status}`}>
                  {rfp.status.toUpperCase()}
                </span>
              </div>

              {rfp.structuredData && (
                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#666' }}>
                  <p>
                    📦 Items: {rfp.structuredData.items?.length || 0} |
                    💰 Budget: {rfp.structuredData.budget || 'N/A'} |
                    📅 Delivery: {rfp.structuredData.deliveryDays || 'N/A'} days
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}