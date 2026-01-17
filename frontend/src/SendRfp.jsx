import { useEffect, useState } from "react";
import api from "./api";

export default function SendRfp({ rfpId }) {
  const [vendors, setVendors] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchVendors();
  }, [rfpId]);

  const fetchVendors = async () => {
    try {
      const res = await api.get("/vendors");
      setVendors(res.data || []);
    } catch (err) {
      console.error("Error fetching vendors:", err);
    }
  };

  const toggleVendor = (vendorId) => {
    setSelected(prev => 
      prev.includes(vendorId)
        ? prev.filter(id => id !== vendorId)
        : [...prev, vendorId]
    );
  };

  const send = async () => {
    if (selected.length === 0) {
      setError("Please select at least one vendor");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await api.post(`/rfp/${rfpId}/send`, {
        vendorIds: selected
      });
      setSuccess(`RFP sent to ${selected.length} vendor${selected.length !== 1 ? 's' : ''}!`);
      setSelected([]);
      console.log("Send results:", res.data);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to send RFP");
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: "1rem", borderLeft: "4px solid #667eea" }}>
      <div className="card-header">
        <h3 className="card-title">✉️ Send RFP to Vendors</h3>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {vendors.length === 0 ? (
        <p className="info-message">No vendors available. Add vendors first!</p>
      ) : (
        <div>
          <p style={{ marginBottom: "1rem", color: "#666" }}>
            Select vendors to send this RFP to:
          </p>
          <div className="checkbox-group">
            {vendors.map(vendor => (
              <div key={vendor.id} className="checkbox-item">
                <input
                  type="checkbox"
                  id={`vendor-${vendor.id}`}
                  checked={selected.includes(vendor.id)}
                  onChange={() => toggleVendor(vendor.id)}
                  disabled={loading}
                />
                <label htmlFor={`vendor-${vendor.id}`}>
                  <strong>{vendor.name}</strong>
                  <br />
                  <span style={{ color: "#999", fontSize: "0.9rem" }}>{vendor.email}</span>
                </label>
              </div>
            ))}
          </div>

          <div style={{ marginTop: "1rem", display: "flex", gap: "0.5rem" }}>
            <button 
              className="btn btn-primary" 
              onClick={send} 
              disabled={loading || selected.length === 0}
            >
              {loading ? "Sending..." : `Send to ${selected.length} Vendor${selected.length !== 1 ? 's' : ''}`}
            </button>
            {selected.length > 0 && (
              <button 
                className="btn btn-secondary" 
                onClick={() => setSelected([])}
                disabled={loading}
              >
                Clear Selection
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
